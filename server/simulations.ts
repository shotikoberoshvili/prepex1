import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import type { Response } from 'express';
import multer from 'multer';
import { COVERS_DIR, db, newId, nowIso, recordDailyActivity } from './db.ts';
import { optionalAuth, requireAdmin, requireAuth } from './auth.ts';
import type { AuthedRequest } from './auth.ts';

const VALID_STATUSES = ['draft', 'published', 'hidden'] as const;

function safeCoverPath(filename: string): string | null {
  const cleanName = path.basename(filename);
  const resolved = path.resolve(COVERS_DIR, cleanName);
  if (!resolved.startsWith(COVERS_DIR + path.sep)) return null;
  return resolved;
}

const simCoverStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, COVERS_DIR),
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname).toLowerCase();
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'];
    const safeExt = allowed.includes(rawExt) ? rawExt : '.jpg';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const uploadSimCover = multer({
  storage: simCoverStorage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const okMime = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(
      file.mimetype
    );
    if (okMime) cb(null, true);
    else cb(new Error('დაშვებულია JPG, PNG, WEBP, GIF ან AVIF ფორმატის ფოტო.'));
  },
});

function loadSimDetail(simId: string, includeAnswers: boolean): Record<string, unknown> | null {
  const row = db.prepare('SELECT * FROM exam_simulations WHERE id = ?').get(simId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;

  const errs = db
    .prepare('SELECT * FROM sim_editing_errors WHERE simulation_id = ? ORDER BY sort_order ASC, rowid ASC')
    .all(simId) as Array<Record<string, unknown>>;

  const qs = db
    .prepare('SELECT * FROM sim_comp_questions WHERE simulation_id = ? ORDER BY sort_order ASC, rowid ASC')
    .all(simId) as Array<Record<string, unknown>>;

  let compMaxScore = 0;
  const compQuestions = qs.map((q) => {
    const pts = Number(q.points ?? 1) || 1;
    compMaxScore += pts;
    const opts = db
      .prepare('SELECT * FROM sim_comp_options WHERE question_id = ? ORDER BY sort_order ASC, rowid ASC')
      .all(String(q.id)) as Array<Record<string, unknown>>;

    return {
      id: q.id,
      prompt: q.prompt,
      skillTag: q.skill_tag,
      points: pts,
      sortOrder: Number(q.sort_order),
      ...(includeAnswers ? { explanation: q.explanation } : {}),
      options: opts.map((o) => ({
        id: o.id,
        label: o.label,
        sortOrder: Number(o.sort_order),
        ...(includeAnswers ? { isCorrect: Number(o.is_correct) === 1 } : {}),
      })),
    };
  });

  const base: Record<string, unknown> = {
    id: row.id,
    title: row.title,
    description: row.description,
    instructions: row.instructions,
    status: row.status,
    totalTimeMinutes: Number(row.total_time_minutes ?? 0),
    editingTimeMinutes: Number(row.editing_time_minutes ?? 0),
    comprehensionTimeMinutes: Number(row.comprehension_time_minutes ?? 0),
    essayTimeMinutes: Number(row.essay_time_minutes ?? 0),
    editingInstruction: row.editing_instruction,
    editingOriginalText: row.editing_original_text,
    compTextTitle: row.comp_text_title,
    compAuthorName: row.comp_author_name,
    compMainText: row.comp_main_text,
    compCoverUrl: row.comp_cover_url,
    compQuestions,
    essayTitle: row.essay_title,
    essayPrompt: row.essay_prompt,
    essayInstructions: row.essay_instructions,
    essayCriteria: row.essay_criteria,
    essayMaxScore: Number(row.essay_max_score ?? 34),
    errorCount: errs.length,
    questionCount: qs.length,
    compMaxScore,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  if (includeAnswers) {
    base.editingCorrectedText = row.editing_corrected_text;
    base.editingExtraNotes = row.editing_extra_notes;
    base.editingErrors = errs.map((e) => ({
      id: e.id,
      incorrectFragment: e.incorrect_fragment,
      correctFragment: e.correct_fragment,
      errorType: e.error_type,
      explanation: e.explanation,
      sortOrder: Number(e.sort_order),
    }));
  }

  return base;
}

function gradeStage2(
  simId: string,
  rawAnswers: Record<string, unknown>
): {
  score: number;
  maxScore: number;
  percentage: number;
  results: Array<Record<string, unknown>>;
} {
  const qs = db
    .prepare('SELECT * FROM sim_comp_questions WHERE simulation_id = ? ORDER BY sort_order ASC, rowid ASC')
    .all(simId) as Array<Record<string, unknown>>;

  let score = 0;
  let maxScore = 0;

  const results = qs.map((q) => {
    const qid = String(q.id);
    const pts = Number(q.points ?? 1) || 1;
    maxScore += pts;

    const opts = db
      .prepare('SELECT * FROM sim_comp_options WHERE question_id = ? ORDER BY sort_order ASC, rowid ASC')
      .all(qid) as Array<Record<string, unknown>>;

    const correctIds = opts.filter((o) => Number(o.is_correct) === 1).map((o) => String(o.id));
    const rawSel = rawAnswers[qid];
    const selected = Array.isArray(rawSel) ? rawSel.map(String) : [];

    const selSet = new Set(selected);
    const corSet = new Set(correctIds);
    const isCorrect =
      corSet.size > 0 && selSet.size === corSet.size && [...corSet].every((cid) => selSet.has(cid));
    const earnedPoints = isCorrect ? pts : 0;
    score += earnedPoints;

    return {
      questionId: qid,
      prompt: q.prompt,
      skillTag: q.skill_tag,
      points: pts,
      earnedPoints,
      isCorrect,
      selectedOptionIds: selected,
      correctOptionIds: correctIds,
      explanation: q.explanation,
      options: opts.map((o) => ({
        id: o.id,
        label: o.label,
        isCorrect: Number(o.is_correct) === 1,
        sortOrder: Number(o.sort_order),
      })),
    };
  });

  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  return { score, maxScore, percentage, results };
}

function buildAttemptResult(attemptRow: Record<string, unknown>): Record<string, unknown> | null {
  const simId = String(attemptRow.simulation_id);
  const sim = db.prepare('SELECT * FROM exam_simulations WHERE id = ?').get(simId) as
    | Record<string, unknown>
    | undefined;
  if (!sim) return null;

  const errs = db
    .prepare('SELECT * FROM sim_editing_errors WHERE simulation_id = ? ORDER BY sort_order ASC, rowid ASC')
    .all(simId) as Array<Record<string, unknown>>;

  let parsedAnswers: Record<string, unknown> = {};
  try {
    const p = JSON.parse(String(attemptRow.stage2_answers_json || '{}'));
    if (p && typeof p === 'object') parsedAnswers = p as Record<string, unknown>;
  } catch {
    parsedAnswers = {};
  }

  const graded = gradeStage2(simId, parsedAnswers);

  const userName =
    `${String(attemptRow.first_name ?? '')} ${String(attemptRow.last_name ?? '')}`.trim() ||
    String(attemptRow.email ?? '');

  return {
    id: attemptRow.id,
    simulationId: simId,
    simulationTitle: sim.title,
    status: attemptRow.status,
    savedToProfile: true,
    userName: userName || undefined,
    userEmail: attemptRow.email || undefined,
    submittedAt: attemptRow.submitted_at,
    gradedAt: attemptRow.graded_at,
    totalTimeSec: Number(attemptRow.total_time_sec ?? 0),
    stage1StudentText: String(attemptRow.stage1_text ?? ''),
    stage1TimeSec: Number(attemptRow.stage1_time_sec ?? 0),
    editingOriginalText: String(sim.editing_original_text ?? ''),
    editingCorrectedText: String(sim.editing_corrected_text ?? ''),
    editingExtraNotes: String(sim.editing_extra_notes ?? ''),
    editingErrors: errs.map((e) => ({
      id: e.id,
      incorrectFragment: e.incorrect_fragment,
      correctFragment: e.correct_fragment,
      errorType: e.error_type,
      explanation: e.explanation,
      sortOrder: Number(e.sort_order),
    })),
    stage2Score: graded.score,
    stage2MaxScore: graded.maxScore,
    stage2Percentage: graded.percentage,
    stage2TimeSec: Number(attemptRow.stage2_time_sec ?? 0),
    stage2Results: graded.results,
    essayTitle: String(sim.essay_title ?? ''),
    essayPrompt: String(sim.essay_prompt ?? ''),
    essayInstructions: String(sim.essay_instructions ?? ''),
    essayCriteria: String(sim.essay_criteria ?? ''),
    essayMaxScore: Number(sim.essay_max_score ?? 34),
    stage3EssayText: String(attemptRow.stage3_essay_text ?? ''),
    stage3TimeSec: Number(attemptRow.stage3_time_sec ?? 0),
    essayScore:
      attemptRow.essay_score === null || attemptRow.essay_score === undefined
        ? null
        : Number(attemptRow.essay_score),
    essayAdminComment: String(attemptRow.essay_admin_comment ?? ''),
  };
}

function saveSimChildren(simId: string, body: Record<string, unknown>): void {
  if (Array.isArray(body.editingErrors)) {
    db.prepare('DELETE FROM sim_editing_errors WHERE simulation_id = ?').run(simId);
    const stmt = db.prepare(
      `INSERT INTO sim_editing_errors (id, simulation_id, incorrect_fragment, correct_fragment, error_type, explanation, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    body.editingErrors.forEach((raw: unknown, idx: number) => {
      if (!raw || typeof raw !== 'object') return;
      const e = raw as Record<string, unknown>;
      const inc = String(e.incorrectFragment ?? '').trim();
      const cor = String(e.correctFragment ?? '').trim();
      const exp = String(e.explanation ?? '').trim();
      if (!inc && !cor && !exp) return;
      stmt.run(newId(), simId, inc, cor, String(e.errorType ?? '').trim(), exp, idx + 1);
    });
  }

  if (Array.isArray(body.compQuestions)) {
    db.prepare('DELETE FROM sim_comp_questions WHERE simulation_id = ?').run(simId);
    const qStmt = db.prepare(
      `INSERT INTO sim_comp_questions (id, simulation_id, prompt, skill_tag, explanation, points, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const oStmt = db.prepare(
      `INSERT INTO sim_comp_options (id, question_id, label, is_correct, sort_order)
       VALUES (?, ?, ?, ?, ?)`
    );
    body.compQuestions.forEach((raw: unknown, idx: number) => {
      if (!raw || typeof raw !== 'object') return;
      const q = raw as Record<string, unknown>;
      const prompt = String(q.prompt ?? '').trim();
      if (!prompt) return;
      const pts = Math.max(0.5, Number(q.points ?? 1) || 1);
      const qid = newId();
      qStmt.run(
        qid,
        simId,
        prompt,
        String(q.skillTag ?? '').trim(),
        String(q.explanation ?? '').trim(),
        pts,
        idx + 1
      );
      const options = Array.isArray(q.options) ? q.options : [];
      options.forEach((rawOpt: unknown, oi: number) => {
        if (!rawOpt || typeof rawOpt !== 'object') return;
        const opt = rawOpt as Record<string, unknown>;
        const label = String(opt.label ?? '').trim();
        if (!label) return;
        oStmt.run(newId(), qid, label, opt.isCorrect ? 1 : 0, oi + 1);
      });
    });
  }
}

function clampMinutes(val: unknown, fallback = 0): number {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(600, n);
}

export function createSimulationsRouter(): express.Router {
  const router = express.Router();

  // Public list (admin can pass ?all=1)
  router.get('/api/simulations', optionalAuth, (req: AuthedRequest, res: Response) => {
    const includeAll = req.user?.role === 'admin' && req.query.all === '1';
    const rows = db
      .prepare(
        `SELECT s.*,
          (SELECT COUNT(*) FROM sim_editing_errors ee WHERE ee.simulation_id = s.id) as error_count,
          (SELECT COUNT(*) FROM sim_comp_questions cq WHERE cq.simulation_id = s.id) as question_count,
          (SELECT COALESCE(SUM(cq.points), 0) FROM sim_comp_questions cq WHERE cq.simulation_id = s.id) as comp_max_score,
          (SELECT COUNT(*) FROM sim_attempts sa WHERE sa.simulation_id = s.id AND sa.status != 'in_progress') as attempt_count
         FROM exam_simulations s
         ${includeAll ? '' : "WHERE s.status = 'published'"}
         ORDER BY s.sort_order ASC, s.updated_at DESC`
      )
      .all() as Array<Record<string, unknown>>;

    res.json({
      simulations: rows.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        status: r.status,
        totalTimeMinutes: Number(r.total_time_minutes ?? 0),
        editingTimeMinutes: Number(r.editing_time_minutes ?? 0),
        comprehensionTimeMinutes: Number(r.comprehension_time_minutes ?? 0),
        essayTimeMinutes: Number(r.essay_time_minutes ?? 0),
        compCoverUrl: r.comp_cover_url,
        errorCount: Number(r.error_count ?? 0),
        questionCount: Number(r.question_count ?? 0),
        compMaxScore: Number(r.comp_max_score ?? 0),
        essayMaxScore: Number(r.essay_max_score ?? 34),
        attemptCount: includeAll ? Number(r.attempt_count ?? 0) : undefined,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
    });
  });

  // Student's own submitted/graded attempts (must be declared BEFORE :id route)
  router.get('/api/simulations/my-attempts', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT a.*, s.title as simulation_title, s.essay_max_score
         FROM sim_attempts a
         JOIN exam_simulations s ON s.id = a.simulation_id
         WHERE a.user_id = ? AND a.status != 'in_progress'
         ORDER BY COALESCE(a.submitted_at, a.updated_at) DESC
         LIMIT 50`
      )
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({
      attempts: rows.map((r) => ({
        id: r.id,
        simulationId: r.simulation_id,
        simulationTitle: r.simulation_title,
        status: r.status,
        currentStage: Number(r.current_stage),
        stage2Score: Number(r.stage2_score ?? 0),
        stage2MaxScore: Number(r.stage2_max_score ?? 0),
        essayScore: r.essay_score === null || r.essay_score === undefined ? null : Number(r.essay_score),
        essayMaxScore: Number(r.essay_max_score ?? 34),
        totalTimeSec: Number(r.total_time_sec ?? 0),
        submittedAt: r.submitted_at,
        gradedAt: r.graded_at,
        updatedAt: r.updated_at,
      })),
    });
  });

  // View a specific attempt result (owner or admin only)
  router.get('/api/simulations/attempts/:attemptId', requireAuth, (req: AuthedRequest, res: Response) => {
    const attemptId = String(req.params.attemptId);
    const row = db
      .prepare(
        `SELECT a.*, u.email, p.first_name, p.last_name
         FROM sim_attempts a
         JOIN users u ON u.id = a.user_id
         LEFT JOIN user_profiles p ON p.user_id = a.user_id
         WHERE a.id = ?`
      )
      .get(attemptId) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'მცდელობა ვერ მოიძებნა.' });
      return;
    }
    if (String(row.user_id) !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'ამ ნაშრომის ნახვის უფლება არ გაქვს.' });
      return;
    }
    if (row.status === 'in_progress' && req.user!.role !== 'admin') {
      res.status(400).json({ error: 'ეს გამოცდა ჯერ არ არის ჩაბარებული.' });
      return;
    }

    res.json({ result: buildAttemptResult(row) });
  });

  // Public detail (hides editing answers & comprehension keys for students)
  router.get('/api/simulations/:id', optionalAuth, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id);
    const forAdmin = req.user?.role === 'admin' && req.query.admin === '1';
    const raw = db.prepare('SELECT status FROM exam_simulations WHERE id = ?').get(id) as
      | { status: string }
      | undefined;

    if (!raw || (raw.status !== 'published' && req.user?.role !== 'admin')) {
      res.status(404).json({ error: 'გამოცდის სიმულაცია ვერ მოიძებნა.' });
      return;
    }

    res.json({ simulation: loadSimDetail(id, forAdmin) });
  });

  // Start / resume attempt for authenticated student
  router.post('/api/simulations/:id/start', requireAuth, (req: AuthedRequest, res: Response) => {
    const simId = String(req.params.id);
    const sim = db
      .prepare('SELECT id, status, editing_original_text FROM exam_simulations WHERE id = ?')
      .get(simId) as { id: string; status: string; editing_original_text: string } | undefined;

    if (!sim || (sim.status !== 'published' && req.user!.role !== 'admin')) {
      res.status(404).json({ error: 'გამოცდის სიმულაცია ვერ მოიძებნა.' });
      return;
    }

    const forceNew = Boolean(req.body?.forceNew);
    if (!forceNew) {
      const existing = db
        .prepare(
          "SELECT * FROM sim_attempts WHERE simulation_id = ? AND user_id = ? AND status = 'in_progress' ORDER BY updated_at DESC LIMIT 1"
        )
        .get(simId, req.user!.id) as Record<string, unknown> | undefined;

      if (existing) {
        let answers: Record<string, string[]> = {};
        try {
          answers = JSON.parse(String(existing.stage2_answers_json || '{}'));
        } catch {
          answers = {};
        }
        res.json({
          attempt: {
            id: existing.id,
            currentStage: Number(existing.current_stage),
            stage1Text: String(existing.stage1_text || sim.editing_original_text || ''),
            stage1TimeSec: Number(existing.stage1_time_sec || 0),
            stage2Answers: answers,
            stage2TimeSec: Number(existing.stage2_time_sec || 0),
            stage3EssayText: String(existing.stage3_essay_text || ''),
            stage3TimeSec: Number(existing.stage3_time_sec || 0),
            stage3SavedAt: existing.stage3_saved_at,
          },
        });
        return;
      }
    } else {
      db.prepare(
        "DELETE FROM sim_attempts WHERE simulation_id = ? AND user_id = ? AND status = 'in_progress'"
      ).run(simId, req.user!.id);
    }

    const id = newId();
    const ts = nowIso();
    db.prepare(
      `INSERT INTO sim_attempts (
        id, simulation_id, user_id, status, current_stage, stage1_text, created_at, updated_at
      ) VALUES (?, ?, ?, 'in_progress', 1, ?, ?, ?)`
    ).run(id, simId, req.user!.id, sim.editing_original_text || '', ts, ts);

    res.status(201).json({
      attempt: {
        id,
        currentStage: 1,
        stage1Text: sim.editing_original_text || '',
        stage1TimeSec: 0,
        stage2Answers: {},
        stage2TimeSec: 0,
        stage3EssayText: '',
        stage3TimeSec: 0,
        stage3SavedAt: null,
      },
    });
  });

  // Save draft progress of the current stage (strictly sequential — never allows going backwards)
  router.post('/api/simulations/:id/save-stage', requireAuth, (req: AuthedRequest, res: Response) => {
    const simId = String(req.params.id);
    const attemptId = String(req.body?.attemptId || '');
    if (!attemptId) {
      res.status(400).json({ error: 'არ არის მითითებული მიმდინარე მცდელობა.' });
      return;
    }

    const attempt = db
      .prepare('SELECT * FROM sim_attempts WHERE id = ? AND simulation_id = ? AND user_id = ?')
      .get(attemptId, simId, req.user!.id) as Record<string, unknown> | undefined;

    if (!attempt || attempt.status !== 'in_progress') {
      res.status(404).json({ error: 'აქტიური გამოცდა ვერ მოიძებნა.' });
      return;
    }

    const currentStage = Number(attempt.current_stage) as 1 | 2 | 3;
    const ts = nowIso();
    const advanceTo = Number(req.body?.advanceTo || currentStage);

    // Strictly allow staying on current stage or moving strictly to currentStage + 1
    const nextStage = advanceTo === currentStage + 1 && advanceTo <= 3 ? advanceTo : currentStage;

    if (currentStage === 1) {
      const stage1Text = String(req.body?.stage1Text ?? attempt.stage1_text ?? '');
      const stage1TimeSec = Math.max(0, Math.floor(Number(req.body?.stage1TimeSec ?? attempt.stage1_time_sec ?? 0)));
      db.prepare(
        `UPDATE sim_attempts
         SET stage1_text = ?, stage1_time_sec = ?, stage1_completed_at = ?, current_stage = ?, updated_at = ?
         WHERE id = ?`
      ).run(stage1Text, stage1TimeSec, nextStage === 2 ? ts : null, nextStage, ts, attemptId);
    } else if (currentStage === 2) {
      const answersObj =
        req.body?.stage2Answers && typeof req.body.stage2Answers === 'object'
          ? req.body.stage2Answers
          : {};
      const stage2TimeSec = Math.max(0, Math.floor(Number(req.body?.stage2TimeSec ?? attempt.stage2_time_sec ?? 0)));
      db.prepare(
        `UPDATE sim_attempts
         SET stage2_answers_json = ?, stage2_time_sec = ?, stage2_completed_at = ?, current_stage = ?, updated_at = ?
         WHERE id = ?`
      ).run(JSON.stringify(answersObj), stage2TimeSec, nextStage === 3 ? ts : null, nextStage, ts, attemptId);
    } else {
      const essayText = String(req.body?.stage3EssayText ?? attempt.stage3_essay_text ?? '');
      const stage3TimeSec = Math.max(0, Math.floor(Number(req.body?.stage3TimeSec ?? attempt.stage3_time_sec ?? 0)));
      db.prepare(
        `UPDATE sim_attempts
         SET stage3_essay_text = ?, stage3_time_sec = ?, stage3_saved_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(essayText, stage3TimeSec, ts, ts, attemptId);
    }

    res.json({ ok: true, currentStage: nextStage, savedAt: ts });
  });

  // Final submission of all 3 stages (auto-grades Stage 2, reveals Stage 1 comparison, queues Stage 3 essay for admin)
  router.post('/api/simulations/:id/submit', optionalAuth, (req: AuthedRequest, res: Response) => {
    const simId = String(req.params.id);
    const sim = db.prepare('SELECT * FROM exam_simulations WHERE id = ?').get(simId) as
      | Record<string, unknown>
      | undefined;

    if (!sim || (sim.status !== 'published' && req.user?.role !== 'admin')) {
      res.status(404).json({ error: 'გამოცდის სიმულაცია ვერ მოიძებნა.' });
      return;
    }

    const stage1StudentText = String(req.body?.stage1Text ?? '');
    const stage1TimeSec = Math.max(0, Math.floor(Number(req.body?.stage1TimeSec ?? 0)));
    const rawAnswers =
      req.body?.stage2Answers && typeof req.body.stage2Answers === 'object'
        ? (req.body.stage2Answers as Record<string, unknown>)
        : {};
    const stage2TimeSec = Math.max(0, Math.floor(Number(req.body?.stage2TimeSec ?? 0)));
    const stage3EssayText = String(req.body?.stage3EssayText ?? '');
    const stage3TimeSec = Math.max(0, Math.floor(Number(req.body?.stage3TimeSec ?? 0)));
    const totalTimeSec =
      Math.max(0, Math.floor(Number(req.body?.totalTimeSec ?? 0))) ||
      stage1TimeSec + stage2TimeSec + stage3TimeSec;

    const graded = gradeStage2(simId, rawAnswers);
    const ts = nowIso();

    if (req.user) {
      let attemptId = typeof req.body?.attemptId === 'string' ? req.body.attemptId : '';
      const existing = attemptId
        ? (db
            .prepare('SELECT id, status FROM sim_attempts WHERE id = ? AND simulation_id = ? AND user_id = ?')
            .get(attemptId, simId, req.user.id) as { id: string; status: string } | undefined)
        : undefined;

      if (existing && existing.status === 'in_progress') {
        db.prepare(
          `UPDATE sim_attempts
           SET status = 'submitted', current_stage = 3,
               stage1_text = ?, stage1_time_sec = ?, stage1_completed_at = COALESCE(stage1_completed_at, ?),
               stage2_answers_json = ?, stage2_time_sec = ?, stage2_completed_at = COALESCE(stage2_completed_at, ?),
               stage2_score = ?, stage2_max_score = ?,
               stage3_essay_text = ?, stage3_time_sec = ?, stage3_saved_at = ?,
               total_time_sec = ?, submitted_at = ?, updated_at = ?
           WHERE id = ?`
        ).run(
          stage1StudentText,
          stage1TimeSec,
          ts,
          JSON.stringify(rawAnswers),
          stage2TimeSec,
          ts,
          graded.score,
          graded.maxScore,
          stage3EssayText,
          stage3TimeSec,
          ts,
          totalTimeSec,
          ts,
          ts,
          existing.id
        );
        attemptId = existing.id;
      } else {
        attemptId = newId();
        db.prepare(
          `INSERT INTO sim_attempts (
            id, simulation_id, user_id, status, current_stage,
            stage1_text, stage1_completed_at, stage1_time_sec,
            stage2_answers_json, stage2_completed_at, stage2_time_sec, stage2_score, stage2_max_score,
            stage3_essay_text, stage3_saved_at, stage3_time_sec,
            total_time_sec, submitted_at, created_at, updated_at
          ) VALUES (?, ?, ?, 'submitted', 3, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          attemptId,
          simId,
          req.user.id,
          stage1StudentText,
          ts,
          stage1TimeSec,
          JSON.stringify(rawAnswers),
          ts,
          stage2TimeSec,
          graded.score,
          graded.maxScore,
          stage3EssayText,
          ts,
          stage3TimeSec,
          totalTimeSec,
          ts,
          ts,
          ts
        );
      }

      recordDailyActivity(
        req.user.id,
        `სრული გამოცდა: ${String(sim.title)} (გააზრება ${graded.percentage}%)`
      );

      const savedRow = db
        .prepare(
          `SELECT a.*, u.email, p.first_name, p.last_name
           FROM sim_attempts a
           JOIN users u ON u.id = a.user_id
           LEFT JOIN user_profiles p ON p.user_id = a.user_id
           WHERE a.id = ?`
        )
        .get(attemptId) as Record<string, unknown>;

      res.json({ result: buildAttemptResult(savedRow) });
      return;
    }

    // Guest submission (returns full feedback immediately without persisting essay for admin grading)
    const errs = db
      .prepare('SELECT * FROM sim_editing_errors WHERE simulation_id = ? ORDER BY sort_order ASC, rowid ASC')
      .all(simId) as Array<Record<string, unknown>>;

    res.json({
      result: {
        id: null,
        simulationId: simId,
        simulationTitle: sim.title,
        status: 'submitted',
        savedToProfile: false,
        submittedAt: ts,
        gradedAt: null,
        totalTimeSec,
        stage1StudentText,
        stage1TimeSec,
        editingOriginalText: String(sim.editing_original_text ?? ''),
        editingCorrectedText: String(sim.editing_corrected_text ?? ''),
        editingExtraNotes: String(sim.editing_extra_notes ?? ''),
        editingErrors: errs.map((e) => ({
          id: e.id,
          incorrectFragment: e.incorrect_fragment,
          correctFragment: e.correct_fragment,
          errorType: e.error_type,
          explanation: e.explanation,
          sortOrder: Number(e.sort_order),
        })),
        stage2Score: graded.score,
        stage2MaxScore: graded.maxScore,
        stage2Percentage: graded.percentage,
        stage2TimeSec,
        stage2Results: graded.results,
        essayTitle: String(sim.essay_title ?? ''),
        essayPrompt: String(sim.essay_prompt ?? ''),
        essayInstructions: String(sim.essay_instructions ?? ''),
        essayCriteria: String(sim.essay_criteria ?? ''),
        essayMaxScore: Number(sim.essay_max_score ?? 34),
        stage3EssayText,
        stage3TimeSec,
        essayScore: null,
        essayAdminComment: '',
      },
    });
  });

  // =========================================================================
  // ADMIN SIMULATION CRUD & GRADING
  // =========================================================================

  router.post('/api/admin/simulations', requireAdmin, (req: AuthedRequest, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const title = String(body.title ?? '').trim();
    if (!title) {
      res.status(400).json({ error: 'შეიყვანეთ სიმულაციის სათაური.' });
      return;
    }

    const status = (VALID_STATUSES as readonly string[]).includes(String(body.status))
      ? String(body.status)
      : 'draft';

    const maxOrder = (
      db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM exam_simulations').get() as { m: number }
    ).m;

    const editMin = clampMinutes(body.editingTimeMinutes, 25);
    const compMin = clampMinutes(body.comprehensionTimeMinutes, 45);
    const essayMin = clampMinutes(body.essayTimeMinutes, 65);
    const totalMin = clampMinutes(body.totalTimeMinutes, editMin + compMin + essayMin);
    const essayMaxScore = Math.max(1, Number(body.essayMaxScore ?? 34) || 34);

    const id = newId();
    const ts = nowIso();

    db.exec('BEGIN');
    try {
      db.prepare(
        `INSERT INTO exam_simulations (
          id, title, description, instructions, status,
          total_time_minutes, editing_time_minutes, comprehension_time_minutes, essay_time_minutes,
          editing_instruction, editing_original_text, editing_corrected_text, editing_extra_notes,
          comp_text_title, comp_author_name, comp_main_text, comp_cover_url,
          essay_title, essay_prompt, essay_instructions, essay_criteria, essay_max_score,
          sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        title.slice(0, 220),
        String(body.description ?? '').slice(0, 1200),
        String(body.instructions ?? '').slice(0, 2000),
        status,
        totalMin,
        editMin,
        compMin,
        essayMin,
        String(body.editingInstruction ?? ''),
        String(body.editingOriginalText ?? ''),
        String(body.editingCorrectedText ?? ''),
        String(body.editingExtraNotes ?? ''),
        String(body.compTextTitle ?? ''),
        String(body.compAuthorName ?? ''),
        String(body.compMainText ?? ''),
        String(body.essayTitle ?? ''),
        String(body.essayPrompt ?? ''),
        String(body.essayInstructions ?? ''),
        String(body.essayCriteria ?? ''),
        essayMaxScore,
        maxOrder + 1,
        ts,
        ts
      );
      saveSimChildren(id, body);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.status(201).json({ id, simulation: loadSimDetail(id, true) });
  });

  router.put('/api/admin/simulations/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id);
    const existing = db.prepare('SELECT id FROM exam_simulations WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'სიმულაცია ვერ მოიძებნა.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const title = String(body.title ?? '').trim();
    if (!title) {
      res.status(400).json({ error: 'შეიყვანეთ სიმულაციის სათაური.' });
      return;
    }
    const status = (VALID_STATUSES as readonly string[]).includes(String(body.status))
      ? String(body.status)
      : 'draft';

    const editMin = clampMinutes(body.editingTimeMinutes, 0);
    const compMin = clampMinutes(body.comprehensionTimeMinutes, 0);
    const essayMin = clampMinutes(body.essayTimeMinutes, 0);
    const totalMin = clampMinutes(body.totalTimeMinutes, editMin + compMin + essayMin);
    const essayMaxScore = Math.max(1, Number(body.essayMaxScore ?? 34) || 34);

    db.exec('BEGIN');
    try {
      db.prepare(
        `UPDATE exam_simulations
         SET title = ?, description = ?, instructions = ?, status = ?,
             total_time_minutes = ?, editing_time_minutes = ?, comprehension_time_minutes = ?, essay_time_minutes = ?,
             editing_instruction = ?, editing_original_text = ?, editing_corrected_text = ?, editing_extra_notes = ?,
             comp_text_title = ?, comp_author_name = ?, comp_main_text = ?,
             essay_title = ?, essay_prompt = ?, essay_instructions = ?, essay_criteria = ?, essay_max_score = ?,
             updated_at = ?
         WHERE id = ?`
      ).run(
        title.slice(0, 220),
        String(body.description ?? '').slice(0, 1200),
        String(body.instructions ?? '').slice(0, 2000),
        status,
        totalMin,
        editMin,
        compMin,
        essayMin,
        String(body.editingInstruction ?? ''),
        String(body.editingOriginalText ?? ''),
        String(body.editingCorrectedText ?? ''),
        String(body.editingExtraNotes ?? ''),
        String(body.compTextTitle ?? ''),
        String(body.compAuthorName ?? ''),
        String(body.compMainText ?? ''),
        String(body.essayTitle ?? ''),
        String(body.essayPrompt ?? ''),
        String(body.essayInstructions ?? ''),
        String(body.essayCriteria ?? ''),
        essayMaxScore,
        nowIso(),
        id
      );
      saveSimChildren(id, body);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.json({ ok: true, simulation: loadSimDetail(id, true) });
  });

  router.patch('/api/admin/simulations/:id/status', requireAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id);
    const status = String(req.body?.status || '');
    if (!(VALID_STATUSES as readonly string[]).includes(status)) {
      res.status(400).json({ error: 'არასწორი სტატუსი.' });
      return;
    }
    db.prepare('UPDATE exam_simulations SET status = ?, updated_at = ? WHERE id = ?').run(
      status,
      nowIso(),
      id
    );
    res.json({ ok: true, status });
  });

  router.delete('/api/admin/simulations/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id);
    const row = db.prepare('SELECT comp_cover_url FROM exam_simulations WHERE id = ?').get(id) as
      | { comp_cover_url: string | null }
      | undefined;
    if (row?.comp_cover_url) {
      const f = safeCoverPath(row.comp_cover_url.split('/').pop() || '');
      if (f && fs.existsSync(f)) fs.unlinkSync(f);
    }
    db.prepare('DELETE FROM exam_simulations WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  router.post('/api/admin/simulations/:id/cover', requireAdmin, (req: AuthedRequest, res: Response) => {
    uploadSimCover.single('cover')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'ქავერის ატვირთვა ვერ მოხერხდა.' });
        return;
      }
      const id = String(req.params.id);
      const row = db.prepare('SELECT comp_cover_url FROM exam_simulations WHERE id = ?').get(id) as
        | { comp_cover_url: string | null }
        | undefined;
      if (!row) {
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        res.status(404).json({ error: 'სიმულაცია ვერ მოიძებნა.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'აირჩიეთ ფოტო.' });
        return;
      }
      if (row.comp_cover_url) {
        const oldFile = safeCoverPath(row.comp_cover_url.split('/').pop() || '');
        if (oldFile && fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
      }
      const coverUrl = `/api/covers/${req.file.filename}`;
      db.prepare('UPDATE exam_simulations SET comp_cover_url = ?, updated_at = ? WHERE id = ?').run(
        coverUrl,
        nowIso(),
        id
      );
      res.json({ coverUrl });
    });
  });

  router.delete('/api/admin/simulations/:id/cover', requireAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id);
    const row = db.prepare('SELECT comp_cover_url FROM exam_simulations WHERE id = ?').get(id) as
      | { comp_cover_url: string | null }
      | undefined;
    if (row?.comp_cover_url) {
      const oldFile = safeCoverPath(row.comp_cover_url.split('/').pop() || '');
      if (oldFile && fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
    }
    db.prepare('UPDATE exam_simulations SET comp_cover_url = NULL, updated_at = ? WHERE id = ?').run(
      nowIso(),
      id
    );
    res.json({ ok: true });
  });

  // Admin: list submitted & graded attempts
  router.get('/api/admin/simulation-attempts', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT a.*, s.title as simulation_title, s.essay_max_score,
                u.email, p.first_name, p.last_name
         FROM sim_attempts a
         JOIN exam_simulations s ON s.id = a.simulation_id
         JOIN users u ON u.id = a.user_id
         LEFT JOIN user_profiles p ON p.user_id = a.user_id
         WHERE a.status != 'in_progress'
         ORDER BY CASE WHEN a.status = 'submitted' THEN 0 ELSE 1 END,
                  COALESCE(a.submitted_at, a.updated_at) DESC
         LIMIT 200`
      )
      .all() as Array<Record<string, unknown>>;

    res.json({
      attempts: rows.map((r) => ({
        id: r.id,
        simulationId: r.simulation_id,
        simulationTitle: r.simulation_title,
        userId: r.user_id,
        userName:
          `${String(r.first_name ?? '')} ${String(r.last_name ?? '')}`.trim() || String(r.email ?? ''),
        userEmail: r.email,
        status: r.status,
        currentStage: Number(r.current_stage),
        stage2Score: Number(r.stage2_score ?? 0),
        stage2MaxScore: Number(r.stage2_max_score ?? 0),
        essayScore:
          r.essay_score === null || r.essay_score === undefined ? null : Number(r.essay_score),
        essayMaxScore: Number(r.essay_max_score ?? 34),
        totalTimeSec: Number(r.total_time_sec ?? 0),
        submittedAt: r.submitted_at,
        gradedAt: r.graded_at,
        updatedAt: r.updated_at,
      })),
    });
  });

  // Admin: view full attempt for grading
  router.get(
    '/api/admin/simulation-attempts/:attemptId',
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const row = db
        .prepare(
          `SELECT a.*, u.email, p.first_name, p.last_name
           FROM sim_attempts a
           JOIN users u ON u.id = a.user_id
           LEFT JOIN user_profiles p ON p.user_id = a.user_id
           WHERE a.id = ?`
        )
        .get(String(req.params.attemptId)) as Record<string, unknown> | undefined;

      if (!row) {
        res.status(404).json({ error: 'ნაშრომი ვერ მოიძებნა.' });
        return;
      }

      res.json({ result: buildAttemptResult(row) });
    }
  );

  // Admin: grade student essay & leave comment
  router.put(
    '/api/admin/simulation-attempts/:attemptId/grade',
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const attemptId = String(req.params.attemptId);
      const row = db
        .prepare(
          `SELECT a.id, a.simulation_id, s.essay_max_score
           FROM sim_attempts a
           JOIN exam_simulations s ON s.id = a.simulation_id
           WHERE a.id = ?`
        )
        .get(attemptId) as { id: string; simulation_id: string; essay_max_score: number } | undefined;

      if (!row) {
        res.status(404).json({ error: 'ნაშრომი ვერ მოიძებნა.' });
        return;
      }

      const maxScore = Number(row.essay_max_score ?? 34);
      const rawScore = Number(req.body?.essayScore);
      if (!Number.isFinite(rawScore)) {
        res.status(400).json({ error: 'მიუთითეთ სწორი ქულა.' });
        return;
      }
      const clampedScore = Math.max(0, Math.min(maxScore, Math.round(rawScore * 10) / 10));
      const comment = String(req.body?.essayAdminComment ?? '').trim().slice(0, 4000);
      const ts = nowIso();

      db.prepare(
        `UPDATE sim_attempts
         SET status = 'graded', essay_score = ?, essay_admin_comment = ?,
             graded_by_id = ?, graded_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(clampedScore, comment, req.user!.id, ts, ts, attemptId);

      const updated = db
        .prepare(
          `SELECT a.*, u.email, p.first_name, p.last_name
           FROM sim_attempts a
           JOIN users u ON u.id = a.user_id
           LEFT JOIN user_profiles p ON p.user_id = a.user_id
           WHERE a.id = ?`
        )
        .get(attemptId) as Record<string, unknown>;

      res.json({ ok: true, result: buildAttemptResult(updated) });
    }
  );

  return router;
}
