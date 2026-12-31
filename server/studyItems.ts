import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import type { Request, Response } from 'express';
import multer from 'multer';
import { COVERS_DIR, db, newId, nowIso, recordDailyActivity } from './db.ts';
import { requireAdmin, requireAuth } from './auth.ts';
import type { AuthedRequest } from './auth.ts';
import {
  UNIFIED_EXAM_FORMAT,
  gradeComprehensionQuiz,
  gradeEditingFullText,
  inferEditingCategory,
} from './gradingEngine.ts';
import type { ComprehensionQuestionDef, EditableErrorDef } from './gradingEngine.ts';

function parseAlternatives(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((x) => String(x || '').trim()).filter(Boolean);
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map((x) => String(x || '').trim()).filter(Boolean);
    } catch {
      return raw.split(/[\n;|]+/).map((s) => s.trim()).filter(Boolean);
    }
  }
  return [];
}

function recordStudyMaterialAttempt(params: {
  userId: string;
  track: 'editing' | 'comprehension';
  itemId: string;
  title: string;
  score: number;
  maxScore: number;
  percentage: number;
  weakTopics: string[];
  payload: unknown;
  result: unknown;
}): void {
  try {
    db.prepare(
      `INSERT INTO curriculum_attempts (
        id, user_id, track, exercise_id, exercise_title, selected_option, score, max_score,
        percentage, weak_topics_json, payload_json, result_json, status, graded_score, source_type, created_at
      ) VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, 'graded', ?, 'study_material', ?)`
    ).run(
      newId(),
      params.userId,
      params.track,
      params.itemId,
      params.title,
      params.score,
      params.maxScore,
      params.percentage,
      JSON.stringify(params.weakTopics),
      JSON.stringify(params.payload),
      JSON.stringify(params.result),
      params.score,
      nowIso()
    );
  } catch {
    // Fallback gracefully if column migration hasn't run yet in standalone tests
  }
}

const VALID_TYPES = ['editing', 'terminology', 'comprehension'] as const;
const VALID_STATUSES = ['draft', 'published', 'hidden'] as const;

function safeCoverPath(filename: string): string | null {
  const cleanName = path.basename(filename);
  const resolved = path.resolve(COVERS_DIR, cleanName);
  if (!resolved.startsWith(COVERS_DIR + path.sep)) return null;
  return resolved;
}

const studyCoverStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, COVERS_DIR),
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname).toLowerCase();
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'];
    const safeExt = allowed.includes(rawExt) ? rawExt : '.jpg';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const uploadStudyCover = multer({
  storage: studyCoverStorage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const okMime = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'image/avif',
    ].includes(file.mimetype);
    if (okMime) cb(null, true);
    else cb(new Error('დაშვებულია JPG, PNG, WEBP, GIF ან AVIF ფორმატის ფოტო.'));
  },
});

