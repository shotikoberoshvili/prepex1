import express from 'express';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { db, getSetting, newId, nowIso, recordDailyActivity } from './db.ts';
import { requireAdmin, requireAuth } from './auth.ts';
import type { AuthedRequest } from './auth.ts';
import {
  UNIFIED_EXAM_FORMAT,
  gradeEditingFullText,
} from './gradingEngine.ts';
import type { EditableErrorDef } from './gradingEngine.ts';
import {
  SEED_COMP_EXERCISES,
  SEED_CURRICULUM_LESSONS,
  SEED_EDITING_EXERCISES,
  SEED_ESSAY_TASKS,
} from './curriculumData.ts';
import type {
  SeedCompExercise,
  SeedEditingError,
  SeedEditingExercise,
  SeedEssayOption,
  SeedEssayTask,
} from './curriculumData.ts';
import {
  EDITING_OFFICIAL_CATEGORIES,
  ESSAY_LEARNING_RUBRIC,
  EXAM_2027_META,
  TRACK_LABELS,
  TRACK_MAX_POINTS,
} from '../src/types/curriculum.ts';
import type {
  CurriculumAttemptSummary,
  CurriculumTrack,
  EditingCategoryScore,
  EditingErrorAnalysisItem,
  EssayCriterionResult,
  EssayIssueFlag,
  TrackProgressStats,
} from '../src/types/curriculum.ts';

const VALID_TRACKS = ['comprehension', 'essay', 'editing'] as const;

function isValidTrack(value: string): value is CurriculumTrack {
  return (VALID_TRACKS as readonly string[]).includes(value);
}

// ============================================================================
// 1. ADDITIVE SCHEMA & SAFE SEEDING (TOUCHES ZERO EXISTING TABLES)
// ============================================================================

function initCurriculumSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS curriculum_lessons (
      id TEXT PRIMARY KEY,
      track TEXT NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      explanation TEXT NOT NULL,
      example_title TEXT NOT NULL,
      example_text TEXT NOT NULL,
      example_weak_text TEXT NOT NULL,
      example_analysis TEXT NOT NULL,
      mini_exercise_json TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS curriculum_comp_exercises (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      genre TEXT NOT NULL,
      author_name TEXT NOT NULL,
      description TEXT NOT NULL,
      main_text TEXT NOT NULL,
      questions_json TEXT NOT NULL,
      max_score INTEGER NOT NULL DEFAULT 12,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS curriculum_editing_exercises (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category_focus TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      instruction TEXT NOT NULL,
      original_text TEXT NOT NULL,
      corrected_text TEXT NOT NULL,
      errors_json TEXT NOT NULL,
      max_score INTEGER NOT NULL DEFAULT 16,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS curriculum_essay_tasks (
      id TEXT PRIMARY KEY,
      task_kind TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      max_score INTEGER NOT NULL DEFAULT 32,
      structure_guide_json TEXT NOT NULL,
      option_a_json TEXT NOT NULL,
      option_b_json TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS curriculum_lesson_progress (
      user_id TEXT NOT NULL,
      lesson_id TEXT NOT NULL,
      track TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 1,
      mini_score INTEGER,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, lesson_id)
    );

    CREATE TABLE IF NOT EXISTS curriculum_attempts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      track TEXT NOT NULL,
      exercise_id TEXT NOT NULL,
      exercise_title TEXT NOT NULL,
      selected_option TEXT NOT NULL DEFAULT '',
      score REAL NOT NULL,
      max_score REAL NOT NULL,
      percentage INTEGER NOT NULL,
      weak_topics_json TEXT NOT NULL DEFAULT '[]',
      payload_json TEXT NOT NULL DEFAULT '{}',
      result_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_curr_attempts_user_track
      ON curriculum_attempts (user_id, track, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_curr_progress_user_track
      ON curriculum_lesson_progress (user_id, track);
  `);

  // Safe additive columns for admin-graded essays & unified result bucketing
  const cols = db.prepare('PRAGMA table_info(curriculum_attempts)').all() as Array<{ name: string }>;
  const has = (c: string) => cols.some((x) => x.name === c);
  if (!has('status')) {
    db.exec("ALTER TABLE curriculum_attempts ADD COLUMN status TEXT NOT NULL DEFAULT 'graded'");
  }
  if (!has('admin_comment')) {
    db.exec("ALTER TABLE curriculum_attempts ADD COLUMN admin_comment TEXT NOT NULL DEFAULT ''");
  }
  if (!has('graded_by_id')) {
    db.exec("ALTER TABLE curriculum_attempts ADD COLUMN graded_by_id TEXT NOT NULL DEFAULT ''");
  }
  if (!has('graded_at')) {
    db.exec('ALTER TABLE curriculum_attempts ADD COLUMN graded_at TEXT');
  }
  if (!has('graded_score')) {
    db.exec('ALTER TABLE curriculum_attempts ADD COLUMN graded_score REAL');
  }
  if (!has('source_type')) {
    db.exec("ALTER TABLE curriculum_attempts ADD COLUMN source_type TEXT NOT NULL DEFAULT 'focused_practice'");
  }
  if (!has('criteria_scores_json')) {
    db.exec("ALTER TABLE curriculum_attempts ADD COLUMN criteria_scores_json TEXT NOT NULL DEFAULT ''");
  }
}

function seedCurriculumIfEmpty(): void {
  const now = nowIso();

  const lessonCount = (
    db.prepare('SELECT COUNT(*) as c FROM curriculum_lessons').get() as { c: number }
  ).c;
  if (lessonCount === 0) {
    const insertLesson = db.prepare(`
      INSERT INTO curriculum_lessons (
        id, track, category, title, explanation, example_title, example_text,
        example_weak_text, example_analysis, mini_exercise_json, sort_order, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const l of SEED_CURRICULUM_LESSONS) {
      insertLesson.run(
        l.id,
        l.track,
        l.category,
        l.title,
        l.explanation,
        l.exampleTitle,
        l.exampleText,
        l.exampleWeakText,
        l.exampleAnalysis,
        JSON.stringify(l.miniExercise),
        l.sortOrder,
        now
      );
    }
  }

  const hasExistingAdmin = getSetting('admin_claimed') === '1';
  const compCount = (
    db.prepare('SELECT COUNT(*) as c FROM curriculum_comp_exercises').get() as { c: number }
  ).c;
  if (compCount === 0 && !hasExistingAdmin) {
    const insertComp = db.prepare(`
      INSERT INTO curriculum_comp_exercises (
        id, title, genre, author_name, description, main_text, questions_json,
        max_score, sort_order, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const ex of SEED_COMP_EXERCISES) {
      insertComp.run(
        ex.id,
        ex.title,
        ex.genre,
        ex.authorName,
        ex.description,
        ex.mainText,
        JSON.stringify(ex.questions),
        ex.maxScore,
        ex.sortOrder,
        now
      );
    }
  }

  const editCount = (
    db.prepare('SELECT COUNT(*) as c FROM curriculum_editing_exercises').get() as { c: number }
  ).c;
  if (editCount === 0) {
    const insertEdit = db.prepare(`
      INSERT INTO curriculum_editing_exercises (
        id, title, category_focus, difficulty, instruction, original_text,
        corrected_text, errors_json, max_score, sort_order, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const ex of SEED_EDITING_EXERCISES) {
      insertEdit.run(
        ex.id,
        ex.title,
        ex.categoryFocus,
        ex.difficulty,
        ex.instruction,
        ex.originalText,
        ex.correctedText,
        JSON.stringify(ex.errors),
        ex.maxScore,
        ex.sortOrder,
        now
      );
    }
  }

  const essayCount = (
    db.prepare('SELECT COUNT(*) as c FROM curriculum_essay_tasks').get() as { c: number }
  ).c;
  if (essayCount === 0) {
    const insertEssay = db.prepare(`
      INSERT INTO curriculum_essay_tasks (
        id, task_kind, title, description, max_score, structure_guide_json,
        option_a_json, option_b_json, sort_order, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const task of SEED_ESSAY_TASKS) {
      insertEssay.run(
        task.id,
        task.taskKind,
        task.title,
        task.description,
        task.maxScore,
        JSON.stringify(task.structureGuide),
        JSON.stringify(task.optionA),
        task.optionB ? JSON.stringify(task.optionB) : null,
        task.sortOrder,
        now
      );
    }
  }
}

// ============================================================================
// 2. HELPERS & SAFE PARSING
// ============================================================================

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  try {
    if (typeof raw !== 'string') return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/“|”/g, '„')
    .replace(/"/g, '„')
    .trim();
}

function tokenizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[„“”"',.:;!?()[\]{}—–\-…«»]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findLessonIdForTopic(track: CurriculumTrack, topic: string): string | undefined {
  const lessons = db
    .prepare('SELECT id, category, title FROM curriculum_lessons WHERE track = ? ORDER BY sort_order ASC')
    .all(track) as Array<{ id: string; category: string; title: string }>;

  const t = topic.toLowerCase();
  const exact = lessons.find(
    (l) =>
      l.title.toLowerCase().includes(t) ||
      l.category.toLowerCase().includes(t) ||
      t.includes(l.category.toLowerCase())
  );
  if (exact) return exact.id;

  const keywordPairs: Array<[string[], string]> = [
    [['ორთოგრაფ', 'დეფის', 'ბოლო'], 'edit-l-1'],
    [['მორფოლოგ', 'ბრუნვ', 'ზმნ', 'ლექსიკ'], 'edit-l-3'],
    [['სინტაქს', 'შეთანხმებ', 'მართვ'], 'edit-l-5'],
    [['პუნქტუაც', 'მძიმ', 'ბრჭყალ', 'ორწერტილ'], 'edit-l-7'],
    [['სტილ', 'ტავტოლოგ', 'უზუსტ'], 'edit-l-9'],
    [['მთავარ', 'სათაურ'], 'comp-l-1'],
    [['აბზაც', 'არგუმენტ', 'კონტრარგუმენტ', 'მიზეზ'], 'comp-l-7'],
    [['ავტორ', 'პოზიცი', 'მიზან', 'ფაქტ'], 'comp-l-4'],
    [['ქვეტექსტ', 'ლექსიკ', 'ფრაზ', 'დასკვნ'], 'comp-l-10'],
    [['შესავ', 'თეზის', 'პირობ'], 'essay-l-2'],
    [['სტრუქტურ', 'აბზაც', 'აგებ'], 'essay-l-3'],
    [['ანალიზ', 'პერსონაჟ', 'მხატვრულ', 'ეპიზოდ'], 'essay-l-4'],
    [['აქტუალობ', 'თანამედროვ'], 'essay-l-6'],
    [['არგუმენტ', 'აზროვნებ', 'კონტრარგუმენტ'], 'essay-l-7'],
    [['ენობრივ', 'გამართულ', 'სტილ'], 'essay-l-9'],
  ];
  for (const [keys, lessonId] of keywordPairs) {
    if (keys.some((k) => t.includes(k))) {
      const hit = lessons.find((l) => l.id === lessonId);
      if (hit) return hit.id;
    }
  }
  return lessons[0]?.id;
}

// ============================================================================
// 3. CONTEXT-AWARE FULL-TEXT EDITING GRADER (16 PTS: 8 + 2 + 6)
// ============================================================================

function normalizeQuotesForComparison(s: string): string {
  // Normalize Georgian quotes for fair comparison while distinguishing opening vs closing position when checking ee1-14
  return s.replace(/[ \t]+/g, ' ').replace(/\r\n/g, '\n').trim();
}

function checkPunctuationTarget(studentText: string, err: SeedEditingError): 'fixed' | 'missed' | 'wrong_fix' {
  const s = normalizeQuotesForComparison(studentText);
  const inc = err.incorrectFragment;
  const cor = err.correctFragment;

  // Special case: quote + period order (e.g., „...უძლებს.“ vs „...უძლებს“.)
  if (inc.includes('.“') || cor.includes('“.')) {
    if (s.includes(cor) || /უძლებს[“”"]\./.test(s)) return 'fixed';
    if (s.includes(inc) || /უძლებს\.[“”"]/.test(s)) return 'missed';
    return 'wrong_fix';
  }

  // Exact target present
  if (s.includes(cor)) return 'fixed';

  // For multi-word spans containing a comma or colon (e.g. "სამწუხაროდ ზოგ-ზოგიერთი" -> "სამწუხაროდ, ზოგიერთი"),
  // check specifically whether the punctuation mark was placed after the first word!
  const corMatch = cor.match(/^(\S+)([,:;])\s+/);
  const incMatch = inc.match(/^(\S+)\s+/);
  if (corMatch && incMatch && corMatch[1] === incMatch[1]) {
    const firstWord = escapeRegex(corMatch[1]);
    const mark = escapeRegex(corMatch[2]);
    const nextWordBase = escapeRegex(cor.replace(corMatch[0], '').split(/\s+/)[0] || '');
    const fixedRegex = new RegExp(`${firstWord}${mark}\\s+(?:ზოგ-)?${nextWordBase}`);
    if (fixedRegex.test(s)) return 'fixed';
    const rawMissingRegex = new RegExp(`${firstWord}\\s+(?:ზოგ-)?${nextWordBase}`);
    if (rawMissingRegex.test(s)) return 'missed';
  }

  if (s.includes(inc)) return 'missed';
  return 'wrong_fix';
}

function evaluateEditingSubmission(ex: SeedEditingExercise, rawStudentText: string) {
  const studentText = normalizeQuotesForComparison(rawStudentText);
  const originalText = normalizeQuotesForComparison(ex.originalText);
  const origWords = tokenizeWords(originalText);
  const studWords = tokenizeWords(studentText);

  const lengthRatio = origWords.length > 0 ? studWords.length / origWords.length : 0;
  let integrityOk = true;
  let integrityNote = 'ტექსტის მთლიანობა დაცულია — გადამოწმებულია სრული გადაწერილი ვერსია.';

  if (studWords.length === 0) {
    integrityOk = false;
    integrityNote = 'ტექსტი ცარიელია — საჭიროა მთლიანი ტექსტის გადაწერა.';
  } else if (lengthRatio < 0.72) {
    integrityOk = false;
    integrityNote = `ყურადღება: ტექსტი ზედმეტად შემოკლებულია (${studWords.length} / ${origWords.length} სიტყვა). რედაქტირებისას მთლიანი ტექსტი უნდა შენარჩუნდეს.`;
  } else if (lengthRatio > 1.35) {
    integrityOk = false;
    integrityNote = `ყურადღება: ტექსტში დამატებულია ზედმეტი მოცულობის ფრაგმენტები (${studWords.length} / ${origWords.length} სიტყვა).`;
  }

  const fixedErrors: EditingErrorAnalysisItem[] = [];
  const missedErrors: EditingErrorAnalysisItem[] = [];
  const wrongFixes: EditingErrorAnalysisItem[] = [];

  const catTotals: Record<'grammar' | 'style' | 'punctuation', { score: number; maxScore: number; fixedCount: number; totalCount: number }> = {
    grammar: { score: 0, maxScore: 0, fixedCount: 0, totalCount: 0 },
    style: { score: 0, maxScore: 0, fixedCount: 0, totalCount: 0 },
    punctuation: { score: 0, maxScore: 0, fixedCount: 0, totalCount: 0 },
  };

  for (const err of ex.errors) {
    const bucket = catTotals[err.category];
    bucket.maxScore += err.points;
    bucket.totalCount += 1;

    let status: 'fixed' | 'missed' | 'wrong_fix';
    if (!integrityOk && studWords.length === 0) {
      status = 'missed';
    } else if (err.category === 'punctuation') {
      status = checkPunctuationTarget(studentText, err);
    } else {
      const corClean = err.correctFragment.trim();
      const incClean = err.incorrectFragment.trim();

      // Special multi-change case (e.g., "იძახის რომ" -> "აღნიშნავს, რომ" where word replacement alone could be "ამბობს")
      if (err.id === 'ee2-3') {
        if (studentText.includes('აღნიშნავს, რომ') || studentText.includes('ამბობს, რომ') || studentText.includes('აღნიშნავს რომ') || studentText.includes('ამბობს რომ')) {
          status = 'fixed';
        } else if (studentText.includes('იძახის')) {
          status = 'missed';
        } else {
          status = 'wrong_fix';
        }
      } else if (studentText.includes(corClean)) {
        // Also guard against leaving the exact wrong fragment elsewhere (rare)
        const incCount = originalText.split(incClean).length - 1;
        const studIncCount = studentText.split(incClean).length - 1;
        if (incClean.includes(' ') || studIncCount < incCount) {
          status = 'fixed';
        } else {
          status = 'missed';
        }
      } else if (studentText.includes(incClean)) {
        status = 'missed';
      } else {
        // Check if student used an acceptable variant like „ზოგიერთი“ inside punctuation-modified context
        const wordsCore = corClean.split(/\s+/).filter((w) => w.length > 0);
        if (err.id === 'ee1-10' && studentText.includes('ძირითადი საგანძური') && !studentText.includes('მთავარი ძირითადი საგანძური')) {
          status = 'fixed';
        } else if (err.id === 'ee2-9' && studentText.includes('თავიდან ანგრევს') && !studentText.includes('თავიდან ხელახლა')) {
          status = 'fixed';
        } else if (err.id === 'ee2-10' && (studentText.includes('შეიძლება დააზიანოს') || studentText.includes('შეიძლება შელახოს'))) {
          status = 'fixed';
        } else if (wordsCore.length === 1 && new RegExp(`(^|[\\s„,(])${escapeRegex(wordsCore[0])}([\\s.,;:!?“”")]|$)`).test(studentText)) {
          status = 'fixed';
        } else {
          status = 'wrong_fix';
        }
      }
    }

    const item: EditingErrorAnalysisItem = {
      ...err,
      status,
    };

    if (status === 'fixed') {
      fixedErrors.push(item);
      bucket.score += err.points;
      bucket.fixedCount += 1;
    } else if (status === 'missed') {
      missedErrors.push(item);
    } else {
      wrongFixes.push(item);
    }
  }

  // Detect unnecessary edits: words that were untouched between original and corrected
  // but were removed/replaced by the student (capped to keep feedback clean).
  const expectedWords = new Set(tokenizeWords(ex.correctedText));
  const origSet = new Set(origWords);
  const unchangedOriginal = Array.from(origSet).filter((w) => expectedWords.has(w) && w.length >= 4);
  const studWordSet = new Set(studWords);
  const unnecessaryEdits: string[] = [];

  if (integrityOk) {
    for (const w of unchangedOriginal) {
      if (!studWordSet.has(w)) {
        // Ignore if replaced as part of expected ee2-3 variant ("ამბობს")
        if (w === 'არქიტექტორების') continue;
        unnecessaryEdits.push(`უცვლელი სიტყვა „${w}“ ამოღებულია ან შეიცვალა`);
      }
      if (unnecessaryEdits.length >= 6) break;
    }
  }

  let totalScore = catTotals.grammar.score + catTotals.style.score + catTotals.punctuation.score;
  // If student severely deleted the text, cap score so they can't game substring matching
  if (!integrityOk && lengthRatio < 0.5) {
    totalScore = Math.min(totalScore, Math.round(totalScore * 0.4));
  }

  const categoryScores: EditingCategoryScore[] = EDITING_OFFICIAL_CATEGORIES.map((def) => ({
    key: def.key,
    label: def.label,
    score: catTotals[def.key].score,
    maxScore: catTotals[def.key].maxScore || def.maxScore,
    fixedCount: catTotals[def.key].fixedCount,
    totalCount: catTotals[def.key].totalCount,
  }));

  const weakTopicCounts = new Map<string, number>();
  for (const m of [...missedErrors, ...wrongFixes]) {
    weakTopicCounts.set(m.subtype, (weakTopicCounts.get(m.subtype) || 0) + 1);
  }
  const weakTopics = Array.from(weakTopicCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([t]) => t);

  const percentage = ex.maxScore > 0 ? Math.round((totalScore / ex.maxScore) * 100) : 0;

  return {
    score: totalScore,
    maxScore: ex.maxScore,
    percentage,
    integrityOk,
    integrityNote,
    categoryScores,
    fixedErrors,
    missedErrors,
    wrongFixes,
    unnecessaryEdits,
    studentText: rawStudentText.trim(),
    correctedText: ex.correctedText,
    weakTopics,
    schemeNote: EXAM_2027_META.editingSchemeNote,
  };
}

// ============================================================================
// 4. DETERMINISTIC GEORGIAN ESSAY RUBRIC EVALUATOR (NEVER REWARDS LENGTH ALONE)
// ============================================================================

function countKeywordHits(lowerText: string, keywords: string[]): string[] {
  return keywords.filter((kw) => lowerText.includes(kw.toLowerCase()));
}

function detectLanguageIssues(text: string): { notes: string[]; flags: EssayIssueFlag[]; penalty: number } {
  const notes: string[] = [];
  const flags: EssayIssueFlag[] = [];
  let penalty = 0;

  const commonTypos: Array<{ bad: RegExp; tip: string; sample: string }> = [
    { bad: /ფაქტიურად/gi, tip: '„ფაქტიურად“-ის ნაცვლად სწორია „ფაქტობრივად“.', sample: 'ფაქტიურად' },
    { bad: /ერთერთ/gi, tip: '„ერთ-ერთი“ იწერება დეფისით.', sample: 'ერთერთი' },
    { bad: /არცერთ/gi, tip: '„არც ერთი“ იწერება ცალ-ცალკე.', sample: 'არცერთი' },
    { bad: /იძახის/gi, tip: '„იძახის“ სალაპარაკო ფორმაა; წერილობითში გამოიყენე „ამბობს“ ან „აღნიშნავს“.', sample: 'იძახის' },
    { bad: /სამწუხაროთ/gi, tip: 'ზმნიზედა „სამწუხაროდ“ ბოლოში „-დ“-თი იწერება.', sample: 'სამწუხაროთ' },
    { bad: /რამდენათ/gi, tip: '„რამდენად“ ბოლოში „-დ“-თი იწერება.', sample: 'რამდენათ' },
    { bad: /დრო\s+და\s+დრო/gi, tip: '„დროდადრო“ ერთად იწერება.', sample: 'დრო და დრო' },
    { bad: /უკან\s+დაბრუნ/gi, tip: '„უკან დაბრუნება“ ტავტოლოგიაა — საკმარისია „დაბრუნება“.', sample: 'უკან დაბრუნება' },
    { bad: /თავისი\s+საკუთარ/gi, tip: '„თავისი საკუთარი“ ტავტოლოგიაა.', sample: 'თავისი საკუთარი' },
    { bad: /პირველი\s+დებიუტ/gi, tip: '„პირველი დებიუტი“ ტავტოლოგიაა.', sample: 'პირველი დებიუტი' },
  ];

  for (const rule of commonTypos) {
    if (rule.bad.test(text)) {
      penalty += 0.4;
      notes.push(rule.tip);
      flags.push({
        excerpt: rule.sample,
        category: 'ენობრივი ნორმა',
        message: rule.tip,
      });
    }
  }

  // Missing comma before "რომ" or "თუმცა" or "რათა"
  if (/[ა-ჰ]\s+(რომ|თუმცა|რათა)\s/g.test(text)) {
    const m = text.match(/[ა-ჰ]{2,}\s+(?:რომ|თუმცა|რათა)\s+[ა-ჰ]{2,}/);
    if (m) {
      penalty += 0.35;
      const tip = 'კავშირების „რომ“, „თუმცა“, „რათა“ წინ საჭიროა მძიმე.';
      notes.push(tip);
      flags.push({ excerpt: m[0], category: 'პუნქტუაცია', message: tip });
    }
  }

  // Cliché opener
  if (/უხსოვარი\s+დროიდან|ოდითგანვე|ადამიანის\s+გაჩენის\s+დღიდან/i.test(text)) {
    const tip = 'მოერიდე გაცვეთილ შესავალ კლიშეს („უხსოვარი დროიდან“ / „ოდითგანვე“). დაიწყე უშუალოდ პრობლემით.';
    notes.push(tip);
    flags.push({ excerpt: 'უხსოვარი დროიდან / ოდითგანვე', category: 'სტილი', message: tip });
  }

  // Repetitive adjacent word / stuffing detector
  const words = tokenizeWords(text);
  let repeats = 0;
  for (let i = 1; i < words.length; i++) {
    if (words[i].length > 3 && words[i] === words[i - 1]) repeats++;
  }
  if (repeats > 0) {
    penalty += 0.3;
    notes.push(`აღმოჩნდა გვერდიგვერდ განმეორებული სიტყვები (${repeats} შემთხვევა).`);
  }

  // Lexical diversity check (anti-verbosity / copy-paste stuffing!)
  const uniqueRatio = words.length > 0 ? new Set(words).size / words.length : 0;
  if (words.length >= 60 && uniqueRatio < 0.42) {
    penalty += 0.8;
    const tip = 'ტექსტში სიტყვები ძალიან ხშირად მეორდება (დაბალი ლექსიკური მრავალფეროვნება). მოცულობის გაზრდა შინაარსობრივი სიმდიდრის გარეშე ქულას არ ზრდის.';
    notes.push(tip);
    flags.push({ excerpt: 'გამეორებული ლექსიკა', category: 'სტილი და სიმდიდრე', message: tip });
  }

  if (notes.length === 0) {
    notes.push('აშკარა ორთოგრაფიულ-სტილისტური ხარვეზები ავტომატურ შემოწმებაში არ გამოიკვეთა — დამატებით გადაამოწმე ზმნური ფორმები და რთული წინადადებების პუნქტუაცია.');
  }

  return { notes, flags, penalty };
}

function evaluateEssaySubmission(task: SeedEssayTask, option: SeedEssayOption, rawText: string) {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const words = tokenizeWords(text);
  const wordCount = words.length;
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  const paragraphCount = paragraphs.length;
  const sentences = text
    .split(/[.!?…]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);

  const uniqueRatio = wordCount > 0 ? new Set(words).size / wordCount : 0;
  const lang = detectLanguageIssues(text);

  // Content signals (NEVER award points simply because wordCount is high!)
  const themeHits = countKeywordHits(lower, option.themes);
  const analysisHits = countKeywordHits(lower, option.analysisKeywords);
  const charHits = countKeywordHits(lower, option.characterKeywords);
  const hasQuote = /[„“”"]/.test(text) && text.length > 60;
  const hasTitleRef =
    lower.includes(option.title.toLowerCase().slice(0, Math.min(8, option.title.length))) ||
    lower.includes(option.author.toLowerCase().split(/\s+/)[0] || '___');

  const thesisMarkers = countKeywordHits(lower, [
    'ჩემი აზრით',
    'ვფიქრობ',
    'მიმაჩნია',
    'სწორედ ამიტომ',
    'მთავარი პრობლემა',
    'საკითხი ეხება',
    'დასაბუთებ',
    'წარმოადგენს',
    'პრობლემა',
    'თეზის',
  ]);
  const actualityMarkers = countKeywordHits(lower, [
    'თანამედროვ',
    'დღევანდელ',
    'დღესაც',
    'ჩვენს დროში',
    'საზოგადოებ',
    'სოციალურ ქსელ',
    'ინტერნეტ',
    'ციფრულ',
    'ტექნოლოგ',
    'თაობ',
    'სკოლ',
    'მაგალითად',
    'რეალობაში',
    'XXI საუკუნ',
  ]);
  const argumentationMarkers = countKeywordHits(lower, [
    'რადგან',
    'ამიტომ',
    'მაშასადამე',
    'შესაბამისად',
    'მართალია',
    'თუმცა',
    'მიუხედავად',
    'მეორე მხრივ',
    'ერთი მხრივ',
    'საპირისპიროდ',
    'კონტრარგუმენტ',
    'აჩვენებს',
    'ადასტურებს',
  ]);
  const conclusionMarkers = countKeywordHits(lower, [
    'დასკვნ',
    'შევაჯამოთ',
    'საბოლოოდ',
    'ამგვარად',
    'ყოველივე ზემოთქმული',
    'შესაბამისად',
  ]);

  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const issueFlags: EssayIssueFlag[] = [...lang.flags];
  const recommendations: string[] = [];
  const criteria: EssayCriterionResult[] = [];

  // Guard against empty / fluff / repeated spam
  const substanceMultiplier =
    wordCount < 25 ? 0.15 : uniqueRatio < 0.36 ? 0.45 : uniqueRatio < 0.46 ? 0.72 : 1;

  if (task.taskKind === 'full') {
    // Full 32-pt Prepex Learning Rubric: 4 + 4 + 10 + 8 + 3 + 3 = 32
    // 1) Task understanding (4)
    let taskScore = 0;
    if (wordCount >= 40) taskScore += 1;
    if (themeHits.length >= 1) taskScore += 1;
    if (themeHits.length >= 2 || hasTitleRef) taskScore += 1;
    if (thesisMarkers.length >= 1 && themeHits.length >= 2 && hasTitleRef) taskScore += 1;
    taskScore = Math.min(4, Math.round(taskScore * substanceMultiplier));
    criteria.push({
      key: 'task',
      label: ESSAY_LEARNING_RUBRIC[0].label,
      score: taskScore,
      maxScore: 4,
      feedback:
        taskScore >= 3
          ? 'თემაში დავალების საკვანძო საკითხი და არჩეული ნაწარმოები მკაფიოდ არის დაკავშირებული.'
          : 'პირობასთან კავშირი სუსტია: შესავალშივე ზუსტად დაასახელე პრობლემა, ნაწარმოები და შენი მთავარი პოზიცია.',
    });

    // 2) Structure (4)
    let structScore = 0;
    if (paragraphCount >= 2) structScore += 1;
    if (paragraphCount >= 4) structScore += 1;
    const lastPara = paragraphs[paragraphs.length - 1]?.toLowerCase() || '';
    const hasConclusion = conclusionMarkers.some((m) => lastPara.includes(m)) || (paragraphCount >= 4 && lastPara.length >= 60);
    if (hasConclusion && paragraphCount >= 3) structScore += 1;
    if (paragraphCount >= 4 && thesisMarkers.length >= 1 && argumentationMarkers.length >= 2) structScore += 1;
    structScore = Math.min(4, Math.round(structScore * substanceMultiplier));
    criteria.push({
      key: 'structure',
      label: ESSAY_LEARNING_RUBRIC[1].label,
      score: structScore,
      maxScore: 4,
      feedback:
        structScore >= 3
          ? 'ნაშრომი ლოგიკურად არის დაყოფილი აბზაცებად და იკვეთება შესავალი, მთავარი ნაწილი და დასკვნა.'
          : 'დაიცავი ოთხნაწილიანი სტრუქტურა: I. შესავალი, II. მხატვრული ტექსტის ანალიზი, III. აქტუალობა, IV. დასკვნა.',
    });
    if (paragraphCount < 3) {
      weaknesses.push('ტექსტი არ არის მკაფიოდ დაყოფილი აბზაცებად (მოცემულია მხოლოდ ' + paragraphCount + ' აბზაცი).');
      issueFlags.push({
        excerpt: `აბზაცების რაოდენობა: ${paragraphCount}`,
        category: 'სტრუქტურა',
        message: 'გამოყავი ცალკე აბზაცები შესავლისთვის, ტექსტის ანალიზისთვის, აქტუალობისა და დასკვნისთვის.',
      });
      recommendations.push('გადაწერე ნაშრომი მინიმუმ 4 გამართულ აბზაცად — თითოეულს ჰქონდეს ერთი მთავარი აზრი.');
    } else if (!hasConclusion) {
      weaknesses.push('ბოლო აბზაცში მკაფიო შეჯამება (დასკვნა) სუსტად ჩანს.');
      recommendations.push('დასკვნაში 2–3 წინადადებით შეაჯამე მთავარი არგუმენტები და გაიმეორე საბოლოო პოზიცია ახალი ფორმულირებით.');
    } else {
      strengths.push('სტრუქტურა თანმიმდევრულია და აბზაცები ლოგიკურად უკავშირდება ერთმანეთს.');
    }

    // 3) Literary Text Analysis (10) — strictly checks character/analysis keywords, NOT raw length!
    let analysisScore = 0;
    if (hasTitleRef) analysisScore += 1.5;
    if (charHits.length >= 1) analysisScore += 1.5;
    if (charHits.length >= 2) analysisScore += 1.5;
    if (analysisHits.length >= 3) analysisScore += 1.5;
    if (analysisHits.length >= 5) analysisScore += 1.5;
    if (hasQuote) analysisScore += 1.5;
    // Check analytical depth vs simple plot retelling
    const analyticalVerbs = countKeywordHits(lower, [
      'აჩვენებს',
      'ხაზს უსვამს',
      'ავტორის აზრით',
      'სიმბოლ',
      'ეპიზოდ',
      'მოტივ',
      'კონფლიქტ',
      'უპირისპირდება',
      'განასახიერებს',
      'ამით მწერალი',
    ]);
    if (analyticalVerbs.length >= 2) analysisScore += 1;
    analysisScore = Math.min(10, Math.round(analysisScore * substanceMultiplier));
    criteria.push({
      key: 'analysis',
      label: ESSAY_LEARNING_RUBRIC[2].label,
      score: analysisScore,
      maxScore: 10,
      feedback:
        analysisScore >= 7
          ? `მხატვრული ტექსტის ანალიზი ძლიერია (გამოყენებულია პერსონაჟები/დეტალები: ${charHits.slice(0, 3).join(', ') || option.title}).`
          : 'მხატვრული ტექსტის ანალიზი ზედაპირულია ან შინაარსის გადათხრობას ჰგავს: დაამატე კონკრეტული ეპიზოდი, პერსონაჟის მოტივი და ავტორის დამოკიდებულება.',
    });
    if (analysisScore >= 7) {
      strengths.push('ტექსტის ანალიზი ეყრდნობა კონკრეტულ პერსონაჟებსა და ნაწარმოების მხატვრულ იდეას.');
    } else {
      weaknesses.push('აკლია ნაწარმოების სიღრმისეული ანალიზი (კონკრეტული ეპიზოდები, მოტივები, ავტორის სათქმელი).');
      recommendations.push(`გამოიყენე „${option.title}“-დან კონკრეტული ეპიზოდი ან მოკლე ციტატა და ახსენი, რატომ მოიქცა პერსონაჟი ასე.`);
    }

    // 4) Actuality (8)
    let actualityScore = 0;
    if (actualityMarkers.length >= 1) actualityScore += 2;
    if (actualityMarkers.length >= 2) actualityScore += 2;
    if (actualityMarkers.length >= 4) actualityScore += 2;
    if (actualityMarkers.length >= 2 && argumentationMarkers.length >= 2) actualityScore += 1;
    if (/მაგალითად|ერთ-ერთი მაგალითი|როგორც ვხედავთ/.test(lower) && actualityMarkers.length >= 2) actualityScore += 1;
    actualityScore = Math.min(8, Math.round(actualityScore * substanceMultiplier));
    criteria.push({
      key: 'actuality',
      label: ESSAY_LEARNING_RUBRIC[3].label,
      score: actualityScore,
      maxScore: 8,
      feedback:
        actualityScore >= 6
          ? 'საკითხი კარგად არის დაკავშირებული თანამედროვე რეალობასთან და კონკრეტულ მაგალითებთან.'
          : 'აქტუალობის ნაწილი სუსტია ან ზოგადია: მოიყვანე თანამედროვე ცხოვრების კონკრეტული მაგალითი და ახსენი, რატომ რჩება პრობლემა მნიშვნელოვანი დღესაც.',
    });
    if (actualityScore >= 6) {
      strengths.push('პრობლემა დამაჯერებლად უკავშირდება თანამედროვე საზოგადოებას.');
    } else {
      weaknesses.push('აქტუალობის აბზაცს აკლია კონკრეტული თანამედროვე მაგალითები.');
      recommendations.push('აქტუალობის განხილვისას თავი აარიდე ზოგად ფრაზას „ეს დღესაც აქტუალურია“ — მოიყვანე კონკრეტული სიტუაცია სკოლიდან, სოციალური სივრციდან ან საზოგადოებიდან.');
    }

    // 5) Argumentation & Independent Thinking (3)
    let argScore = 0;
    if (argumentationMarkers.length >= 2) argScore += 1;
    if (argumentationMarkers.length >= 4) argScore += 1;
    if (/(მართალია|ერთი მხრივ|ზოგი ფიქრობს|თუმცა|მეორე მხრივ|მიუხედავად)/.test(lower) && thesisMarkers.length >= 1) argScore += 1;
    argScore = Math.min(3, Math.round(argScore * substanceMultiplier));
    criteria.push({
      key: 'argumentation',
      label: ESSAY_LEARNING_RUBRIC[4].label,
      score: argScore,
      maxScore: 3,
      feedback:
        argScore >= 2
          ? 'მსჯელობაში ჩანს მიზეზშედეგობრივი კავშირები და დამოუკიდებელი პოზიცია.'
          : 'გააძლიერე არგუმენტაცია: გამოიყენე მაკავშირებელი სიტყვები („რადგან“, „ამიტომ“, „თუმცა“) და განიხილე განსხვავებული აზრიც (კონტრარგუმენტი).',
    });

    // 6) Language (3)
    let langScore = 3 - lang.penalty;
    if (wordCount < 60) langScore = Math.min(langScore, 1);
    if (sentences.length < 4) langScore = Math.min(langScore, 1);
    langScore = Math.max(0, Math.min(3, Math.round(langScore)));
    criteria.push({
      key: 'language',
      label: ESSAY_LEARNING_RUBRIC[5].label,
      score: langScore,
      maxScore: 3,
      feedback:
        langScore >= 2
          ? 'ენობრივი სტილი გამართულია, თუმცა ყურადღება მიაქციე ქვემოთ ჩამოთვლილ ნორმებს.'
          : 'შენიშნულია რამდენიმე ენობრივი/პუნქტუაციური ხარვეზი ან სიტყვათა გამეორება.',
    });
  } else if (task.taskKind === 'intro') {
    // Drill: 4 pts
    let s1 = 0;
    if (sentences.length >= 2) s1 += 1;
    if (themeHits.length >= 1) s1 += 1;
    let s2 = 0;
    if (thesisMarkers.length >= 1) s2 += 1;
    if (hasTitleRef || analysisHits.length >= 1) s2 += 1;
    criteria.push(
      {
        key: 'context',
        label: 'საკითხის წარმოდგენა და კონტექსტი',
        score: Math.min(2, Math.round(s1 * substanceMultiplier)),
        maxScore: 2,
        feedback: s1 >= 2 ? 'პრობლემის კონტექსტი კარგად არის გაშლილი.' : '2–3 წინადადებით მკაფიოდ შემოიყვანე საკითხი და დაასახელე კონფლიქტი.',
      },
      {
        key: 'thesis',
        label: 'თეზისი და ნაწარმოებთან კავშირი',
        score: Math.min(2, Math.round(s2 * substanceMultiplier)),
        maxScore: 2,
        feedback: s2 >= 2 ? 'თეზისი და ნაწარმოებზე მითითება ზუსტად ჩანს.' : 'დაამატე მკაფიო თეზისი („ჩემი აზრით...“) და მიუთითე ნაწარმოები.',
      }
    );
  } else if (task.taskKind === 'analysis') {
    // Drill: 10 pts
    let sChar = Math.min(4, Math.round(((charHits.length >= 1 ? 2 : 0) + (charHits.length >= 2 ? 1 : 0) + (hasTitleRef ? 1 : 0)) * substanceMultiplier));
    let sDepth = Math.min(4, Math.round(((analysisHits.length >= 2 ? 2 : 0) + (hasQuote ? 1 : 0) + (argumentationMarkers.length >= 2 ? 1 : 0)) * substanceMultiplier));
    let sLang = Math.max(0, Math.min(2, Math.round(2 - lang.penalty)));
    criteria.push(
      { key: 'characters', label: 'პერსონაჟი და ეპიზოდის შერჩევა', score: sChar, maxScore: 4, feedback: sChar >= 3 ? 'კონკრეტული დეტალები და პერსონაჟები კარგადაა გამოყენებული.' : 'დაასახელე პერსონაჟები და კონკრეტული ეპიზოდი.' },
      { key: 'interpretation', label: 'მხატვრული ინტერპრეტაცია', score: sDepth, maxScore: 4, feedback: sDepth >= 3 ? 'ინტერპრეტაცია აანალიზებს ავტორის სათქმელს.' : 'გადადი უბრალო შინაარსიდან მოტივისა და ავტორის მიზნის ანალიზზე.' },
      { key: 'language', label: 'ენობრივი გამართულობა', score: sLang, maxScore: 2, feedback: sLang >= 2 ? 'ენა გამართულია.' : 'გადაამოწმე პუნქტუაცია და სტილი.' }
    );
  } else {
    // Drill: actuality (8 pts)
    let sConn = Math.min(3, Math.round(((themeHits.length >= 1 ? 1.5 : 0) + (actualityMarkers.length >= 2 ? 1.5 : 0)) * substanceMultiplier));
    let sEx = Math.min(3, Math.round(((/მაგალითად|სკოლ|სოციალურ|ინტერნეტ|ადამიანები|საზოგადოებ/.test(lower) ? 2 : 0) + (actualityMarkers.length >= 3 ? 1 : 0)) * substanceMultiplier));
    let sArg = Math.min(2, Math.round(((argumentationMarkers.length >= 2 ? 1 : 0) + (sentences.length >= 4 && uniqueRatio >= 0.45 ? 1 : 0)) * substanceMultiplier));
    criteria.push(
      { key: 'connection', label: 'თანამედროვეობასთან კავშირი', score: sConn, maxScore: 3, feedback: sConn >= 2 ? 'კავშირი დღევანდელობასთან მკაფიოა.' : 'უფრო ზუსტად დაუკავშირე საკითხი თანამედროვე პრობლემას.' },
      { key: 'examples', label: 'კონკრეტული მაგალითი', score: sEx, maxScore: 3, feedback: sEx >= 2 ? 'მოყვანილია კონკრეტული რეალური კონტექსტი.' : 'დაამატე ერთი კონკრეტული მაგალითი ზოგადი მსჯელობის ნაცვლად.' },
      { key: 'logic', label: 'არგუმენტაცია და ლოგიკა', score: sArg, maxScore: 2, feedback: sArg >= 2 ? 'მსჯელობა ლოგიკურია.' : 'დააკავშირე მიზეზი და შედეგი („რადგან“, „ამიტომ“, „თუმცა“).' }
    );
  }

  // Anti-verbosity notice when long but low analytical quality
  const totalScore = criteria.reduce((sum, c) => sum + c.score, 0);
  const percentage = task.maxScore > 0 ? Math.round((totalScore / task.maxScore) * 100) : 0;

  if (wordCount >= 180 && percentage < 55) {
    weaknesses.unshift('ტექსტი მოცულობითია, თუმცა სიტყვების რაოდენობა თავისთავად არ უზრუნველყოფს მაღალ ქულას — აკლია სიღრმისეული ანალიზი და კონკრეტული არგუმენტები.');
  }
  if (wordCount < 45 && task.taskKind === 'full') {
    weaknesses.unshift('ნაშრომი ძალიან მოკლეა სრული 32-ქულიანი თემისთვის — ვერ ფარავს ანალიზისა და აქტუალობის მოთხოვნებს.');
  }
  if (strengths.length === 0 && totalScore > 0) {
    strengths.push('დაფიქსირდა სწორი საწყისი მიმართულება და არჩეულ თემასთან შეხება.');
  }
  if (recommendations.length === 0) {
    recommendations.push('გადაამოწმე თითოეული აბზაცის პირველი წინადადება — ჩანს თუ არა მკაფიოდ მთავარი არგუმენტი.');
  }

  const weakTopics = criteria
    .filter((c) => c.maxScore > 0 && c.score / c.maxScore < 0.65)
    .map((c) => c.label);

  return {
    taskTitle: task.title,
    taskKind: task.taskKind,
    selectedOption: option.key,
    selectedTextTitle: option.title,
    score: totalScore,
    maxScore: task.maxScore,
    percentage,
    wordCount,
    paragraphCount,
    criteria,
    strengths,
    weaknesses,
    issueFlags,
    languageNotes: lang.notes,
    recommendations,
    rubricNote: EXAM_2027_META.essayRubricNote,
    essayText: text,
  };
}

// ============================================================================
// 5. PROGRESS & OVERVIEW AGGREGATOR
// ============================================================================

function computeTrackStats(track: CurriculumTrack, userId: string | null): TrackProgressStats {
  const lessonsTotal = (
    db.prepare('SELECT COUNT(*) as c FROM curriculum_lessons WHERE track = ?').get(track) as { c: number }
  ).c;

  let exercisesTotal = 0;
  if (track === 'comprehension') {
    exercisesTotal = (db.prepare('SELECT COUNT(*) as c FROM curriculum_comp_exercises').get() as { c: number }).c;
  } else if (track === 'editing') {
    exercisesTotal = (db.prepare('SELECT COUNT(*) as c FROM curriculum_editing_exercises').get() as { c: number }).c;
  } else {
    exercisesTotal = (db.prepare('SELECT COUNT(*) as c FROM curriculum_essay_tasks').get() as { c: number }).c;
  }

  const maxExamPoints = TRACK_MAX_POINTS[track];

  if (!userId) {
    return {
      track,
      label: TRACK_LABELS[track],
      maxExamPoints,
      lessonsCompleted: 0,
      lessonsTotal,
      exercisesCompleted: 0,
      exercisesTotal,
      attemptsCount: 0,
      averagePercentage: 0,
      projectedExamScore: 0,
      bestScore: 0,
      commonMistakes: [],
      weakTopics: [],
      trend: [],
      recommendations: [],
    };
  }

  const lessonsCompleted = (
    db
      .prepare('SELECT COUNT(*) as c FROM curriculum_lesson_progress WHERE user_id = ? AND track = ? AND completed = 1')
      .get(userId, track) as { c: number }
  ).c;

  const attempts = db
    .prepare(
      `SELECT exercise_id, score, graded_score, max_score, percentage, weak_topics_json, status, created_at
       FROM curriculum_attempts
       WHERE user_id = ? AND track = ? AND (status IS NULL OR status = 'graded')
       ORDER BY created_at ASC`
    )
    .all(userId, track) as Array<{
    exercise_id: string;
    score: number;
    graded_score: number | null;
    max_score: number;
    percentage: number;
    weak_topics_json: string;
    status: string | null;
    created_at: string;
  }>;

  const distinctExercises = new Set(attempts.map((a) => a.exercise_id)).size;
  const attemptsCount = attempts.length;
  const averagePercentage =
    attemptsCount > 0 ? Math.round(attempts.reduce((s, a) => s + a.percentage, 0) / attemptsCount) : 0;

  const projectedExamScore =
    attemptsCount > 0 ? Math.round(((averagePercentage / 100) * maxExamPoints) * 10) / 10 : 0;

  const bestScore = attempts.reduce((max, a) => {
    const val = a.graded_score !== null && a.graded_score !== undefined ? Number(a.graded_score) : Number(a.score);
    const scaled = a.max_score > 0 ? (val / a.max_score) * maxExamPoints : 0;
    return Math.max(max, Math.round(scaled * 10) / 10);
  }, 0);

  const mistakeMap = new Map<string, number>();
  for (const a of attempts) {
    const topics = safeJsonParse<string[]>(a.weak_topics_json, []);
    for (const t of topics) {
      mistakeMap.set(t, (mistakeMap.get(t) || 0) + 1);
    }
  }
  const commonMistakes = Array.from(mistakeMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([topic, count]) => ({ topic, count }));

  const weakTopics = commonMistakes.slice(0, 3).map((m) => m.topic);

  const trend = attempts.slice(-8).map((a) => ({
    date: a.created_at.slice(5, 10),
    percentage: a.percentage,
    score: a.score,
    maxScore: a.max_score,
  }));

  const recommendations = commonMistakes.slice(0, 3).map((m) => ({
    topic: m.topic,
    reason: `ეს საკითხი ${m.count} მცდელობაში აღინიშნა სუსტ მხარედ — გაიმეორე შესაბამისი გაკვეთილი და სცადე ხელახლა.`,
    lessonId: findLessonIdForTopic(track, m.topic),
  }));

  return {
    track,
    label: TRACK_LABELS[track],
    maxExamPoints,
    lessonsCompleted,
    lessonsTotal,
    exercisesCompleted: distinctExercises,
    exercisesTotal,
    attemptsCount,
    averagePercentage,
    projectedExamScore,
    bestScore,
    commonMistakes,
    weakTopics,
    trend,
    recommendations,
  };
}

// ============================================================================
// 6. ROUTER FACTORY
// ============================================================================

const submitCompSchema = z.object({
  answers: z.record(z.string(), z.number().int().min(0).max(3)),
});

const submitEditingSchema = z.object({
  editedText: z.string().min(1, 'გთხოვთ გადაწეროთ ტექსტი.').max(20000),
});

const submitEssaySchema = z.object({
  selectedOption: z.enum(['A', 'B']).default('A'),
  essayText: z.string().min(1, 'გთხოვთ დაწეროთ ტექსტი.').max(30000),
});

const completeLessonSchema = z.object({
  selectedIndex: z.number().int().min(0).max(3).optional(),
});

export function createCurriculumRouter(): express.Router {
  initCurriculumSchema();
  seedCurriculumIfEmpty();

  const router = express.Router();

  // Overview for 2027 60-pt Learning Center
  router.get('/api/curriculum/overview', requireAuth, (req: AuthedRequest, res: Response) => {
    const userId = req.user?.id || null;
    const tracks: Record<CurriculumTrack, TrackProgressStats> = {
      comprehension: computeTrackStats('comprehension', userId),
      essay: computeTrackStats('essay', userId),
      editing: computeTrackStats('editing', userId),
    };
    const totalProjectedScore =
      Math.round(
        (tracks.comprehension.projectedExamScore +
          tracks.essay.projectedExamScore +
          tracks.editing.projectedExamScore) *
          10
      ) / 10;

    let recentAttempts: CurriculumAttemptSummary[] = [];
    if (userId) {
      const rows = db
        .prepare(
          `SELECT id, track, exercise_id, exercise_title, selected_option, score, max_score,
                  percentage, weak_topics_json, created_at
           FROM curriculum_attempts
           WHERE user_id = ?
           ORDER BY created_at DESC
           LIMIT 12`
        )
        .all(userId) as Array<Record<string, unknown>>;
      recentAttempts = rows.map((r) => ({
        id: String(r.id),
        track: r.track as CurriculumTrack,
        exerciseId: String(r.exercise_id),
        exerciseTitle: String(r.exercise_title),
        selectedOption: String(r.selected_option || ''),
        score: Number(r.score),
        maxScore: Number(r.max_score),
        percentage: Number(r.percentage),
        weakTopics: safeJsonParse<string[]>(r.weak_topics_json, []),
        createdAt: String(r.created_at),
      }));
    }

    res.json({
      examMeta: EXAM_2027_META,
      totalProjectedScore,
      totalMaxScore: EXAM_2027_META.totalPoints,
      tracks,
      recentAttempts,
    });
  });

  // Track theory lessons
  router.get('/api/curriculum/:track/lessons', requireAuth, (req: AuthedRequest, res: Response) => {
    const track = String(req.params.track || '');
    if (!isValidTrack(track)) {
      res.status(400).json({ error: 'არასწორი მიმართულება.' });
      return;
    }
    const rows = db
      .prepare('SELECT * FROM curriculum_lessons WHERE track = ? ORDER BY sort_order ASC')
      .all(track) as Array<Record<string, unknown>>;

    const progressMap = new Map<string, { completed: boolean; miniScore: number | null }>();
    if (req.user) {
      const progRows = db
        .prepare('SELECT lesson_id, completed, mini_score FROM curriculum_lesson_progress WHERE user_id = ? AND track = ?')
        .all(req.user.id, track) as Array<{ lesson_id: string; completed: number; mini_score: number | null }>;
      for (const p of progRows) {
        progressMap.set(p.lesson_id, { completed: Boolean(p.completed), miniScore: p.mini_score });
      }
    }

    const lessons = rows.map((r) => {
      const id = String(r.id);
      const prog = progressMap.get(id);
      return {
        id,
        track: r.track as CurriculumTrack,
        category: String(r.category),
        title: String(r.title),
        explanation: String(r.explanation),
        exampleTitle: String(r.example_title),
        exampleText: String(r.example_text),
        exampleWeakText: String(r.example_weak_text),
        exampleAnalysis: String(r.example_analysis),
        miniExercise: safeJsonParse(r.mini_exercise_json, {}),
        sortOrder: Number(r.sort_order),
        completed: prog?.completed || false,
        miniScore: prog?.miniScore ?? null,
      };
    });

    res.json({ track, lessons });
  });

  // Complete a lesson / check mini-exercise
  router.post('/api/curriculum/lessons/:id/complete', requireAuth, (req: AuthedRequest, res: Response) => {
    const parsed = completeLessonSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'არასწორი მოთხოვნის მონაცემები.' });
      return;
    }
    const lessonId = String(req.params.id || '');
    const row = db.prepare('SELECT * FROM curriculum_lessons WHERE id = ?').get(lessonId) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'გაკვეთილი ვერ მოიძებნა.' });
      return;
    }

    const mini = safeJsonParse<{ options?: string[]; correctIndex?: number; explanation?: string }>(
      row.mini_exercise_json,
      {}
    );
    let miniScore: number | null = null;
    let isCorrect: boolean | null = null;
    if (typeof parsed.data.selectedIndex === 'number' && typeof mini.correctIndex === 'number') {
      isCorrect = parsed.data.selectedIndex === mini.correctIndex;
      miniScore = isCorrect ? 100 : 0;
    }

    let savedToProfile = false;
    if (req.user) {
      db.prepare(
        `INSERT INTO curriculum_lesson_progress (user_id, lesson_id, track, completed, mini_score, updated_at)
         VALUES (?, ?, ?, 1, ?, ?)
         ON CONFLICT(user_id, lesson_id) DO UPDATE SET
           completed = 1,
           mini_score = COALESCE(excluded.mini_score, curriculum_lesson_progress.mini_score),
           updated_at = excluded.updated_at`
      ).run(req.user.id, lessonId, String(row.track), miniScore, nowIso());
      recordDailyActivity(req.user.id, 'თეორიული გაკვეთილი');
      savedToProfile = true;
    }

    res.json({
      lessonId,
      completed: true,
      savedToProfile,
      isCorrect,
      correctIndex: mini.correctIndex ?? null,
      explanation: mini.explanation || '',
    });
  });

  // Track attempts history (authenticated)
  router.get('/api/curriculum/:track/attempts', requireAuth, (req: AuthedRequest, res: Response) => {
    const track = String(req.params.track || '');
    if (!isValidTrack(track)) {
      res.status(400).json({ error: 'არასწორი მიმართულება.' });
      return;
    }
    const rows = db
      .prepare(
        `SELECT id, track, exercise_id, exercise_title, selected_option, score, max_score,
                percentage, weak_topics_json, created_at
         FROM curriculum_attempts
         WHERE user_id = ? AND track = ?
         ORDER BY created_at DESC
         LIMIT 50`
      )
      .all(req.user!.id, track) as Array<Record<string, unknown>>;

    res.json({
      attempts: rows.map((r) => ({
        id: String(r.id),
        track: r.track as CurriculumTrack,
        exerciseId: String(r.exercise_id),
        exerciseTitle: String(r.exercise_title),
        selectedOption: String(r.selected_option || ''),
        score: Number(r.score),
        maxScore: Number(r.max_score),
        percentage: Number(r.percentage),
        weakTopics: safeJsonParse<string[]>(r.weak_topics_json, []),
        createdAt: String(r.created_at),
      })),
    });
  });

  // ── COMPREHENSION (12 PTS) ─────────────────────────────────────────────
  router.get('/api/curriculum/comprehension/exercises', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT id, title, genre, author_name, description, questions_json, max_score, sort_order FROM curriculum_comp_exercises ORDER BY sort_order ASC')
      .all() as Array<Record<string, unknown>>;

    const bestMap = new Map<string, { best: number; count: number }>();
    if (req.user) {
      const stats = db
        .prepare(
          `SELECT exercise_id, MAX(score) as best, COUNT(*) as count
           FROM curriculum_attempts
           WHERE user_id = ? AND track = 'comprehension'
           GROUP BY exercise_id`
        )
        .all(req.user.id) as Array<{ exercise_id: string; best: number; count: number }>;
      for (const s of stats) bestMap.set(s.exercise_id, { best: s.best, count: s.count });
    }

    res.json({
      exercises: rows.map((r) => {
        const id = String(r.id);
        const qs = safeJsonParse<SeedCompExercise['questions']>(r.questions_json, []);
        const st = bestMap.get(id);
        return {
          id,
          title: String(r.title),
          genre: String(r.genre),
          authorName: String(r.author_name),
          description: String(r.description),
          questionCount: qs.length,
          maxScore: Number(r.max_score),
          sortOrder: Number(r.sort_order),
          bestScore: st ? st.best : null,
          attemptsCount: st ? st.count : 0,
        };
      }),
    });
  });

  router.get('/api/curriculum/comprehension/exercises/:id', requireAuth, (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const row = db
      .prepare('SELECT * FROM curriculum_comp_exercises WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'სავარჯიშო ვერ მოიძებნა.' });
      return;
    }
    const questions = safeJsonParse<SeedCompExercise['questions']>(row.questions_json, []);
    // IMPORTANT: Never expose correctIndex, explanation, wrongExplanations, or sourceExcerpt before submission
    res.json({
      id: String(row.id),
      title: String(row.title),
      genre: String(row.genre),
      authorName: String(row.author_name),
      description: String(row.description),
      mainText: String(row.main_text),
      questionCount: questions.length,
      maxScore: Number(row.max_score),
      sortOrder: Number(row.sort_order),
      questions: questions.map((q) => ({
        id: q.id,
        skillTag: q.skillTag,
        prompt: q.prompt,
        options: q.options,
      })),
    });
  });

  router.post('/api/curriculum/comprehension/exercises/:id/submit', requireAuth, (req: AuthedRequest, res: Response) => {
    const parsed = submitCompSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'გთხოვთ უპასუხოთ კითხვებს სწორი ფორმატით.' });
      return;
    }
    const id = String(req.params.id || '');
    const row = db
      .prepare('SELECT * FROM curriculum_comp_exercises WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'სავარჯიშო ვერ მოიძებნა.' });
      return;
    }

    const questions = safeJsonParse<SeedCompExercise['questions']>(row.questions_json, []);
    const answers = parsed.data.answers;
    let correctCount = 0;
    const weakCount = new Map<string, number>();

    const results = questions.map((q) => {
      const sel = typeof answers[q.id] === 'number' ? answers[q.id] : null;
      const isCorrect = sel === q.correctIndex;
      if (isCorrect) correctCount++;
      else weakCount.set(q.skillTag, (weakCount.get(q.skillTag) || 0) + 1);

      return {
        questionId: q.id,
        skillTag: q.skillTag,
        prompt: q.prompt,
        options: q.options,
        selectedIndex: sel,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation,
        wrongExplanation:
          !isCorrect && sel !== null && q.wrongExplanations[sel]
            ? q.wrongExplanations[sel]
            : !isCorrect
              ? 'ეს კითხვა გამოტოვებულია.'
              : '',
        sourceExcerpt: q.sourceExcerpt,
      };
    });

    const maxScore = Number(row.max_score) || questions.length;
    const score = Math.min(maxScore, correctCount);
    const wrongCount = questions.length - correctCount;
    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const weakTopics = Array.from(weakCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([t]) => t);

    let attemptId: string | null = null;
    let savedToProfile = false;
    if (req.user) {
      attemptId = newId();
      db.prepare(
        `INSERT INTO curriculum_attempts (
          id, user_id, track, exercise_id, exercise_title, selected_option, score, max_score,
          percentage, weak_topics_json, payload_json, result_json, created_at
        ) VALUES (?, ?, 'comprehension', ?, ?, '', ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        attemptId,
        req.user.id,
        id,
        String(row.title),
        score,
        maxScore,
        percentage,
        JSON.stringify(weakTopics),
        JSON.stringify({ answers }),
        JSON.stringify({ score, maxScore, correctCount, wrongCount }),
        nowIso()
      );
      recordDailyActivity(req.user.id, 'წაკითხულის გააზრება');
      savedToProfile = true;
    }

    res.json({
      attemptId,
      savedToProfile,
      exerciseTitle: String(row.title),
      score,
      maxScore,
      percentage,
      correctCount,
      wrongCount,
      results,
      weakTopics,
    });
  });

  // ── EDITING (16 PTS: 8 + 2 + 6) ────────────────────────────────────────
  router.get('/api/curriculum/editing/exercises', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT id, title, category_focus, difficulty, errors_json, max_score, sort_order FROM curriculum_editing_exercises ORDER BY sort_order ASC')
      .all() as Array<Record<string, unknown>>;

    const bestMap = new Map<string, { best: number; count: number }>();
    if (req.user) {
      const stats = db
        .prepare(
          `SELECT exercise_id, MAX(score) as best, COUNT(*) as count
           FROM curriculum_attempts
           WHERE user_id = ? AND track = 'editing'
           GROUP BY exercise_id`
        )
        .all(req.user.id) as Array<{ exercise_id: string; best: number; count: number }>;
      for (const s of stats) bestMap.set(s.exercise_id, { best: s.best, count: s.count });
    }

    res.json({
      exercises: rows.map((r) => {
        const id = String(r.id);
        const errs = safeJsonParse<SeedEditingError[]>(r.errors_json, []);
        const st = bestMap.get(id);
        return {
          id,
          title: String(r.title),
          categoryFocus: String(r.category_focus),
          difficulty: String(r.difficulty),
          errorCount: errs.length,
          maxScore: Number(r.max_score),
          sortOrder: Number(r.sort_order),
          bestScore: st ? st.best : null,
          attemptsCount: st ? st.count : 0,
        };
      }),
    });
  });

  router.get('/api/curriculum/editing/exercises/:id', requireAuth, (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const row = db
      .prepare('SELECT * FROM curriculum_editing_exercises WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'სარედაქციო ტექსტი ვერ მოიძებნა.' });
      return;
    }
    const errs = safeJsonParse<SeedEditingError[]>(row.errors_json, []);
    // IMPORTANT: Never expose correctedText or errors before submission
    res.json({
      id: String(row.id),
      title: String(row.title),
      categoryFocus: String(row.category_focus),
      difficulty: String(row.difficulty),
      instruction: String(row.instruction),
      originalText: String(row.original_text),
      errorCount: errs.length,
      maxScore: Number(row.max_score),
      sortOrder: Number(row.sort_order),
    });
  });

  router.post('/api/curriculum/editing/exercises/:id/submit', requireAuth, (req: AuthedRequest, res: Response) => {
    const parsed = submitEditingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'გთხოვთ შეიყვანოთ შესწორებული ტექსტი.' });
      return;
    }
    const id = String(req.params.id || '');
    const row = db
      .prepare('SELECT * FROM curriculum_editing_exercises WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'სარედაქციო ტექსტი ვერ მოიძებნა.' });
      return;
    }

    const seedErrors = safeJsonParse<SeedEditingError[]>(row.errors_json, []);
    const unifiedErrors: EditableErrorDef[] = seedErrors.map((e) => {
      const alternatives: string[] = [];
      if (e.id === 'ee1-10') alternatives.push('ძირითადი საგანძური');
      if (e.id === 'ee2-3') alternatives.push('ამბობს, რომ', 'აღნიშნავს რომ', 'ამბობს რომ');
      if (e.id === 'ee2-9') alternatives.push('თავიდან ანგრევს');
      if (e.id === 'ee2-10') alternatives.push('შეიძლება დააზიანოს', 'შეიძლება შელახოს');
      return {
        id: e.id,
        incorrectFragment: e.incorrectFragment,
        correctFragment: e.correctFragment,
        errorType: e.subtype,
        category: e.category,
        points: e.points,
        alternatives,
        explanation: e.explanation,
      };
    });

    const subtypeById = new Map(seedErrors.map((e) => [e.id, e.subtype]));
    const unified = gradeEditingFullText({
      originalText: String(row.original_text),
      correctedText: String(row.corrected_text),
      studentText: parsed.data.editedText,
      errors: unifiedErrors,
      maxScore: Number(row.max_score) || UNIFIED_EXAM_FORMAT.editingMaxScore,
    });

    const mapItem = (it: (typeof unified.fixedErrors)[number]) => ({
      id: it.id,
      category: it.category,
      subtype: subtypeById.get(it.id) || it.errorType,
      incorrectFragment: it.incorrectFragment,
      correctFragment: it.correctFragment,
      points: it.points,
      explanation: it.explanation,
      status: it.status,
    });

    const result = {
      score: unified.score,
      maxScore: unified.maxScore,
      percentage: unified.percentage,
      rawEarned: unified.rawEarned,
      totalPenalty: unified.totalPenalty,
      totalErrors: unified.totalErrors,
      fixedCount: unified.fixedCount,
      wrongCount: unified.wrongCount,
      missedCount: unified.missedCount,
      integrityOk: unified.integrityOk,
      integrityNote: unified.integrityNote,
      categoryScores: unified.categoryScores,
      fixedErrors: unified.fixedErrors.map(mapItem),
      missedErrors: unified.missedErrors.map(mapItem),
      wrongFixes: unified.wrongFixes.map(mapItem),
      unnecessaryEdits: unified.unnecessaryEdits.map((u) => u.reason),
      unnecessaryEditItems: unified.unnecessaryEdits,
      studentText: unified.studentText,
      correctedText: unified.correctedText,
      weakTopics: unified.weakTopics,
      schemeNote:
        'სწორი შესწორება: +1 ქულა · არასწორი ან ზედმეტი ცვლილება: −1 ქულა (ერთი შეცდომა ფასდება ერთხელ) · გამორჩენილი შეცდომა: 0 ქულა (დამატებითი მინუსის გარეშე).',
    };

    let attemptId: string | null = null;
    let savedToProfile = false;
    if (req.user) {
      attemptId = newId();
      db.prepare(
        `INSERT INTO curriculum_attempts (
          id, user_id, track, exercise_id, exercise_title, selected_option, score, max_score,
          percentage, weak_topics_json, payload_json, result_json, status, graded_score, source_type, created_at
        ) VALUES (?, ?, 'editing', ?, ?, '', ?, ?, ?, ?, ?, ?, 'graded', ?, 'focused_practice', ?)`
      ).run(
        attemptId,
        req.user.id,
        id,
        String(row.title),
        result.score,
        result.maxScore,
        result.percentage,
        JSON.stringify(result.weakTopics),
        JSON.stringify({ editedText: parsed.data.editedText }),
        JSON.stringify({
          score: result.score,
          maxScore: result.maxScore,
          rawEarned: result.rawEarned,
          totalPenalty: result.totalPenalty,
          categoryScores: result.categoryScores,
        }),
        result.score,
        nowIso()
      );
      recordDailyActivity(req.user.id, `ტექსტის რედაქტირება (${result.score}/${result.maxScore})`);
      savedToProfile = true;
    }

    res.json({
      attemptId,
      savedToProfile,
      exerciseTitle: String(row.title),
      ...result,
    });
  });

  // ── ESSAY (32 PTS FULL + SKILL DRILLS) ─────────────────────────────────
  router.get('/api/curriculum/essay/tasks', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT id, task_kind, title, description, max_score, option_b_json, sort_order FROM curriculum_essay_tasks ORDER BY sort_order ASC')
      .all() as Array<Record<string, unknown>>;

    const bestMap = new Map<string, { best: number; count: number }>();
    if (req.user) {
      const stats = db
        .prepare(
          `SELECT exercise_id, MAX(score) as best, COUNT(*) as count
           FROM curriculum_attempts
           WHERE user_id = ? AND track = 'essay'
           GROUP BY exercise_id`
        )
        .all(req.user.id) as Array<{ exercise_id: string; best: number; count: number }>;
      for (const s of stats) bestMap.set(s.exercise_id, { best: s.best, count: s.count });
    }

    res.json({
      tasks: rows.map((r) => {
        const id = String(r.id);
        const st = bestMap.get(id);
        return {
          id,
          taskKind: r.task_kind as 'full' | 'intro' | 'analysis' | 'actuality',
          title: String(r.title),
          description: String(r.description),
          maxScore: Number(r.max_score),
          hasChoice: Boolean(r.option_b_json),
          sortOrder: Number(r.sort_order),
          bestScore: st ? st.best : null,
          attemptsCount: st ? st.count : 0,
        };
      }),
    });
  });

  router.get('/api/curriculum/essay/tasks/:id', requireAuth, (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const row = db
      .prepare('SELECT * FROM curriculum_essay_tasks WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'წერითი დავალება ვერ მოიძებნა.' });
      return;
    }

    const optA = safeJsonParse<SeedEssayOption | null>(row.option_a_json, null);
    const optB = row.option_b_json ? safeJsonParse<SeedEssayOption | null>(row.option_b_json, null) : null;
    if (!optA) {
      res.status(500).json({ error: 'დავალების მონაცემები არასრულია.' });
      return;
    }

    // Strip internal evaluation keywords before returning to client
    const sanitizeOpt = (o: SeedEssayOption) => ({
      key: o.key,
      title: o.title,
      author: o.author,
      genre: o.genre,
      excerpt: o.excerpt,
      prompt: o.prompt,
      themes: o.themes,
    });

    res.json({
      id: String(row.id),
      taskKind: row.task_kind as 'full' | 'intro' | 'analysis' | 'actuality',
      title: String(row.title),
      description: String(row.description),
      maxScore: Number(row.max_score),
      hasChoice: Boolean(optB),
      sortOrder: Number(row.sort_order),
      optionA: sanitizeOpt(optA),
      optionB: optB ? sanitizeOpt(optB) : null,
      structureGuide: safeJsonParse<Array<{ part: string; title: string; tip: string }>>(
        row.structure_guide_json,
        []
      ),
    });
  });

  router.post('/api/curriculum/essay/tasks/:id/submit', requireAuth, (req: AuthedRequest, res: Response) => {
    const parsed = submitEssaySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'გთხოვთ შეიყვანოთ ნაშრომის ტექსტი.' });
      return;
    }
    const id = String(req.params.id || '');
    const row = db
      .prepare('SELECT * FROM curriculum_essay_tasks WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'წერითი დავალება ვერ მოიძებნა.' });
      return;
    }

    const optA = safeJsonParse<SeedEssayOption | null>(row.option_a_json, null);
    const optB = row.option_b_json ? safeJsonParse<SeedEssayOption | null>(row.option_b_json, null) : null;
    if (!optA) {
      res.status(500).json({ error: 'დავალების მონაცემები არასრულია.' });
      return;
    }

    const chosenOption = parsed.data.selectedOption === 'B' && optB ? optB : optA;

    const task: SeedEssayTask = {
      id: String(row.id),
      taskKind: row.task_kind as 'full' | 'intro' | 'analysis' | 'actuality',
      title: String(row.title),
      description: String(row.description),
      maxScore: Number(row.max_score),
      sortOrder: Number(row.sort_order),
      structureGuide: safeJsonParse(row.structure_guide_json, []),
      optionA: optA,
      optionB: optB,
    };

    // IMPORTANT: Never invent an automatic numeric score for essays!
    // Submit essay to the admin review queue with status='submitted' and score=null.
    const essayText = parsed.data.essayText.trim();
    const words = tokenizeWords(essayText);
    const wordCount = words.length;
    const paragraphs = essayText
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    const maxScore = Number(row.max_score) || UNIFIED_EXAM_FORMAT.essayMaxScore;

    let attemptId: string | null = null;
    let savedToProfile = false;
    if (req.user) {
      attemptId = newId();
      db.prepare(
        `INSERT INTO curriculum_attempts (
          id, user_id, track, exercise_id, exercise_title, selected_option, score, max_score,
          percentage, weak_topics_json, payload_json, result_json, status, graded_score, source_type, created_at
        ) VALUES (?, ?, 'essay', ?, ?, ?, 0, ?, 0, '[]', ?, ?, 'submitted', NULL, 'focused_practice', ?)`
      ).run(
        attemptId,
        req.user.id,
        id,
        String(row.title),
        chosenOption.key,
        maxScore,
        JSON.stringify({
          selectedOption: chosenOption.key,
          selectedTextTitle: chosenOption.title,
          wordCount,
          paragraphCount: paragraphs.length,
          essayText,
        }),
        JSON.stringify({
          status: 'submitted',
          awaitingAdminReview: true,
        }),
        nowIso()
      );
      recordDailyActivity(req.user.id, `თემის ჩაბარება: ${String(row.title)}`);
      savedToProfile = true;
    }

    res.json({
      attemptId,
      savedToProfile,
      status: 'submitted',
      awaitingAdminReview: true,
      taskTitle: String(row.title),
      taskKind: String(row.task_kind),
      selectedOption: chosenOption.key,
      selectedTextTitle: chosenOption.title,
      score: null,
      maxScore,
      percentage: null,
      wordCount,
      paragraphCount: paragraphs.length,
      essayText,
      criteria: [],
      message:
        req.user
          ? 'თემა ჩაბარებულია და გადაგზავნილია ადმინისტრატორთან შესაფასებლად — ავტომატური გამოგონილი ქულა არ იწერება.'
          : 'თემა მზადაა. ადმინისტრატორთან შესაფასებლად გადასაგზავნად და პროფილში შესანახად გაიარე ავტორიზაცია — ავტომატური გამოგონილი ქულა არ იწერება.',
      rubricNote:
        'თემას აფასებს ადმინისტრატორი შეფასების კრიტერიუმებით (მაქს. 32 ქულა სრული თემისთვის). შეფასებამდე ქულა რჩება მოლოდინში.',
    });
  });

  // ── ADMIN: REVIEW & GRADE FOCUSED ESSAY SUBMISSIONS ──────────────────────
  router.get('/api/admin/essay-submissions', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT a.*, u.email, p.first_name, p.last_name
         FROM curriculum_attempts a
         JOIN users u ON u.id = a.user_id
         LEFT JOIN user_profiles p ON p.user_id = a.user_id
         WHERE a.track = 'essay'
         ORDER BY CASE WHEN a.status = 'submitted' THEN 0 ELSE 1 END, a.created_at DESC
         LIMIT 200`
      )
      .all() as Array<Record<string, unknown>>;

    res.json({
      submissions: rows.map((r) => {
        const payload = safeJsonParse<Record<string, unknown>>(r.payload_json, {});
        const criteriaScores = safeJsonParse<Record<string, number> | null>(r.criteria_scores_json, null);
        const isGraded = r.status === 'graded' && r.graded_score !== null && r.graded_score !== undefined;
        return {
          id: String(r.id),
          userId: String(r.user_id),
          userName:
            `${String(r.first_name ?? '')} ${String(r.last_name ?? '')}`.trim() || String(r.email ?? ''),
          userEmail: String(r.email ?? ''),
          exerciseId: String(r.exercise_id),
          exerciseTitle: String(r.exercise_title),
          selectedOption: String(r.selected_option || ''),
          selectedTextTitle: String(payload.selectedTextTitle || ''),
          essayText: String(payload.essayText || ''),
          wordCount: Number(payload.wordCount || 0),
          paragraphCount: Number(payload.paragraphCount || 0),
          status: String(r.status || 'submitted'),
          score: isGraded ? Number(r.graded_score) : null,
          maxScore: Number(r.max_score || UNIFIED_EXAM_FORMAT.essayMaxScore),
          criteriaScores,
          adminComment: String(r.admin_comment || ''),
          createdAt: String(r.created_at),
          gradedAt: r.graded_at ? String(r.graded_at) : null,
        };
      }),
    });
  });

  router.put('/api/admin/essay-submissions/:id/grade', requireAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const row = db
      .prepare("SELECT id, max_score FROM curriculum_attempts WHERE id = ? AND track = 'essay'")
      .get(id) as { id: string; max_score: number } | undefined;

    if (!row) {
      res.status(404).json({ error: 'თემის ნაშრომი ვერ მოიძებნა.' });
      return;
    }

    const maxScore = Number(row.max_score || UNIFIED_EXAM_FORMAT.essayMaxScore);
    const rawScore = Number(req.body?.score);
    if (!Number.isFinite(rawScore)) {
      res.status(400).json({ error: 'მიუთითეთ სწორი ქულა.' });
      return;
    }
    const clampedScore = Math.max(0, Math.min(maxScore, Math.round(rawScore * 10) / 10));
    const percentage = maxScore > 0 ? Math.round((clampedScore / maxScore) * 100) : 0;
    const comment = String(req.body?.adminComment ?? '').trim().slice(0, 4000);
    const criteriaJson =
      req.body?.criteriaScores && typeof req.body.criteriaScores === 'object'
        ? JSON.stringify(req.body.criteriaScores)
        : '';
    const ts = nowIso();

    db.prepare(
      `UPDATE curriculum_attempts
       SET status = 'graded', score = ?, graded_score = ?, percentage = ?,
           criteria_scores_json = ?, admin_comment = ?, graded_by_id = ?, graded_at = ?
       WHERE id = ?`
    ).run(clampedScore, clampedScore, percentage, criteriaJson, comment, req.user!.id, ts, id);

    res.json({
      ok: true,
      id,
      status: 'graded',
      score: clampedScore,
      maxScore,
      percentage,
      adminComment: comment,
      gradedAt: ts,
    });
  });

  // ── UNIFIED PROFILE RESULTS (3 CLEAN SEPARATED BUCKETS) ──────────────────
  router.get('/api/profile/unified-results', requireAuth, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;

    // 1. Full exam simulations
    const simRows = db
      .prepare(
        `SELECT a.*, s.title as simulation_title, s.essay_max_score
         FROM sim_attempts a
         JOIN exam_simulations s ON s.id = a.simulation_id
         WHERE a.user_id = ? AND a.status != 'in_progress'
         ORDER BY COALESCE(a.submitted_at, a.updated_at) DESC
         LIMIT 50`
      )
      .all(userId) as Array<Record<string, unknown>>;

    const fullSimulations = simRows.map((r) => {
      const s1Max = Number(r.stage1_max_score ?? UNIFIED_EXAM_FORMAT.editingMaxScore);
      const s2Max = Number(r.stage2_max_score ?? UNIFIED_EXAM_FORMAT.comprehensionMaxScore);
      const eMax = Number(r.essay_max_score ?? UNIFIED_EXAM_FORMAT.essayMaxScore);
      const s1Score = r.stage1_score === null || r.stage1_score === undefined ? null : Number(r.stage1_score);
      const s2Score = Number(r.stage2_score ?? 0);
      const eScore = r.essay_score === null || r.essay_score === undefined ? null : Number(r.essay_score);
      const isFinal = r.status === 'graded' && eScore !== null;
      return {
        id: String(r.id),
        simulationId: String(r.simulation_id),
        title: String(r.simulation_title),
        status: String(r.status),
        stage1Score: s1Score,
        stage1MaxScore: s1Max,
        stage2Score: s2Score,
        stage2MaxScore: s2Max,
        essayScore: eScore,
        essayMaxScore: eMax,
        totalScore: Math.round(((s1Score ?? 0) + s2Score + (isFinal ? eScore! : 0)) * 10) / 10,
        totalMaxScore: s1Max + s2Max + eMax,
        isFinalTotal: isFinal,
        totalTimeSec: Number(r.total_time_sec ?? 0),
        submittedAt: String(r.submitted_at || r.updated_at || ''),
      };
    });

    // 2 & 3. Focused practice vs Study materials
    const currRows = db
      .prepare(
        `SELECT id, track, exercise_id, exercise_title, selected_option, score, graded_score,
                max_score, percentage, weak_topics_json, status, admin_comment, source_type, created_at, graded_at
         FROM curriculum_attempts
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT 100`
      )
      .all(userId) as Array<Record<string, unknown>>;

    const mapCurr = (r: Record<string, unknown>) => {
      const status = String(r.status || 'graded');
      const isPending = status === 'submitted';
      const scoreVal = isPending
        ? null
        : r.graded_score !== null && r.graded_score !== undefined
          ? Number(r.graded_score)
          : Number(r.score);
      return {
        id: String(r.id),
        track: String(r.track) as CurriculumTrack,
        exerciseId: String(r.exercise_id),
        title: String(r.exercise_title),
        selectedOption: String(r.selected_option || ''),
        status,
        score: scoreVal,
        maxScore: Number(r.max_score),
        percentage: isPending ? null : Number(r.percentage),
        adminComment: String(r.admin_comment || ''),
        weakTopics: safeJsonParse<string[]>(r.weak_topics_json, []),
        createdAt: String(r.created_at),
        gradedAt: r.graded_at ? String(r.graded_at) : null,
      };
    };

    const focusedPractice = currRows
      .filter((r) => String(r.source_type || 'focused_practice') !== 'study_material')
      .map(mapCurr);
    const studyMaterials = currRows
      .filter((r) => String(r.source_type || '') === 'study_material')
      .map(mapCurr);

    const calcTrackSummary = (track: CurriculumTrack) => {
      const items = [...focusedPractice, ...studyMaterials].filter(
        (x) => x.track === track && x.score !== null && x.maxScore > 0
      );
      if (items.length === 0) {
        return { count: 0, avgPercentage: 0, bestScore: 0, maxPoints: TRACK_MAX_POINTS[track] };
      }
      const avgPct = Math.round(
        items.reduce((s, x) => s + ((x.score! / x.maxScore) * 100), 0) / items.length
      );
      const best = items.reduce((m, x) => Math.max(m, x.score!), 0);
      return {
        count: items.length,
        avgPercentage: avgPct,
        bestScore: Math.round(best * 10) / 10,
        maxPoints: TRACK_MAX_POINTS[track],
      };
    };

    res.json({
      format: UNIFIED_EXAM_FORMAT,
      fullSimulations,
      focusedPractice,
      studyMaterials,
      trackSummaries: {
        editing: calcTrackSummary('editing'),
        comprehension: calcTrackSummary('comprehension'),
        essay: calcTrackSummary('essay'),
      },
    });
  });

  return router;
}