function loadItemDetail(itemId: string, includeAnswers: boolean): Record<string, unknown> | null {
  const row = db.prepare('SELECT * FROM study_items WHERE id = ?').get(itemId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;

  const base: Record<string, unknown> = {
    id: row.id,
    itemType: row.item_type,
    title: row.title,
    shortDescription: row.short_description,
    category: row.category,
    coverUrl: row.cover_url,
    status: row.status,
    sortOrder: Number(row.sort_order),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  if (row.item_type === 'editing') {
    const det = db.prepare('SELECT * FROM editing_details WHERE item_id = ?').get(itemId) as
      | Record<string, unknown>
      | undefined;
    const errs = db
      .prepare('SELECT * FROM editing_errors WHERE item_id = ? ORDER BY sort_order ASC, rowid ASC')
      .all(itemId) as Array<Record<string, unknown>>;

    base.instruction = det?.instruction ?? '';
    base.originalText = det?.original_text ?? '';
    base.elementCount = errs.length;
    if (includeAnswers) {
      base.correctedText = det?.corrected_text ?? '';
      base.extraNotes = det?.extra_notes ?? '';
      base.errors = errs.map((e) => ({
        id: e.id,
        incorrectFragment: e.incorrect_fragment,
        correctFragment: e.correct_fragment,
        errorType: e.error_type,
        category: inferEditingCategory(String(e.error_type ?? ''), String(e.category ?? '')),
        points: Math.max(0.5, Number(e.points ?? 1) || 1),
        alternatives: parseAlternatives(e.alternatives_json),
        explanation: e.explanation,
        sortOrder: Number(e.sort_order),
      }));
    }
  } else if (row.item_type === 'terminology') {
    const det = db.prepare('SELECT * FROM term_details WHERE item_id = ?').get(itemId) as
      | Record<string, unknown>
      | undefined;
    const exs = db
      .prepare('SELECT * FROM term_examples WHERE item_id = ? ORDER BY sort_order ASC, rowid ASC')
      .all(itemId) as Array<Record<string, unknown>>;
    const rels = db
      .prepare(
        `SELECT si.id, si.title, si.category, si.short_description, si.cover_url, si.status
         FROM term_relations tr
         JOIN study_items si ON si.id = tr.related_item_id
         WHERE tr.item_id = ? ${includeAnswers ? '' : "AND si.status = 'published'"}
         ORDER BY si.title ASC`
      )
      .all(itemId) as Array<Record<string, unknown>>;

    base.shortDefinition = det?.short_definition ?? '';
    base.fullDefinition = det?.full_definition ?? '';
    base.elementCount = exs.length;
    base.relatedCount = rels.length;
    base.examples = exs.map((ex) => ({
      id: ex.id,
      exampleText: ex.example_text,
      explanation: ex.explanation,
      sortOrder: Number(ex.sort_order),
    }));
    base.relatedTerms = rels.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      shortDescription: r.short_description,
      coverUrl: r.cover_url,
    }));
  } else if (row.item_type === 'comprehension') {
    const det = db.prepare('SELECT * FROM comprehension_details WHERE item_id = ?').get(itemId) as
      | Record<string, unknown>
      | undefined;
    const qs = db
      .prepare('SELECT * FROM comprehension_questions WHERE item_id = ? ORDER BY sort_order ASC, rowid ASC')
      .all(itemId) as Array<Record<string, unknown>>;

    base.textTitle = det?.text_title ?? '';
    base.authorName = det?.author_name ?? '';
    base.mainText = det?.main_text ?? '';
    base.elementCount = qs.length;
    base.questions = qs.map((q) => {
      const opts = db
        .prepare('SELECT * FROM comprehension_options WHERE question_id = ? ORDER BY sort_order ASC, rowid ASC')
        .all(String(q.id)) as Array<Record<string, unknown>>;
      return {
        id: q.id,
        prompt: q.prompt,
        skillTag: '',
        sortOrder: Number(q.sort_order),
        ...(includeAnswers
          ? { explanation: q.explanation, sourceExcerpt: String(q.source_excerpt ?? '') }
          : {}),
        options: opts.map((o) => ({
          id: o.id,
          label: o.label,
          sortOrder: Number(o.sort_order),
          ...(includeAnswers ? { isCorrect: Boolean(o.is_correct) } : {}),
        })),
      };
    });
  }

  return base;
}

function saveTypeDetails(itemId: string, itemType: string, body: Record<string, unknown>): void {
  if (itemType === 'editing') {
    const instruction = String(body.instruction ?? '');
    const originalText = String(body.originalText ?? '');
    const correctedText = String(body.correctedText ?? '');
    const extraNotes = String(body.extraNotes ?? '');

    db.prepare(
      `INSERT INTO editing_details (item_id, instruction, original_text, corrected_text, extra_notes)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(item_id) DO UPDATE SET
         instruction = excluded.instruction,
         original_text = excluded.original_text,
         corrected_text = excluded.corrected_text,
         extra_notes = excluded.extra_notes`
    ).run(itemId, instruction, originalText, correctedText, extraNotes);

    if (Array.isArray(body.errors)) {
      db.prepare('DELETE FROM editing_errors WHERE item_id = ?').run(itemId);
      const stmt = db.prepare(
        `INSERT INTO editing_errors (
           id, item_id, incorrect_fragment, correct_fragment, error_type,
           category, points, alternatives_json, explanation, sort_order
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      body.errors.forEach((raw: unknown, idx: number) => {
        if (!raw || typeof raw !== 'object') return;
        const e = raw as Record<string, unknown>;
        const inc = String(e.incorrectFragment ?? '').trim();
        const cor = String(e.correctFragment ?? '').trim();
        const exp = String(e.explanation ?? '').trim();
        if (!inc && !cor && !exp) return;
        const errType = String(e.errorType ?? '').trim();
        const category = inferEditingCategory(errType, String(e.category ?? ''));
        const pts = Math.max(0.5, Number(e.points ?? 1) || 1);
        const alts = parseAlternatives(e.alternatives);
        stmt.run(newId(), itemId, inc, cor, errType, category, pts, JSON.stringify(alts), exp, idx + 1);
      });
    }
  } else if (itemType === 'terminology') {
    const shortDef = String(body.shortDefinition ?? '');
    const fullDef = String(body.fullDefinition ?? '');
    db.prepare(
      `INSERT INTO term_details (item_id, short_definition, full_definition)
       VALUES (?, ?, ?)
       ON CONFLICT(item_id) DO UPDATE SET
         short_definition = excluded.short_definition,
         full_definition = excluded.full_definition`
    ).run(itemId, shortDef, fullDef);

    if (Array.isArray(body.examples)) {
      db.prepare('DELETE FROM term_examples WHERE item_id = ?').run(itemId);
      const stmt = db.prepare(
        `INSERT INTO term_examples (id, item_id, example_text, explanation, sort_order)
         VALUES (?, ?, ?, ?, ?)`
      );
      body.examples.forEach((raw: unknown, idx: number) => {
        if (!raw || typeof raw !== 'object') return;
        const ex = raw as Record<string, unknown>;
        const text = String(ex.exampleText ?? '').trim();
        const exp = String(ex.explanation ?? '').trim();
        if (!text && !exp) return;
        stmt.run(newId(), itemId, text, exp, idx + 1);
      });
    }

    if (Array.isArray(body.relatedTermIds)) {
      db.prepare('DELETE FROM term_relations WHERE item_id = ?').run(itemId);
      const checkExists = db.prepare(
        "SELECT id FROM study_items WHERE id = ? AND item_type = 'terminology'"
      );
      const insertRel = db.prepare(
        'INSERT OR IGNORE INTO term_relations (item_id, related_item_id) VALUES (?, ?)'
      );
      for (const rawId of body.relatedTermIds) {
        const rid = String(rawId || '');
        if (!rid || rid === itemId) continue;
        if (checkExists.get(rid)) {
          insertRel.run(itemId, rid);
        }
      }
    }
  } else if (itemType === 'comprehension') {
    const textTitle = String(body.textTitle ?? '');
    const authorName = String(body.authorName ?? '');
    const mainText = String(body.mainText ?? '');
    db.prepare(
      `INSERT INTO comprehension_details (item_id, text_title, author_name, main_text)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(item_id) DO UPDATE SET
         text_title = excluded.text_title,
         author_name = excluded.author_name,
         main_text = excluded.main_text`
    ).run(itemId, textTitle, authorName, mainText);

    if (Array.isArray(body.questions)) {
      db.prepare('DELETE FROM comprehension_questions WHERE item_id = ?').run(itemId);
      const qStmt = db.prepare(
        `INSERT INTO comprehension_questions (id, item_id, prompt, skill_tag, explanation, source_excerpt, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      const oStmt = db.prepare(
        `INSERT INTO comprehension_options (id, question_id, label, is_correct, sort_order)
         VALUES (?, ?, ?, ?, ?)`
      );
      body.questions.forEach((raw: unknown, idx: number) => {
        if (!raw || typeof raw !== 'object') return;
        const q = raw as Record<string, unknown>;
        const prompt = String(q.prompt ?? '').trim();
        if (!prompt) return;
        const qid = newId();
        qStmt.run(
          qid,
          itemId,
          prompt,
          '',
          String(q.explanation ?? '').trim(),
          String(q.sourceExcerpt ?? '').trim(),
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
}

export function createStudyItemsRouter(): express.Router {
  const router = express.Router();

  // Public list (admin can pass ?all=1 to see draft & hidden)
  router.get('/api/study-items', requireAuth, (req: AuthedRequest, res: Response) => {
    const includeAll = req.user?.role === 'admin' && req.query.all === '1';
    const typeFilter = typeof req.query.type === 'string' && (VALID_TYPES as readonly string[]).includes(req.query.type)
      ? req.query.type
      : null;
    const catFilter = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const qFilter = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const where: string[] = [];
    const params: Array<string | number> = [];

    if (!includeAll) where.push("si.status = 'published'");
    if (typeFilter) {
      where.push('si.item_type = ?');
      params.push(typeFilter);
    }
    if (catFilter) {
      where.push('si.category = ?');
      params.push(catFilter);
    }
    if (qFilter) {
      where.push('(LOWER(si.title) LIKE ? OR LOWER(si.short_description) LIKE ? OR LOWER(si.category) LIKE ?)');
      const like = `%${qFilter}%`;
      params.push(like, like, like);
    }

    const sql = `
      SELECT si.*,
        CASE si.item_type
          WHEN 'editing' THEN (SELECT COUNT(*) FROM editing_errors ee WHERE ee.item_id = si.id)
          WHEN 'terminology' THEN (SELECT COUNT(*) FROM term_examples te WHERE te.item_id = si.id)
          WHEN 'comprehension' THEN (SELECT COUNT(*) FROM comprehension_questions cq WHERE cq.item_id = si.id)
          ELSE 0
        END as element_count,
        CASE si.item_type
          WHEN 'terminology' THEN (SELECT COUNT(*) FROM term_relations tr WHERE tr.item_id = si.id)
          ELSE 0
        END as related_count
      FROM study_items si
      ${where.length > 0 ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY si.sort_order ASC, si.updated_at DESC
    `;

    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    const categories = Array.from(new Set(rows.map((r) => String(r.category || '')).filter(Boolean))).sort();

    res.json({
      items: rows.map((r) => ({
        id: r.id,
        itemType: r.item_type,
        title: r.title,
        shortDescription: r.short_description,
        category: r.category,
        coverUrl: r.cover_url,
        status: r.status,
        sortOrder: Number(r.sort_order),
        elementCount: Number(r.element_count),
        relatedCount: Number(r.related_count),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
      categories,
    });
  });

  // Public detail (hides editing answers & comprehension keys for non-admin requests)
  router.get('/api/study-items/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id);
    const forAdmin = req.user?.role === 'admin' && req.query.admin === '1';
    const raw = db.prepare('SELECT status FROM study_items WHERE id = ?').get(id) as
      | { status: string }
      | undefined;

    if (!raw || (raw.status !== 'published' && req.user?.role !== 'admin')) {
      res.status(404).json({ error: 'სასწავლო მასალა ვერ მოიძებნა.' });
      return;
    }

    const detail = loadItemDetail(id, forAdmin);
    res.json({ item: detail });
  });

  // Student check/grade for Editing task via UNIFIED grading engine
  router.post('/api/study-items/:id/editing-check', requireAuth, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id);
    const item = db
      .prepare("SELECT id, title, status, item_type FROM study_items WHERE id = ? AND item_type = 'editing'")
      .get(id) as { id: string; title: string; status: string } | undefined;

    if (!item || (item.status !== 'published' && req.user?.role !== 'admin')) {
      res.status(404).json({ error: 'რედაქტირების დავალება ვერ მოიძებნა.' });
      return;
    }

    const det = db
      .prepare('SELECT original_text, corrected_text, extra_notes FROM editing_details WHERE item_id = ?')
      .get(id) as { original_text: string; corrected_text: string; extra_notes: string } | undefined;
    const errs = db
      .prepare('SELECT * FROM editing_errors WHERE item_id = ? ORDER BY sort_order ASC, rowid ASC')
      .all(id) as Array<Record<string, unknown>>;

    const mappedErrors: EditableErrorDef[] = errs.map((e) => ({
      id: String(e.id),
      incorrectFragment: String(e.incorrect_fragment ?? ''),
      correctFragment: String(e.correct_fragment ?? ''),
      errorType: String(e.error_type ?? ''),
      category: inferEditingCategory(String(e.error_type ?? ''), String(e.category ?? '')),
      points: Math.max(0.5, Number(e.points ?? 1) || 1),
      alternatives: parseAlternatives(e.alternatives_json),
      explanation: String(e.explanation ?? ''),
      sortOrder: Number(e.sort_order ?? 0),
    }));

    const studentText = String(req.body?.studentText ?? req.body?.editedText ?? '');
    const configuredMax = mappedErrors.reduce((sum, e) => sum + (e.points ?? 1), 0);
    const unified = gradeEditingFullText({
      originalText: det?.original_text ?? '',
      correctedText: det?.corrected_text ?? '',
      studentText,
      errors: mappedErrors,
      maxScore: configuredMax > 0 ? configuredMax : UNIFIED_EXAM_FORMAT.editingMaxScore,
    });

    if (req.user) {
      recordDailyActivity(req.user.id, `რედაქტირება: ${item.title} (${unified.score}/${unified.maxScore})`);
      if (studentText.trim().length > 0) {
        recordStudyMaterialAttempt({
          userId: req.user.id,
          track: 'editing',
          itemId: id,
          title: item.title,
          score: unified.score,
          maxScore: unified.maxScore,
          percentage: unified.percentage,
          weakTopics: unified.weakTopics,
          payload: { editedText: studentText },
          result: { score: unified.score, maxScore: unified.maxScore, categoryScores: unified.categoryScores },
        });
      }
    }

    res.json({
      ...unified,
      extraNotes: det?.extra_notes ?? '',
      errors: mappedErrors,
      savedToProfile: Boolean(req.user && studentText.trim().length > 0),
    });
  });

  // Student submit for Text Comprehension task via UNIFIED grading engine
  router.post('/api/study-items/:id/comprehension-submit', requireAuth, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id);
    const item = db
      .prepare("SELECT id, title, status, item_type FROM study_items WHERE id = ? AND item_type = 'comprehension'")
      .get(id) as { id: string; title: string; status: string } | undefined;

    if (!item || (item.status !== 'published' && req.user?.role !== 'admin')) {
      res.status(404).json({ error: 'ტექსტის გააზრების დავალება ვერ მოიძებნა.' });
      return;
    }

    const answers = (req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {}) as Record<
      string,
      unknown
    >;

    const qs = db
      .prepare('SELECT * FROM comprehension_questions WHERE item_id = ? ORDER BY sort_order ASC, rowid ASC')
      .all(id) as Array<Record<string, unknown>>;

    const questionDefs: ComprehensionQuestionDef[] = qs.map((q) => {
      const qid = String(q.id);
      const opts = db
        .prepare('SELECT * FROM comprehension_options WHERE question_id = ? ORDER BY sort_order ASC, rowid ASC')
        .all(qid) as Array<Record<string, unknown>>;

      return {
        id: qid,
        prompt: String(q.prompt ?? ''),
        skillTag: '',
        explanation: String(q.explanation ?? ''),
        sourceExcerpt: String(q.source_excerpt ?? ''),
        points: 1,
        options: opts.map((o) => ({
          id: String(o.id),
          label: String(o.label ?? ''),
          isCorrect: Number(o.is_correct) === 1,
          sortOrder: Number(o.sort_order ?? 0),
        })),
      };
    });

    const graded = gradeComprehensionQuiz(questionDefs, answers);

    if (req.user) {
      recordDailyActivity(req.user.id, `ტექსტის გააზრება: ${item.title} (${graded.percentage}%)`);
      recordStudyMaterialAttempt({
        userId: req.user.id,
        track: 'comprehension',
        itemId: id,
        title: item.title,
        score: graded.score,
        maxScore: graded.maxScore,
        percentage: graded.percentage,
        weakTopics: graded.weakTopics,
        payload: { answers },
        result: { score: graded.score, maxScore: graded.maxScore, correctCount: graded.correctCount, wrongCount: graded.wrongCount },
      });
    }

    res.json({
      score: graded.score,
      total: graded.maxScore,
      maxScore: graded.maxScore,
      percentage: graded.percentage,
      correctCount: graded.correctCount,
      wrongCount: graded.wrongCount,
      weakTopics: graded.weakTopics,
      results: graded.results,
      savedToProfile: Boolean(req.user),
    });
  });

  // =========================================================================
  // ADMIN CRUD
  // =========================================================================

  router.post('/api/admin/study-items', requireAdmin, (req: AuthedRequest, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const itemType = String(body.itemType || '');
    const title = String(body.title ?? '').trim();

    if (!(VALID_TYPES as readonly string[]).includes(itemType)) {
      res.status(400).json({ error: 'არასწორი დავალების ტიპი.' });
      return;
    }
    if (!title) {
      res.status(400).json({ error: 'შეიყვანეთ სათაური.' });
      return;
    }

    const status = (VALID_STATUSES as readonly string[]).includes(String(body.status))
      ? String(body.status)
      : 'draft';

    const maxOrder = (
      db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM study_items WHERE item_type = ?').get(itemType) as {
        m: number;
      }
    ).m;

    const id = newId();
    const ts = nowIso();

    db.exec('BEGIN');
    try {
      db.prepare(
        `INSERT INTO study_items (id, item_type, title, short_description, category, cover_url, status, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`
      ).run(
        id,
        itemType,
        title.slice(0, 220),
        String(body.shortDescription ?? '').slice(0, 1200),
        String(body.category ?? '').trim().slice(0, 120),
        status,
        maxOrder + 1,
        ts,
        ts
      );
      saveTypeDetails(id, itemType, body);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.status(201).json({ id, item: loadItemDetail(id, true) });
  });

  router.put('/api/admin/study-items/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id);
    const existing = db.prepare('SELECT id, item_type FROM study_items WHERE id = ?').get(id) as
      | { id: string; item_type: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'მასალა ვერ მოიძებნა.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const title = String(body.title ?? '').trim();
    if (!title) {
      res.status(400).json({ error: 'შეიყვანეთ სათაური.' });
      return;
    }
    const status = (VALID_STATUSES as readonly string[]).includes(String(body.status))
      ? String(body.status)
      : 'draft';

    db.exec('BEGIN');
    try {
      db.prepare(
        `UPDATE study_items
         SET title = ?, short_description = ?, category = ?, status = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        title.slice(0, 220),
        String(body.shortDescription ?? '').slice(0, 1200),
        String(body.category ?? '').trim().slice(0, 120),
        status,
        nowIso(),
        id
      );
      saveTypeDetails(id, existing.item_type, body);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.json({ ok: true, item: loadItemDetail(id, true) });
  });

  router.patch('/api/admin/study-items/:id/status', requireAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id);
    const status = String(req.body?.status || '');
    if (!(VALID_STATUSES as readonly string[]).includes(status)) {
      res.status(400).json({ error: 'არასწორი სტატუსი.' });
      return;
    }
    db.prepare('UPDATE study_items SET status = ?, updated_at = ? WHERE id = ?').run(status, nowIso(), id);
    res.json({ ok: true, status });
  });

  router.delete('/api/admin/study-items/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id);
    const row = db.prepare('SELECT cover_url FROM study_items WHERE id = ?').get(id) as
      | { cover_url: string | null }
      | undefined;
    if (row?.cover_url) {
      const f = safeCoverPath(row.cover_url.split('/').pop() || '');
      if (f && fs.existsSync(f)) fs.unlinkSync(f);
    }
    db.prepare('DELETE FROM study_items WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  router.post('/api/admin/study-items/:id/cover', requireAdmin, (req: AuthedRequest, res: Response) => {
    uploadStudyCover.single('cover')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'ქავერის ატვირთვა ვერ მოხერხდა.' });
        return;
      }
      const id = String(req.params.id);
      const row = db.prepare('SELECT cover_url FROM study_items WHERE id = ?').get(id) as
        | { cover_url: string | null }
        | undefined;
      if (!row) {
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        res.status(404).json({ error: 'მასალა ვერ მოიძებნა.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'აირჩიეთ ფოტო.' });
        return;
      }
      if (row.cover_url) {
        const oldFile = safeCoverPath(row.cover_url.split('/').pop() || '');
        if (oldFile && fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
      }
      const coverUrl = `/api/covers/${req.file.filename}`;
      db.prepare('UPDATE study_items SET cover_url = ?, updated_at = ? WHERE id = ?').run(
        coverUrl,
        nowIso(),
        id
      );
      res.json({ coverUrl });
    });
  });

  router.delete('/api/admin/study-items/:id/cover', requireAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id);
    const row = db.prepare('SELECT cover_url FROM study_items WHERE id = ?').get(id) as
      | { cover_url: string | null }
      | undefined;
    if (row?.cover_url) {
      const oldFile = safeCoverPath(row.cover_url.split('/').pop() || '');
      if (oldFile && fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
    }
    db.prepare('UPDATE study_items SET cover_url = NULL, updated_at = ? WHERE id = ?').run(nowIso(), id);
    res.json({ ok: true });
  });

  return router;
}

// Keep unused Request import clean if needed
export type _Req = Request;
