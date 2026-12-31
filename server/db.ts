import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { restoreFromNeonBeforeDbOpen } from './neonPersistence.ts';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
export const AUDIO_DIR = path.resolve(UPLOADS_DIR, 'audio');
export const COVERS_DIR = path.resolve(UPLOADS_DIR, 'covers');
export const DB_PATH = path.resolve(DATA_DIR, 'prepex.db');

fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(COVERS_DIR, { recursive: true });

// Complete Neon restore strictly before opening SQLite so the live db handle is never overwritten
await restoreFromNeonBeforeDbOpen();

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export const COMPONENT_DEFS = [
  { key: 'short_summary', title: 'მოკლე შინაარსი — განმარტებებით' },
  { key: 'long_summary', title: 'ვრცელი შინაარსი — განმარტებებით' },
  { key: 'audio_text', title: 'აუდიოტექსტი' },
  { key: 'dictionary', title: 'ცალკე ლექსიკონი' },
  { key: 'characters', title: 'პერსონაჟების დახასიათება' },
  { key: 'main_idea', title: 'მთავარი სათქმელი' },
  { key: 'key_episodes', title: 'მნიშვნელოვანი ეპიზოდები' },
  { key: 'literary_devices', title: 'მხატვრული ხერხები' },
  { key: 'thematic_analysis', title: 'თემატური ანალიზი' },
] as const;

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function todayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      target_year INTEGER NOT NULL DEFAULT 2027,
      bio TEXT NOT NULL DEFAULT '',
      last_work_id TEXT,
      last_chapter_id TEXT,
      last_component_key TEXT,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS works (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      cover_url TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chapters (
      id TEXT PRIMARY KEY,
      work_id TEXT NOT NULL,
      title TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(work_id) REFERENCES works(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS chapter_materials (
      id TEXT PRIMARY KEY,
      chapter_id TEXT NOT NULL,
      component_key TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(chapter_id, component_key),
      FOREIGN KEY(chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audio_files (
      id TEXT PRIMARY KEY,
      chapter_id TEXT NOT NULL UNIQUE,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      duration_sec REAL NOT NULL DEFAULT 0,
      uploaded_at TEXT NOT NULL,
      FOREIGN KEY(chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audio_positions (
      user_id TEXT NOT NULL,
      audio_id TEXT NOT NULL,
      position_sec REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY(user_id, audio_id),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(audio_id) REFERENCES audio_files(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exams (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      instructions TEXT NOT NULL DEFAULT '',
      time_limit_minutes INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL,
      type TEXT NOT NULL,
      prompt TEXT NOT NULL,
      passage TEXT NOT NULL DEFAULT '',
      explanation TEXT NOT NULL DEFAULT '',
      points REAL NOT NULL DEFAULT 1,
      rubric_keywords TEXT NOT NULL DEFAULT '',
      sample_answer TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY(exam_id) REFERENCES exams(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS answer_options (
      id TEXT PRIMARY KEY,
      question_id TEXT NOT NULL,
      label TEXT NOT NULL,
      is_correct INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exam_attempts (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      score REAL NOT NULL,
      max_score REAL NOT NULL,
      correct_count INTEGER NOT NULL,
      incorrect_count INTEGER NOT NULL,
      pending_count INTEGER NOT NULL DEFAULT 0,
      percentage REAL NOT NULL,
      time_spent_sec INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT NOT NULL,
      FOREIGN KEY(exam_id) REFERENCES exams(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_answers (
      id TEXT PRIMARY KEY,
      attempt_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      selected_option_ids TEXT NOT NULL DEFAULT '[]',
      open_text TEXT NOT NULL DEFAULT '',
      is_correct INTEGER,
      earned_points REAL NOT NULL DEFAULT 0,
      feedback TEXT NOT NULL DEFAULT '',
      FOREIGN KEY(attempt_id) REFERENCES exam_attempts(id) ON DELETE CASCADE,
      FOREIGN KEY(question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_progress (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      chapter_id TEXT NOT NULL,
      component_key TEXT NOT NULL,
      completed_at TEXT NOT NULL,
      UNIQUE(user_id, chapter_id, component_key),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS daily_activity (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      activity_date TEXT NOT NULL,
      action_count INTEGER NOT NULL DEFAULT 1,
      actions_summary TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, activity_date),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS pipo_categories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      source_type TEXT NOT NULL CHECK(source_type IN ('conversation', 'prepex', 'study')),
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS pipo_knowledge (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL,
      title TEXT NOT NULL,
      question_patterns TEXT NOT NULL DEFAULT '',
      answer TEXT NOT NULL,
      keywords TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(category_id) REFERENCES pipo_categories(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS pipo_conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      session_key TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT 'ახალი საუბარი',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pipo_messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      intent TEXT,
      actions_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY(conversation_id) REFERENCES pipo_conversations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS practice_modules (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT 'book',
      target_route TEXT NOT NULL DEFAULT 'practice',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS practice_questions (
      id TEXT PRIMARY KEY,
      module_id TEXT NOT NULL,
      prompt TEXT NOT NULL,
      passage TEXT NOT NULL DEFAULT '',
      explanation TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      FOREIGN KEY(module_id) REFERENCES practice_modules(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS practice_options (
      id TEXT PRIMARY KEY,
      question_id TEXT NOT NULL,
      label TEXT NOT NULL,
      is_correct INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(question_id) REFERENCES practice_questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'read')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_items (
      id TEXT PRIMARY KEY,
      item_type TEXT NOT NULL CHECK(item_type IN ('editing', 'terminology', 'comprehension')),
      title TEXT NOT NULL,
      short_description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '',
      cover_url TEXT,
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'published', 'hidden')),
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS editing_details (
      item_id TEXT PRIMARY KEY,
      instruction TEXT NOT NULL DEFAULT '',
      original_text TEXT NOT NULL DEFAULT '',
      corrected_text TEXT NOT NULL DEFAULT '',
      extra_notes TEXT NOT NULL DEFAULT '',
      FOREIGN KEY(item_id) REFERENCES study_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS editing_errors (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL,
      incorrect_fragment TEXT NOT NULL DEFAULT '',
      correct_fragment TEXT NOT NULL DEFAULT '',
      error_type TEXT NOT NULL DEFAULT '',
      explanation TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(item_id) REFERENCES study_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS term_details (
      item_id TEXT PRIMARY KEY,
      short_definition TEXT NOT NULL DEFAULT '',
      full_definition TEXT NOT NULL DEFAULT '',
      FOREIGN KEY(item_id) REFERENCES study_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS term_examples (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL,
      example_text TEXT NOT NULL DEFAULT '',
      explanation TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(item_id) REFERENCES study_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS term_relations (
      item_id TEXT NOT NULL,
      related_item_id TEXT NOT NULL,
      PRIMARY KEY(item_id, related_item_id),
      FOREIGN KEY(item_id) REFERENCES study_items(id) ON DELETE CASCADE,
      FOREIGN KEY(related_item_id) REFERENCES study_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comprehension_details (
      item_id TEXT PRIMARY KEY,
      text_title TEXT NOT NULL DEFAULT '',
      author_name TEXT NOT NULL DEFAULT '',
      main_text TEXT NOT NULL DEFAULT '',
      FOREIGN KEY(item_id) REFERENCES study_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comprehension_questions (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL,
      prompt TEXT NOT NULL DEFAULT '',
      skill_tag TEXT NOT NULL DEFAULT '',
      explanation TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(item_id) REFERENCES study_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comprehension_options (
      id TEXT PRIMARY KEY,
      question_id TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      is_correct INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(question_id) REFERENCES comprehension_questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exam_simulations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      instructions TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'published', 'hidden')),
      total_time_minutes INTEGER NOT NULL DEFAULT 150,
      editing_time_minutes INTEGER NOT NULL DEFAULT 30,
      comprehension_time_minutes INTEGER NOT NULL DEFAULT 45,
      essay_time_minutes INTEGER NOT NULL DEFAULT 75,
      editing_instruction TEXT NOT NULL DEFAULT '',
      editing_original_text TEXT NOT NULL DEFAULT '',
      editing_corrected_text TEXT NOT NULL DEFAULT '',
      editing_extra_notes TEXT NOT NULL DEFAULT '',
      comp_text_title TEXT NOT NULL DEFAULT '',
      comp_author_name TEXT NOT NULL DEFAULT '',
      comp_main_text TEXT NOT NULL DEFAULT '',
      comp_cover_url TEXT,
      essay_title TEXT NOT NULL DEFAULT '',
      essay_prompt TEXT NOT NULL DEFAULT '',
      essay_instructions TEXT NOT NULL DEFAULT '',
      essay_criteria TEXT NOT NULL DEFAULT '',
      essay_max_score REAL NOT NULL DEFAULT 32,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sim_editing_errors (
      id TEXT PRIMARY KEY,
      simulation_id TEXT NOT NULL,
      incorrect_fragment TEXT NOT NULL DEFAULT '',
      correct_fragment TEXT NOT NULL DEFAULT '',
      error_type TEXT NOT NULL DEFAULT '',
      explanation TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(simulation_id) REFERENCES exam_simulations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sim_comp_questions (
      id TEXT PRIMARY KEY,
      simulation_id TEXT NOT NULL,
      prompt TEXT NOT NULL DEFAULT '',
      skill_tag TEXT NOT NULL DEFAULT '',
      explanation TEXT NOT NULL DEFAULT '',
      points REAL NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(simulation_id) REFERENCES exam_simulations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sim_comp_options (
      id TEXT PRIMARY KEY,
      question_id TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      is_correct INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(question_id) REFERENCES sim_comp_questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sim_attempts (
      id TEXT PRIMARY KEY,
      simulation_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'in_progress' CHECK(status IN ('in_progress', 'submitted', 'graded')),
      current_stage INTEGER NOT NULL DEFAULT 1,
      stage1_text TEXT NOT NULL DEFAULT '',
      stage1_completed_at TEXT,
      stage1_time_sec INTEGER NOT NULL DEFAULT 0,
      stage2_answers_json TEXT NOT NULL DEFAULT '{}',
      stage2_completed_at TEXT,
      stage2_time_sec INTEGER NOT NULL DEFAULT 0,
      stage2_score REAL NOT NULL DEFAULT 0,
      stage2_max_score REAL NOT NULL DEFAULT 0,
      stage3_essay_text TEXT NOT NULL DEFAULT '',
      stage3_saved_at TEXT,
      stage3_time_sec INTEGER NOT NULL DEFAULT 0,
      essay_score REAL,
      essay_admin_comment TEXT NOT NULL DEFAULT '',
      graded_by_id TEXT,
      graded_at TEXT,
      total_time_sec INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(simulation_id) REFERENCES exam_simulations(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_chapters_work ON chapters(work_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_materials_chapter ON chapter_materials(chapter_id);
    CREATE INDEX IF NOT EXISTS idx_questions_exam ON questions(exam_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_options_question ON answer_options(question_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_attempts_user ON exam_attempts(user_id, completed_at DESC);
    CREATE INDEX IF NOT EXISTS idx_activity_user ON daily_activity(user_id, activity_date DESC);
    CREATE INDEX IF NOT EXISTS idx_pipo_messages_conv ON pipo_messages(conversation_id, created_at ASC);
    CREATE INDEX IF NOT EXISTS idx_practice_q_module ON practice_questions(module_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_practice_opt_q ON practice_options(question_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_study_items_type_status ON study_items(item_type, status, sort_order);
    CREATE INDEX IF NOT EXISTS idx_editing_errors_item ON editing_errors(item_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_term_examples_item ON term_examples(item_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_comp_q_item ON comprehension_questions(item_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_comp_opt_q ON comprehension_options(question_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_sim_status ON exam_simulations(status, sort_order);
    CREATE INDEX IF NOT EXISTS idx_sim_errors_sim ON sim_editing_errors(simulation_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_sim_comp_q_sim ON sim_comp_questions(simulation_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_sim_comp_opt_q ON sim_comp_options(question_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_sim_attempts_user ON sim_attempts(user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sim_attempts_status ON sim_attempts(status, submitted_at DESC);
  `);
}

export function getSetting(key: string, fallback = ''): string {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : fallback;
}

export function setSetting(key: string, value: string): void {
  const ts = nowIso();
  db.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, value, ts);
}

export function ensureChapterMaterials(chapterId: string): void {
  const ts = nowIso();
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO chapter_materials (id, chapter_id, component_key, title, content, updated_at)
     VALUES (?, ?, ?, ?, '', ?)`
  );
  for (const def of COMPONENT_DEFS) {
    stmt.run(newId(), chapterId, def.key, def.title, ts);
  }
}

export function recordDailyActivity(userId: string, actionLabel: string): void {
  const dateStr = todayDateStr();
  const ts = nowIso();
  const existing = db
    .prepare('SELECT id, action_count, actions_summary FROM daily_activity WHERE user_id = ? AND activity_date = ?')
    .get(userId, dateStr) as
    | { id: string; action_count: number; actions_summary: string }
    | undefined;

  if (!existing) {
    db.prepare(
      `INSERT INTO daily_activity (id, user_id, activity_date, action_count, actions_summary, updated_at)
       VALUES (?, ?, ?, 1, ?, ?)`
    ).run(newId(), userId, dateStr, JSON.stringify([actionLabel]), ts);
    return;
  }

  let summary: string[] = [];
  try {
    const parsed = JSON.parse(existing.actions_summary);
    if (Array.isArray(parsed)) summary = parsed.filter((x) => typeof x === 'string');
  } catch {
    summary = [];
  }
  if (!summary.includes(actionLabel) && summary.length < 10) {
    summary.push(actionLabel);
  }

  db.prepare(
    `UPDATE daily_activity SET action_count = action_count + 1, actions_summary = ?, updated_at = ?
     WHERE id = ?`
  ).run(JSON.stringify(summary), ts, existing.id);
}

export function computeStreaks(dates: string[]): { currentStreak: number; bestStreak: number } {
  if (dates.length === 0) return { currentStreak: 0, bestStreak: 0 };
  const uniqueSorted = Array.from(new Set(dates)).sort();

  let bestStreak = 1;
  let running = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    const prev = new Date(`${uniqueSorted[i - 1]}T00:00:00Z`).getTime();
    const curr = new Date(`${uniqueSorted[i]}T00:00:00Z`).getTime();
    const diffDays = Math.round((curr - prev) / 86400000);
    if (diffDays === 1) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else if (diffDays > 1) {
      running = 1;
    }
  }

  const today = new Date(`${todayDateStr()}T00:00:00Z`).getTime();
  const dateSet = new Set(uniqueSorted);
  let cursor = today;
  const todayStr = todayDateStr();
  if (!dateSet.has(todayStr)) {
    cursor -= 86400000;
  }

  let currentStreak = 0;
  while (true) {
    const d = new Date(cursor);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate()
    ).padStart(2, '0')}`;
    if (dateSet.has(key)) {
      currentStreak += 1;
      cursor -= 86400000;
    } else {
      break;
    }
  }

  return { currentStreak, bestStreak };
}

function seedIfEmpty(): void {
  const ts = nowIso();

  // Default platform settings
  if (!getSetting('exam_date')) {
    setSetting('exam_date', '2027-07-05');
  }
  if (!getSetting('exam_title')) {
    setSetting('exam_title', 'ეროვნული გამოცდები — ქართული ენა და ლიტერატურა');
  }
  if (!getSetting('pipo_style')) {
    setSetting('pipo_style', 'მეგობრული, მხარდამჭერი, გასაგები და აკადემიურად ზუსტი ქართული');
  }
  if (!getSetting('pipo_instructions')) {
    setSetting(
      'pipo_instructions',
      'შენ ხარ PIPO — PREPEX-ის AI ვირტუალური ასისტენტი ქართული ენისა და ლიტერატურის მიმართულებით. უპასუხე ბუნებრივ, მეგობრულ და გამართულ ქართულ ენაზე. კონკრეტულ ნაწარმოებებზე საუბრისას უპირატესობა მიანიჭე PREPEX-ის ბაზაში არსებულ მასალებს და არ მოიგონო ციტატები ან ფაქტები, რომლებიც წყაროში არ გიწერია. თუ რაიმე ინფორმაცია არ გაქვს, თქვი გულწრფელად.'
    );
  }

  // Seed PIPO 3 interconnected categories & starter knowledge entries
  const catCount = db.prepare('SELECT COUNT(*) as c FROM pipo_categories').get() as { c: number };
  if (catCount.c === 0) {
    const catConv = newId();
    const catPrepex = newId();
    const catStudy = newId();

    db.prepare(
      'INSERT INTO pipo_categories (id, slug, name, source_type, sort_order) VALUES (?, ?, ?, ?, ?)'
    ).run(catConv, 'conversation', 'საუბრის ცოდნის ბაზა', 'conversation', 1);
    db.prepare(
      'INSERT INTO pipo_categories (id, slug, name, source_type, sort_order) VALUES (?, ?, ?, ?, ?)'
    ).run(catPrepex, 'prepex', 'PREPEX-ის ცოდნის ბაზა', 'prepex', 2);
    db.prepare(
      'INSERT INTO pipo_categories (id, slug, name, source_type, sort_order) VALUES (?, ?, ?, ?, ?)'
    ).run(catStudy, 'study', 'სასწავლო ცოდნის ბაზა', 'study', 3);

    const kStmt = db.prepare(
      `INSERT INTO pipo_knowledge (id, category_id, title, question_patterns, answer, keywords, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
    );

    const entries = [
      {
        cat: catConv,
        title: 'მისალმება',
        patterns: 'სალამი, გამარჯობა, გაგიმარჯოს, ჰაი, დილა მშვიდობისა, საღამო მშვიდობისა, gamarjoba, salami, hai, rogor xar, ras shvebi, პიპოო',
        answer: 'გამარჯობა! კეთილი იყოს შენი მობრძანება PREPEX-ზე. რით შემიძლია დღეს დაგეხმარო?',
        keywords: 'მისალმება გამარჯობა სალამი gamarjoba salami hai pipo',
      },
      {
        cat: catConv,
        title: 'მადლობა',
        patterns: 'მადლობა, დიდი მადლობა, გაიხარე, საუკეთესო ხარ, madloba, gaixare',
        answer: 'არაფრის, ყოველთვის მიხარია დახმარება! წარმატებები მზადებაში.',
        keywords: 'მადლობა madloba გაიხარე gaixare',
      },
      {
        cat: catConv,
        title: 'დამშვიდობება',
        patterns: 'ნახვამდის, დროებით, აბა კარგად, მოგვიანებით, naxvamdis, droebit',
        answer: 'ნახვამდის და წარმატებული მეცადინეობა! როცა დაგჭირდები, ისევ აქ ვარ.',
        keywords: 'ნახვამდის დროებით naxvamdis droebit',
      },
      {
        cat: catPrepex,
        title: 'რა არის PREPEX',
        patterns: 'რა არის prepex, ვისთვის არის, როგორ მუშაობს პლატფორმა, ra aris prepex',
        answer: 'PREPEX არის ქართული ენისა და ლიტერატურის თანამედროვე საგანმანათლებლო პლატფორმა აბიტურიენტებისთვის. აქ გაერთიანებულია სასწავლო მასალები, 9-კომპონენტიანი თავები, MP3 აუდიოტექსტები, გამოცდის სიმულაცია, სტრეკის კალენდარი, პირადი პროფილი და PIPO AI ასისტენტი.',
        keywords: 'prepex პლატფორმა აბიტურიენტები ra aris prepex',
      },
      {
        cat: catPrepex,
        title: 'სასწავლო მასალებისა და თავების პოვნა',
        patterns: 'სად არის სასწავლო მასალები, შინაარსები სად ვნახო, ნაწარმოებები სად არის, sad aris masalebi',
        answer: 'გადადი მთავარ მენიუში განყოფილებაში „სასწავლო მასალები“. იქ აირჩევ ნაწარმოებს, გახსნი სასურველ თავს და დაგხვდება 9 დამოუკიდებელი სასწავლო კომპონენტი: მოკლე შინაარსი, ვრცელი შინაარსი, აუდიოტექსტი, ლექსიკონი, პერსონაჟები, მთავარი სათქმელი, მნიშვნელოვანი ეპიზოდები, მხატვრული ხერხები და თემატური ანალიზი.',
        keywords: 'მასალები შინაარსი ნაწარმოები თავი masalebi shinaarsi ლიტერატურა',
      },
      {
        cat: catPrepex,
        title: 'აუდიომასალების მოსმენა',
        patterns: 'როგორ მოვუსმინო აუდიოს, აუდიო არ მუშაობს, სად არის mp3',
        answer: 'გახსენი ნაწარმოების თავი და გადადი ჩანართზე „აუდიოტექსტი“. იქ დაგხვდება ჩაშენებული აუდიოპლეერი Play/Pause, გადახვევის, ხმის რეგულირების და შეჩერებული ადგილიდან გაგრძელების ფუნქციით. თუ ხმა არ ისმის, შეამოწმე მოწყობილობის ხმა და განაახლე გვერდი.',
        keywords: 'აუდიო mp3 პლეერი მოსმენა audio',
      },
      {
        cat: catPrepex,
        title: 'გამოცდის სიმულაცია და განმარტებები',
        patterns: 'როგორ დავიწყო გამოცდა, სად ვნახო სწორი პასუხები, გამოცდის სიმულაცია',
        answer: 'გადადი განყოფილებაში „გამოცდის სიმულაცია“, აირჩიე სასურველი ტესტი და დაიწყე შესრულება. დასრულების შემდეგ ნახავ ქულას, პროცენტულ მაჩვენებელს, თითოეული კითხვის სწორ პასუხს და დეტალურ განმარტებას. გაითვალისწინე, რომ PREPEX-ის შეფასება სიმულაციურია და არ წარმოადგენს ოფიციალურ ეროვნული გამოცდის ქულას.',
        keywords: 'გამოცდა ტესტი სიმულაცია ქულა განმარტება exam',
      },
      {
        cat: catPrepex,
        title: 'სტრეკი, კალენდარი და პროფილი',
        patterns: 'როგორ მუშაობს სტრეკი, სად არის კალენდარი, პროფილი, გამოსვლა',
        answer: 'სტრეკი ითვლის ზედიზედ დღეებს, როცა რეალურ სასწავლო აქტივობას ასრულებ (კითხულობ თავის კომპონენტს, უსმენ აუდიოს ან ასრულებ გამოცდის სიმულაციას). ერთი და იმავე დღეს მრავალჯერ შესვლა სტრეკს არ ზრდის. პროფილსა და კალენდარს ნახავ განყოფილებაში „ჩემი პროფილი“ — იქვე შეძლებ მონაცემების რედაქტირებას და ანგარიშიდან გამოსვლას.',
        keywords: 'სტრეკი კალენდარი პროფილი გამოსვლა streak profile',
      },
      {
        cat: catPrepex,
        title: 'ტექნიკური დახმარება და პაროლის აღდგენა',
        patterns: 'ვერ შევდივარ, პაროლი დამავიწყდა, გვერდი არ იტვირთება, გამოცდა გაიჭედა, ღილაკი არ მუშაობს',
        answer: 'პაროლის აღსადგენად შესვლის ფანჯარაში დააჭირე „პაროლი დაგავიწყდა?“. თუ გვერდი ან აუდიო არ იტვირთება, სცადე გვერდის განახლება, ინტერნეტკავშირის შემოწმება ან ბრაუზერის ქეშის გასუფთავება. პრობლემის გაგრძელების შემთხვევაში დაუკავშირდი PREPEX-ის ადმინისტრაციას.',
        keywords: 'დახმარება პაროლი შეცდომა ტექნიკური პრობლემა',
      },
      {
        cat: catStudy,
        title: 'მხატვრული ხერხები (ტროპები)',
        patterns: 'ეპითეტი, მეტაფორა, შედარება, ჰიპერბოლა, ირონია, ალეგორია, სიმბოლო',
        answer: 'ძირითადი მხატვრული ხერხებია:\n• ეპითეტი — მხატვრული, ემოციურად დატვირთული განსაზღვრება.\n• შედარება — ორი საგნის ან მოვლენის დაპირისპირება/შედარება კავშირით („ვით“, „როგორც“, „-ვით“).\n• მეტაფორა — ფარული შედარება, თვისების გადატანა მსგავსების საფუძველზე.\n• ჰიპერბოლა — მხატვრული გაზვიადება.\n• ირონია — ფარული დაცინვა, როცა სიტყვა საპირისპირო აზრით იხმარება.\n• ალეგორია — აბსტრაქტული იდეის კონკრეტული სახით გადმოცემა.\n• სიმბოლო — მრავალმნიშვნელოვანი მხატვრული ნიშანი.',
        keywords: 'ეპითეტი მეტაფორა შედარება ჰიპერბოლა ირონია ალეგორია სიმბოლო მხატვრული ხერხები',
      },
      {
        cat: catStudy,
        title: 'თხზულებისა და პუბლიცისტური წერილის რჩევები',
        patterns: 'როგორ დავწერო თხზულება, პუბლიცისტური წერილი, ტექსტის გააზრება',
        answer: 'თხზულებისა და პუბლიცისტური წერილის წერისას დაიცავი მკაფიო სტრუქტურა: შესავალი (თემის აქტუალურობა და თეზისი), ძირითადი ნაწილი (2–3 არგუმენტი ტექსტიდან ან ცხოვრებიდან, კონტრარგუმენტის გაბათილება) და დასკვნა (თეზისის შეჯამება). მოერიდე პერიფრაზის გარეშე ტექსტის პირდაპირ გადმოწერას და ყურადღება მიაქციე აბზაცების ლოგიკურ გადასვლებს.',
        keywords: 'თხზულება ესე პუბლიცისტური წერილი გააზრება არგუმენტი',
      },
    ];

    for (const e of entries) {
      kStmt.run(newId(), e.cat, e.title, e.patterns, e.answer, e.keywords, ts, ts);
    }
  }

  // Seed 1 editable starter Work with 2 rich chapters (admin can edit/reorder/delete or add unlimited works & chapters)
  const workCount = db.prepare('SELECT COUNT(*) as c FROM works').get() as { c: number };
  if (workCount.c === 0) {
    const workId = newId();
    db.prepare(
      `INSERT INTO works (id, title, author, description, cover_url, sort_order, is_published, created_at, updated_at)
       VALUES (?, ?, ?, ?, NULL, 1, 1, ?, ?)`
    ).run(
      workId,
      'ალუდა ქეთელაური',
      'ვაჟა-ფშაველა',
      'პოემა, რომელიც განიხილავს პიროვნების თავისუფლებას, ტრადიციასა და ჰუმანიზმს შორის არსებულ ზნეობრივ კონფლიქტს. (სასტარტო მასალა — ადმინისტრატორს შეუძლია მისი სრულად რედაქტირება ან წაშლა.)',
      ts,
      ts
    );

    const ch1 = newId();
    const ch2 = newId();
    db.prepare('INSERT INTO chapters (id, work_id, title, sort_order, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)').run(
      ch1,
      workId,
      'თავი I',
      ts,
      ts
    );
    db.prepare('INSERT INTO chapters (id, work_id, title, sort_order, created_at, updated_at) VALUES (?, ?, ?, 2, ?, ?)').run(
      ch2,
      workId,
      'თავი II',
      ts,
      ts
    );

    ensureChapterMaterials(ch1);
    ensureChapterMaterials(ch2);

    const updateMat = db.prepare(
      'UPDATE chapter_materials SET content = ?, updated_at = ? WHERE chapter_id = ? AND component_key = ?'
    );

    updateMat.run(
      '## თავის ძირითადი მიმოხილვა\nშატილს ამბავი მოაქვს, რომ ქისტებმა ცხენები გაიტაცეს. სოფლის წესით, ვაჟკაცები მტერს უნდა დაედევნონ. მათ შორისაა **ალუდა ქეთელაური** — გამორჩეული მეომარი, რომელიც შატილელებში დიდი პატივისცემით სარგებლობს.\n\n**საკვანძო განმარტება:** ამ თავში იკვეთება თემის ტრადიციული კანონები და ალუდას განსაკუთრებული ადგილი საზოგადოებაში.',
      ts,
      ch1,
      'short_summary'
    );
    updateMat.run(
      '## მოვლენების განვითარება\nპირველ თავში მთხრობელი გვაცნობს მთის ცხოვრების რიტმსა და თემის წესებს. ცხენების გატაცების ამბავი მყისიერად აერთიანებს მთელ სოფელს, რადგან ქისტებთან შუღლი საუკუნოვანი ადათის ნაწილად იქცა.\n\nალუდა ქეთელაური თავიდანვე წარმოდგენილია როგორც მტკიცე, სამართლიანი და სხვებზე გამორჩეული პიროვნება. მისი გადაწყვეტილება დაედევნოს მტერს ბუნებრივი პასუხია თემის მოთხოვნაზე — თუმცა სწორედ ამ გზაზე დაიწყება მისი შინაგანი გარდატეხა.\n\n> შენიშვნა: ადმინისტრატორს შეუძლია ეს ტექსტი ნებისმიერ დროს გააფართოოს ან შეცვალოს მართვის პანელიდან.',
      ts,
      ch1,
      'long_summary'
    );
    updateMat.run(
      'აქ შეგიძლიათ განათავსოთ თავის სრული აუდიოტექსტი, ხოლო ადმინისტრატორის პანელიდან პირდაპირ ატვირთოთ MP3 ჩანაწერი, რომელიც ამ ჩანართის თავში პლეერის სახით გამოჩნდება.',
      ts,
      ch1,
      'audio_text'
    );
    updateMat.run(
      '| სიტყვა | განმარტება |\n| --- | --- |\n| თემი | მთის საზოგადოებრივი ერთობა საერთო წესებითა და ადათით |\n| ადათი | ტრადიციული, თაობიდან თაობაზე გადაცემული ჩვეულება |\n| ჯარი / ლაშქარი | საბრძოლოდ შეკრებილი რაზმი |\n| შუღლი | ხანგრძლივი მტრობა გვარებს ან თემებს შორის |',
      ts,
      ch1,
      'dictionary'
    );
    updateMat.run(
      '### ალუდა ქეთელაური\n- **თემში მდგომარეობა:** გამორჩეული მეომარი და პატივსაცემი პიროვნება.\n- **ხასიათის შტრიხები:** სიმამაცე, სერიოზულობა, შინაგანი სიმტკიცე.\n- **მთავარი ხაზი:** თავიდან ადათის ერთგულია, თუმცა მოვლენები მის ცნობიერებაში ღრმა გადაფასებას იწყებს.',
      ts,
      ch1,
      'characters'
    );
    updateMat.run(
      'თავი ამზადებს ნიადაგს პოემის ცენტრალური პრობლემისთვის: როგორ შეუძლია ერთ პიროვნებას გადალახოს საზოგადოების მკაცრი, მტრობაზე დაფუძნებული წესი და ადამიანური ღირსების ხმას მოუსმინოს.',
      ts,
      ch1,
      'main_idea'
    );
    updateMat.run(
      '1. ცხენების გატაცების ამბის გავრცელება შატილში.\n2. სოფლის მობილიზება და დევნის გადაწყვეტილება.\n3. ალუდა ქეთელაურის გამოსვლა თემის სათავეში.',
      ts,
      ch1,
      'key_episodes'
    );
    updateMat.run(
      '- **მხატვრული კონტრასტი:** მშვიდობიანი მთის ყოფა და მოულოდნელი განგაში.\n- **ეპითეტები:** პერსონაჟთა სულიერი სიმტკიცისა და ბუნების სიმკაცრის ხაზგასმად.\n- **სიმბოლიკა:** გზა და დევნა, როგორც სულიერი გამოცდის დასაწყისი.',
      ts,
      ch1,
      'literary_devices'
    );
    updateMat.run(
      '### ძირითადი თემები\n- **ინდივიდი და თემი:** ადამიანის ვალდებულება საკუთარი საზოგადოების წინაშე.\n- **ღირსება და ტრადიცია:** სად მთავრდება ბრმა მორჩილება და სად იწყება ზნეობრივი არჩევანი.\n\n**გამოცდის აქცენტი:** ყურადღება მიაქციე, როგორ უპირისპირდება პირველი თავის ტრადიციული წესრიგი მომდევნო თავების ჰუმანურ გარდატეხას.',
      ts,
      ch1,
      'thematic_analysis'
    );

    // Chapter II starter content
    updateMat.run(
      '## თავის ძირითადი მიმოხილვა\nალუდა მუცალს — მტერ ქისტ მეომარს — ხვდება და ორთაბრძოლაში ამარცხებს. თუმცა მუცალის ვაჟკაცობა და ღირსეული დაღუპვა ალუდაში ღრმა პატივისცემას ბადებს, რის გამოც იგი მკვდარ მტერს მარჯვენას არ აჭრის.',
      ts,
      ch2,
      'short_summary'
    );
    updateMat.run(
      '## ზნეობრივი გარდატეხა\nამ თავში ხდება პოემის უმთავრესი მოვლენა: ალუდა არღვევს თემის უმკაცრეს ადათს — მოკლული მტრისთვის მარჯვენის მოჭრას. მუცალის უდრეკი სული და სიტყვა ალუდას აიძულებს, მტერში პირველ რიგში ღირსეული ადამიანი დაინახოს.\n\nამის შემდეგ ალუდა შინაგანად აღარ არის იგივე მეომარი, ვინც შატილიდან გამოვიდა.',
      ts,
      ch2,
      'long_summary'
    );
    updateMat.run(
      '| ცნება | მნიშვნელობა |\n| --- | --- |\n| მარჯვენის მოჭრა | მტრის დამარცხების დასტურად გავრცელებული ძველი წესი |\n| ვაჟკაცობა | არა მხოლოდ ფიზიკური ძალა, არამედ ზნეობრივი სიმტკიცეც |',
      ts,
      ch2,
      'dictionary'
    );
    updateMat.run(
      '### მუცალი\nღირსეული მოწინააღმდეგე, რომლის სიმამაცეც ალუდას ცნობიერებაში ზნეობრივ გადატრიალებას იწვევს.\n\n### ალუდა\nგადადის თემის ადათის აღსრულებიდან უნივერსალური ადამიანური თანაგრძნობისა და პატივისცემის საფეხურზე.',
      ts,
      ch2,
      'characters'
    );
    updateMat.run(
      'ჭეშმარიტი ვაჟკაცობა და ადამიანის ღირსება ეთნიკურ და რელიგიურ საზღვრებზე მაღლა დგას.',
      ts,
      ch2,
      'main_idea'
    );
    updateMat.run(
      '1. ალუდასა და მუცალის შეტაკება.\n2. მუცალის ღირსეული ქცევა დაღუპვის წინ.\n3. ალუდას უარი მარჯვენის მოჭრაზე — ტრადიციასთან პირველი ღია განხეთქილება.',
      ts,
      ch2,
      'key_episodes'
    );
    updateMat.run(
      '- **ანტითეზა:** მტერი და ძმა, გარეგანი ადათი და შინაგანი სინდისი.\n- **სიმბოლო:** მარჯვენა — მტრობაზე დაფუძნებული ძველი წესრიგის ნიშანი.',
      ts,
      ch2,
      'literary_devices'
    );
    updateMat.run(
      'მეორე თავი წარმოადგენს ალუდას შინაგანი განთავისუფლების დასაწყისს. სწორედ აქ იბადება კონფლიქტი პიროვნულ სინდისსა და საზოგადოების მოლოდინებს შორის.',
      ts,
      ch2,
      'thematic_analysis'
    );
  }

  // Seed 1 editable starter Exam with multiple question types
  const examCount = db.prepare('SELECT COUNT(*) as c FROM exams').get() as { c: number };
  if (examCount.c === 0) {
    const examId = newId();
    db.prepare(
      `INSERT INTO exams (id, title, description, instructions, time_limit_minutes, is_published, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, 25, 1, 1, ?, ?)`
    ).run(
      examId,
      'სავარჯიშო ტესტი №1 — რედაქტირება, გრამატიკა და გააზრება',
      'ეროვნული გამოცდის ფორმატზე მორგებული სასტარტო სავარჯიშო ტესტი სხვადასხვა ტიპის დავალებებით.',
      'ყურადღებით წაიკითხე თითოეული დავალება და მონიშნე სწორი პასუხი. დასრულების შემდეგ იხილავ შედეგებსა და დეტალურ განმარტებებს. ეს სიმულაცია სასწავლო ხასიათისაა და არ წარმოადგენს ოფიციალური ეროვნული გამოცდის ქულას.',
      ts,
      ts
    );

    const addQ = (q: {
      type: string;
      prompt: string;
      passage?: string;
      explanation: string;
      points: number;
      rubricKeywords?: string;
      sampleAnswer?: string;
      sortOrder: number;
      options?: { label: string; isCorrect: boolean }[];
    }) => {
      const qId = newId();
      db.prepare(
        `INSERT INTO questions (id, exam_id, type, prompt, passage, explanation, points, rubric_keywords, sample_answer, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        qId,
        examId,
        q.type,
        q.prompt,
        q.passage ?? '',
        q.explanation,
        q.points,
        q.rubricKeywords ?? '',
        q.sampleAnswer ?? '',
        q.sortOrder,
        ts
      );
      if (q.options) {
        const oStmt = db.prepare(
          'INSERT INTO answer_options (id, question_id, label, is_correct, sort_order) VALUES (?, ?, ?, ?, ?)'
        );
        q.options.forEach((opt, idx) => {
          oStmt.run(newId(), qId, opt.label, opt.isCorrect ? 1 : 0, idx + 1);
        });
      }
    };

    addQ({
      type: 'single_choice',
      prompt: 'რომელი მხატვრული ხერხია გამოყენებული ფრაზაში: „მთების დუმილი სიმღერას ჰგავდა“?',
      explanation: 'სიტყვა „ჰგავდა“ აშკარად ადარებს ორ მოვლენას — დუმილსა და სიმღერას. თვისების პირდაპირი შედარება ქმნის შედარებას.',
      points: 1,
      sortOrder: 1,
      options: [
        { label: 'ჰიპერბოლა', isCorrect: false },
        { label: 'შედარება', isCorrect: true },
        { label: 'ირონია', isCorrect: false },
        { label: 'ლიტოტესი', isCorrect: false },
      ],
    });

    addQ({
      type: 'editing',
      prompt: 'რომელ წინადადებაშია დაშვებული მართლწერის შეცდომა?',
      explanation: '„თითოეულმა“ სწორი ფორმაა, ხოლო „რათგან“ ნაცვლად თანამედროვე ქართულში „რადგან“ იწერება.',
      points: 1,
      sortOrder: 2,
      options: [
        { label: 'თითოეულმა მოსწავლემ დროულად შეასრულა დავალება.', isCorrect: false },
        { label: 'შეხვედრა გადაიდო, რათგან ყველა ვერ მოვიდა.', isCorrect: true },
        { label: 'საღამოს ქალაქს სასიამოვნო სიგრილე მოეფინა.', isCorrect: false },
        { label: 'ამ წიგნმა ჩემზე განსაკუთრებული შთაბეჭდილება მოახდინა.', isCorrect: false },
      ],
    });

    addQ({
      type: 'grammar',
      prompt: 'რომელ წინადადებაშია ზმნა ვნებითი გვარის ფორმით?',
      explanation: '„დაიწერა“ არის ერთპირიანი დინამიკური ვნებითი გვარის ზმნა — მოქმედება ხდება სუბიექტზე (წერილი დაიწერა).',
      points: 1,
      sortOrder: 3,
      options: [
        { label: 'მოსწავლემ საინტერესო წერილი დაწერა.', isCorrect: false },
        { label: 'საინტერესო წერილი სწრაფად დაიწერა.', isCorrect: true },
        { label: 'მან ბიბლიოთეკაში დიდი ხანი გაატარა.', isCorrect: false },
        { label: 'ბავშვები ეზოში ხალისით თამაშობდნენ.', isCorrect: false },
      ],
    });

    addQ({
      type: 'multiple_choice',
      prompt: 'მონიშნე ყველა სწორი დებულება ტროპის სახეების შესახებ:',
      explanation: 'ეპითეტი ემოციურად დატვირთული განსაზღვრებაა, ხოლო მეტაფორა — ფარული შედარება, სადაც საგნის თვისება მსგავსების საფუძველზე გადადის სხვა საგანზე.',
      points: 2,
      sortOrder: 4,
      options: [
        { label: 'ეპითეტი მხატვრული, ემოციური განსაზღვრებაა.', isCorrect: true },
        { label: 'მეტაფორა ფარული შედარებაა.', isCorrect: true },
        { label: 'ჰიპერბოლა ყოველთვის დაკნინებას ნიშნავს.', isCorrect: false },
        { label: 'ირონია მხოლოდ ლექსებში გამოიყენება.', isCorrect: false },
      ],
    });

    addQ({
      type: 'text_comprehension',
      passage:
        'ჭეშმარიტი კითხვა არა მხოლოდ სიტყვების თვალიერებაა, არამედ ტექსტთან ცოცხალი დიალოგია. როდესაც მკითხველი ავტორის არგუმენტებს კრიტიკულად აფასებს, ადარებს საკუთარ გამოცდილებას და ეძებს ფარულ კავშირებს, კითხვა პასიური ჩვევიდან შემოქმედებით აზროვნებად იქცევა.',
      prompt: 'მითითებული მონაკვეთის მიხედვით, რა აქცევს კითხვას შემოქმედებით აზროვნებად?',
      explanation: 'ტექსტში პირდაპირაა აღნიშნული, რომ არგუმენტების კრიტიკული შეფასება, საკუთარ გამოცდილებასთან შედარება და ფარული კავშირების ძიება კითხვას შემოქმედებით აზროვნებად აქცევს.',
      points: 2,
      sortOrder: 5,
      options: [
        { label: 'ტექსტის სწრაფად და ზედაპირულად გადაკითხვა', isCorrect: false },
        { label: 'მხოლოდ უცნობი სიტყვების ზეპირად დამახსოვრება', isCorrect: false },
        { label: 'არგუმენტების კრიტიკული შეფასება და ფარული კავშირების ძიება', isCorrect: true },
        { label: 'ავტორის აზრების უპირობოდ გაზიარება', isCorrect: false },
      ],
    });

    addQ({
      type: 'open_ended',
      prompt: 'მოკლედ ახსენი, რა განსხვავებაა შედარებასა და მეტაფორას შორის (1–3 წინადადება).',
      explanation: 'შედარებაში ორი საგანი აშკარად უპირისპირდება/შეედრება ერთმანეთს კავშირის ან თანდებულის („ვით“, „როგორც“, „-ვით“) მეშვეობით, ხოლო მეტაფორაში ეს კავშირი გამოტოვებულია და თვისება პირდაპირ გადადის ერთი საგნიდან მეორეზე.',
      points: 2,
      rubricKeywords: 'ფარული,შედარება,როგორც,ვით,გადატანა,თვისება,კავშირი',
      sampleAnswer: 'შედარებაში ორი მოვლენა აშკარად შეედრება ერთმანეთს „როგორც“, „ვით“ ან „-ვით“ ფორმებით, ხოლო მეტაფორა ფარული შედარებაა, სადაც ერთი საგნის თვისება პირდაპირ გადადის მეორეზე.',
      sortOrder: 6,
    });
  }

  // Seed editable Practice modules & starter questions (if empty)
  const practiceCount = (
    db.prepare('SELECT COUNT(*) as c FROM practice_modules').get() as { c: number }
  ).c;
  if (practiceCount === 0) {
    const ts = nowIso();
    const modStmt = db.prepare(
      `INSERT INTO practice_modules (id, slug, title, description, icon, target_route, sort_order, is_published, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    );
    const pqStmt = db.prepare(
      `INSERT INTO practice_questions (id, module_id, prompt, passage, explanation, sort_order, is_published, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
    );
    const poStmt = db.prepare(
      `INSERT INTO practice_options (id, question_id, label, is_correct, sort_order)
       VALUES (?, ?, ?, ?, ?)`
    );

    const addPracticeQ = (
      moduleId: string,
      sortOrder: number,
      prompt: string,
      passage: string,
      explanation: string,
      options: Array<{ label: string; isCorrect: boolean }>
    ) => {
      const qid = newId();
      pqStmt.run(qid, moduleId, prompt, passage, explanation, sortOrder, ts);
      options.forEach((opt, i) => {
        poStmt.run(newId(), qid, opt.label, opt.isCorrect ? 1 : 0, i + 1);
      });
    };

    const mLibrary = newId();
    const mEditing = newId();
    const mGrammar = newId();
    const mReading = newId();
    const mAudio = newId();
    const mExam = newId();

    modStmt.run(
      mLibrary,
      'study-materials',
      'სასწავლო მასალები',
      'ნაწარმოებები, მოკლე და ვრცელი შინაარსი, პერსონაჟები, ლექსიკონი და თემატური ანალიზი.',
      'book',
      'library',
      1,
      ts,
      ts
    );
    modStmt.run(
      mEditing,
      'editing',
      'რედაქტირება',
      'ივარჯიშე პუნქტუაციურ, ორთოგრაფიულ და სტილისტურ შეცდომებზე მყისიერი განმარტებით.',
      'pencil',
      'practice',
      2,
      ts,
      ts
    );
    modStmt.run(
      mGrammar,
      'grammar',
      'გრამატიკა',
      'მორფოლოგია, სინტაქსი, ზმნის ფორმები და მართლწერის წესები პრაქტიკულ სავარჯიშოებში.',
      'sparkles',
      'practice',
      3,
      ts,
      ts
    );
    modStmt.run(
      mReading,
      'reading-comprehension',
      'ტექსტის გააზრება',
      'დაამუშავე მხატვრული და არამხატვრული მონაკვეთები და შეამოწმე დეტალების გააზრება.',
      'file-text',
      'practice',
      4,
      ts,
      ts
    );
    modStmt.run(
      mAudio,
      'audio-texts',
      'აუდიოტექსტები',
      'მოუსმინე ტექსტებს ჩაშენებული აუდიოფლეიერით და გააგრძელე იქიდან, სადაც გაჩერდი.',
      'headphones',
      'library',
      5,
      ts,
      ts
    );
    modStmt.run(
      mExam,
      'exam-simulation',
      'გამოცდის სიმულაცია',
      'გაიარე დროზე შეზღუდული სრული ტესტი ეროვნული გამოცდების ფორმატით და შეფასებით.',
      'timer',
      'exam',
      6,
      ts,
      ts
    );

    // Editing starter questions
    addPracticeQ(
      mEditing,
      1,
      'რომელ წინადადებაშია პუნქტუაცია სწორად გამოყენებული?',
      '',
      '„რომელიც“ რთულ წინადადებაში დამოკიდებულ წინადადებას იწყებს, ამიტომ მის წინ მძიმე აუცილებელია. მთავარსა და დამოკიდებულ ნაწილებს შორის ყოველთვის ისმება მძიმე.',
      [
        { label: 'წიგნი რომელიც გუშინ წავიკითხე ძალიან საინტერესო აღმოჩნდა.', isCorrect: false },
        { label: 'წიგნი, რომელიც გუშინ წავიკითხე, ძალიან საინტერესო აღმოჩნდა.', isCorrect: true },
        { label: 'წიგნი, რომელიც გუშინ წავიკითხე ძალიან საინტერესო აღმოჩნდა.', isCorrect: false },
        { label: 'წიგნი რომელიც გუშინ წავიკითხე, ძალიან საინტერესო აღმოჩნდა.', isCorrect: false },
      ]
    );
    addPracticeQ(
      mEditing,
      2,
      'რომელი ვარიანტი ასწორებს სტილისტურ ხარვეზს (ტავტოლოგიას)?',
      'მოცემული წინადადება: „მოსწავლეებმა ჩამოაყალიბეს თავიანთი საკუთარი აზრი ამ საკითხთან დაკავშირებით.“',
      '„თავიანთი“ და „საკუთარი“ ერთსა და იმავე აზრს იმეორებს (პლეონაზმი). ასევე „ამ საკითხთან დაკავშირებით“ სჯობს მოკლედ ითქვას: „ამ საკითხზე“.',
      [
        { label: 'მოსწავლეებმა ჩამოაყალიბეს საკუთარი აზრი ამ საკითხზე.', isCorrect: true },
        { label: 'მოსწავლეებმა ჩამოაყალიბეს თავიანთი საკუთარი აზრი ამ საკითხის შესახებ.', isCorrect: false },
        { label: 'მოსწავლეებმა ჩამოაყალიბეს თავიანთი პირადი საკუთარი აზრი.', isCorrect: false },
        { label: 'მოსწავლეებმა გამოთქვეს თავიანთი საკუთარი შეხედულება საკითხთან დაკავშირებით.', isCorrect: false },
      ]
    );

    // Grammar starter questions
    addPracticeQ(
      mGrammar,
      1,
      'რომელ ვარიანტშია ზმნის მართებული ფორმა?',
      '',
      'სწორი ფორმაა „გვესაუბრება“ (ან „დამიკავშირდა“, „მივაღწიეთ“). ფორმებში „უნდა გააკეთოს“ და „შესძლო“ ხშირად უშვებენ შეცდომას: თანამედროვე ქართულში სწორია „შეძლო“.',
      [
        { label: 'ბავშმა ყველა დავალება შეასრულა.', isCorrect: false },
        { label: 'მან ყველა დავალება დროულად შეძლო.', isCorrect: true },
        { label: 'მან ყველა დავალება დროულად შესძლო.', isCorrect: false },
        { label: 'მოსწავლეები პროექტს დიდი ინტერესით ქმნიან.', isCorrect: false },
      ]
    );
    addPracticeQ(
      mGrammar,
      2,
      'რომელ წყვილშია ნათესაობითი ბრუნვის სწორი ფორმა?',
      '',
      'თანხმოვანფუძიან სახელებს ნათესაობითში ემატება „-ის“, ხოლო „ი“ ბოლოსართიანი სახელები კარგავს „-ი“-ს. სწორია: „მთის“, „კარის“, „ქალაქის“.',
      [
        { label: 'ხიდის / ქალაქის / მეგობრის', isCorrect: true },
        { label: 'ხიდის / ქალაქის / მეგობარის', isCorrect: false },
        { label: 'ხიდისა / სოფელის / მეგობრის', isCorrect: false },
        { label: 'მთას / კარის / ძმის', isCorrect: false },
      ]
    );

    // Reading comprehension starter question
    addPracticeQ(
      mReading,
      1,
      'რა არის ამ მონაკვეთის მთავარი აზრი?',
      '„ჭეშმარიტი კითხვა არ იწყება მაშინ, როცა თვალები ასოებს სწრაფად აჰყვება. იგი იწყება მაშინ, როცა მკითხველი შეჩერდება, საკუთარ გამოცდილებას შეადარებს წაკითხულს და გაუჩნდება კითხვა: რატომ თქვა ავტორმა ეს სწორედ ასე?“',
      'ტექსტის მთავარი სათქმელია, რომ სიღრმისეული კითხვა სისწრაფეზე არ არის დამოკიდებული — იგი მოითხოვს დაფიქრებას, ანალიზსა და ტექსტთან დიალოგს.',
      [
        { label: 'მკითხველმა წიგნი რაც შეიძლება სწრაფად უნდა დაასრულოს.', isCorrect: false },
        { label: 'ღრმა გააზრება მოითხოვს შეჩერებას, შედარებასა და კრიტიკულ კითხვებს.', isCorrect: true },
        { label: 'ავტორის აზრს მკითხველი ყოველთვის უპირობოდ უნდა დაეთანხმოს.', isCorrect: false },
        { label: 'საკუთარი გამოცდილება ხელს უშლის ტექსტის გაგებას.', isCorrect: false },
      ]
    );
  }

  // Seed structured study items (Editing, Terminology, Comprehension) only on a fresh uninitialized DB
  const hasExistingAdmin = getSetting('admin_claimed') === '1';
  const studyItemsCount = (
    db.prepare('SELECT COUNT(*) as c FROM study_items').get() as { c: number }
  ).c;
  if (studyItemsCount === 0 && !hasExistingAdmin) {
    const ts = nowIso();
    const insertItem = db.prepare(
      `INSERT INTO study_items (id, item_type, title, short_description, category, cover_url, status, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, NULL, 'published', ?, ?, ?)`
    );

    // 1. EDITING starter item
    const editId = newId();
    insertItem.run(
      editId,
      'editing',
      'პუნქტუაცია და სტილისტიკა — საწყისი ტექსტი',
      'აღმოაჩინე და გაასწორე პუნქტუაციური, მორფოლოგიური და სტილისტური შეცდომები მცირე საინფორმაციო ტექსტში.',
      'ენის ნორმები',
      1,
      ts,
      ts
    );
    db.prepare(
      `INSERT INTO editing_details (item_id, instruction, original_text, corrected_text, extra_notes)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      editId,
      'ყურადღებით წაიკითხე ტექსტი, იპოვე და გაასწორე ოთხი შეცდომა (მძიმე, პლეონაზმი, ზმნისა და ბრუნვის ფორმები). დასრულების შემდეგ შეადარე სწორ ვარიანტს და გაეცანი თითოეული შეცდომის განმარტებას.',
      'წიგნი რომელიც ბიბლიოთეკაში ვიპოვე ძალიან საინტერესო აღმოჩნდა. მან ჩემზე დიდი შთაბეჭდილება მოახდინა და მე საკუთარი თავიანთი აზრები ჩავიწერე. ავტორი ამ საკითხთან დაკავშირებით ძალიან ზუსტად მსჯელობს და მკითხველს შესძლო ბევრი ახალი კუთხით დაენახა სამყარო.',
      'წიგნი, რომელიც ბიბლიოთეკაში ვიპოვე, ძალიან საინტერესო აღმოჩნდა. მან ჩემზე დიდი შთაბეჭდილება მოახდინა და მე საკუთარი აზრები ჩავიწერე. ავტორი ამ საკითხზე ძალიან ზუსტად მსჯელობს და მკითხველს შეძლო ბევრი ახალი კუთხით დაენახა სამყარო.',
      'განსაკუთრებული ყურადღება მიაქციე „რომელიც“ კავშირით შემოყვანილი დამოკიდებული წინადადების გამოყოფას ორივე მხრიდან მძიმეებით.'
    );
    const errStmt = db.prepare(
      `INSERT INTO editing_errors (id, item_id, incorrect_fragment, correct_fragment, error_type, explanation, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    errStmt.run(
      newId(),
      editId,
      'წიგნი რომელიც ბიბლიოთეკაში ვიპოვე ძალიან',
      'წიგნი, რომელიც ბიბლიოთეკაში ვიპოვე, ძალიან',
      'პუნქტუაციური',
      'დამოკიდებული წინადადება („რომელიც ბიბლიოთეკაში ვიპოვე“) მთავარ წინადადებაშია ჩართული, ამიტომ აუცილებელია მისი გამოყოფა მძიმეებით ორივე მხრიდან.',
      1
    );
    errStmt.run(
      newId(),
      editId,
      'საკუთარი თავიანთი აზრები',
      'საკუთარი აზრები',
      'სტილისტური / გრამატიკული',
      '„საკუთარი“ და „თავიანთი“ ერთად პლეონაზმია, ხოლო პირველი პირის („მე“) მიმართ „თავიანთი“ მესამე პირის ნაცვალსახელია და შეუთავსებელია.',
      2
    );
    errStmt.run(
      newId(),
      editId,
      'ამ საკითხთან დაკავშირებით',
      'ამ საკითხზე',
      'სტილისტური',
      'კანცელარიზმისა და ზედმეტი სიტყვების თავიდან ასაცილებლად „ამ საკითხთან დაკავშირებით“ სჯობს შეიცვალოს უფრო ბუნებრივი და მოკლე ფორმით — „ამ საკითხზე“.',
      3
    );
    errStmt.run(
      newId(),
      editId,
      'მკითხველს შესძლო',
      'მკითხველს შეძლო',
      'მორფოლოგიური / ორთოგრაფიული',
      'თანამედროვე სალიტერატურო ქართულში ზმნა „შეძლო“ არ იღებს ზედმეტ „ს-“ თავსართს. სწორია „შეძლო“ (და არა „შესძლო“).',
      4
    );

    // 2. TERMINOLOGY starter cards (linked!)
    const termMetaphor = newId();
    const termSimile = newId();
    const termEpithet = newId();

    insertItem.run(
      termMetaphor,
      'terminology',
      'მეტაფორა',
      'ერთი საგნის ან მოვლენის თვისების ფარული, პირდაპირი გადატანა მეორეზე.',
      'მხატვრული ხერხები',
      1,
      ts,
      ts
    );
    db.prepare('INSERT INTO term_details (item_id, short_definition, full_definition) VALUES (?, ?, ?)').run(
      termMetaphor,
      'მეტაფორა არის ფარული შედარება, როდესაც ერთი საგნის თვისება მსგავსების საფუძველზე პირდაპირ გადადის მეორე საგანზე კავშირის („როგორც“, „ვით“) გარეშე.',
      'მეტაფორა (ბერძ. metaphora — გადატანა) მხატვრული მეტყველების ერთ-ერთი ყველაზე ძლიერი ტროპია. შედარებისგან განსხვავებით, სადაც ორი მოვლენა აშკარად უპირისპირდება ერთმანეთს კავშირის („როგორც“, „ვით“, „-ვით“) მეშვეობით, მეტაფორაში ეს შუამავალი სიტყვა გამოტოვებულია და ორი სახე თითქოს ერთმანეთში იზრდება.\n\nმეტაფორა ხშირად გვხვდება როგორც პოეზიაში, ისე პროზაშიც და ტექსტს აძლევს ემოციურობას, სიღრმესა და ვიზუალურ სიცხადეს. გამოცდაზე მნიშვნელოვანია არა მხოლოდ მეტაფორის პოვნა, არამედ იმის ახსნაც, თუ რა იდეას ან განწყობას ქმნის იგი კონკრეტულ მონაკვეთში.'
    );
    const exStmt = db.prepare(
      'INSERT INTO term_examples (id, item_id, example_text, explanation, sort_order) VALUES (?, ?, ?, ?, ?)'
    );
    exStmt.run(
      newId(),
      termMetaphor,
      '„ოქროს გული“',
      'ადამიანის სიკეთე და სითბო პირდაპირ უკავშირდება ოქროს ძვირფას ბუნებას — კავშირი „როგორც“ გამოტოვებულია.',
      1
    );
    exStmt.run(
      newId(),
      termMetaphor,
      '„დრო მიფრინავს“',
      'დროის სწრაფი გასვლა გამოხატულია ფრინველის მოძრაობის თვისების გადატანით, რაც ტექსტში სიჩქარის განცდას ქმნის.',
      2
    );
    exStmt.run(
      newId(),
      termMetaphor,
      '„სულის ქარიშხალი“',
      'შინაგანი შფოთვა და ძლიერი ემოციური დაპირისპირება ბუნების სტიქიასთანაა გაიგივებული.',
      3
    );

    insertItem.run(
      termSimile,
      'terminology',
      'შედარება',
      'ორი საგნის ან მოვლენის აშკარა შეპირისპირება საერთო ნიშნის საფუძველზე.',
      'მხატვრული ხერხები',
      2,
      ts,
      ts
    );
    db.prepare('INSERT INTO term_details (item_id, short_definition, full_definition) VALUES (?, ?, ?)').run(
      termSimile,
      'შედარება არის მხატვრული ხერხი, რომელშიც ერთი საგანი აშკარად შეედრება მეორეს „როგორც“, „ვით“, „მსგავსად“ ან „-ვით“ თანდებულის გამოყენებით.',
      'შედარება (სიმილე) ორ განსხვავებულ საგანს ან მოვლენას აკავშირებს საერთო თვისების ხაზგასასმელად. მისი ამოცნობა მარტივია, რადგან იგი თითქმის ყოველთვის შეიცავს შედარების მაჩვენებელ სიტყვებსა და ფორმებს: „როგორც“, „ვით“, „თითქოს“, „მსგავსად“, „-ვით“.\n\nმეტაფორისგან განსხვავებით, შედარებაში ორივე წევრი ინარჩუნებს საკუთარ საზღვრებს და აშკარად ჩანს, რა რას უთანაბრდება.'
    );
    exStmt.run(
      newId(),
      termSimile,
      '„მამაცია, როგორც ლომი“',
      'ადამიანის სიმამაცე აშკარად შეედრება ლომს კავშირის — „როგორც“ — საშუალებით.',
      1
    );
    exStmt.run(
      newId(),
      termSimile,
      '„თოვლივით თეთრი მთები“',
      'სიმთის სითეთრე გამოკვეთილია „-ვით“ თანდებულის მეშვეობით.',
      2
    );

    insertItem.run(
      termEpithet,
      'terminology',
      'ეპითეტი',
      'მხატვრული განსაზღვრება, რომელიც საგანს ემოციურ ან გამომსახველობით ელფერს სძენს.',
      'მხატვრული ხერხები',
      3,
      ts,
      ts
    );
    db.prepare('INSERT INTO term_details (item_id, short_definition, full_definition) VALUES (?, ?, ?)').run(
      termEpithet,
      'ეპითეტი არის ხატოვანი განსაზღვრება (ხშირად ზედსართავი სახელი), რომელიც ხაზს უსვამს საგნის განსაკუთრებულ, ემოციურ ან მხატვრულ ნიშანს.',
      'ეპითეტი უბრალო განსაზღვრებისგან განსხვავდება იმით, რომ მხოლოდ ფაქტობრივ თვისებას კი არ ასახელებს (მაგ. „მაღალი სახლი“), არამედ ქმნის სახესა და განწყობას (მაგ. „ცივი მდუმარება“, „ოქროსფერი შემოდგომა“).\n\nლიტერატურაში ხშირად გვხვდება მუდმივი ეპითეტებიც, რომლებიც ხალხურ პოეზიასა და კლასიკურ ტექსტებში კონკრეტულ საგნებთან მყარად არიან დაკავშირებული.'
    );
    exStmt.run(
      newId(),
      termEpithet,
      '„ბნელი დუმილი“',
      'სიტყვა „ბნელი“ პირდაპირ მნიშვნელობას არ გამოხატავს — იგი დუმილს მძიმე, საგანგაშო განწყობას სძენს.',
      1
    );
    exStmt.run(
      newId(),
      termEpithet,
      '„ვერცხლისფერი ნაკადული“',
      'წყლის ბზინვარება გადმოცემულია მხატვრული, ფერადოვანი ეპითეტით.',
      2
    );

    const relStmt = db.prepare('INSERT OR IGNORE INTO term_relations (item_id, related_item_id) VALUES (?, ?)');
    relStmt.run(termMetaphor, termSimile);
    relStmt.run(termMetaphor, termEpithet);
    relStmt.run(termSimile, termMetaphor);
    relStmt.run(termEpithet, termMetaphor);

    // 3. TEXT COMPREHENSION starter item
    const compId = newId();
    insertItem.run(
      compId,
      'comprehension',
      'წიგნთან დიალოგი',
      'წაიკითხე მცირე არამხატვრული ტექსტი და უპასუხე გააზრების, მთავარი იდეისა და მხატვრული ხერხების კითხვებს.',
      'არამხატვრული ტექსტი',
      1,
      ts,
      ts
    );
    db.prepare(
      `INSERT INTO comprehension_details (item_id, text_title, author_name, main_text)
       VALUES (?, ?, ?, ?)`
    ).run(
      compId,
      'რატომ იწყება კითხვა შეჩერებით',
      'სასწავლო მონაკვეთი',
      'თანამედროვე სამყაროში ხშირად გვგონია, რომ კარგი მკითხველი ის არის, ვინც ბევრ გვერდს სწრაფად დაძლევს. თითქოს კითხვა სარბენი ბილიკია, სადაც მთავარი მიზანი ფინიშამდე პირველი მისვლაა. სინამდვილეში კი წიგნთან ჭეშმარიტი შეხვედრა სწორედ მაშინ იწყება, როცა მკითხველი შეჩერდება.\n\nროცა ადამიანი უბრალოდ თვალებს ააყოლებს სტრიქონებს, იგი მხოლოდ ფაქტებს აგროვებს. ხოლო როცა შეჩერდება და საკუთარ თავს ჰკითხავს — „რატომ თქვა ავტორმა ეს სიტყვა სწორედ აქ?“, „როგორ მოვიქცეოდი მე ამ პერსონაჟის ადგილას?“ — მაშინ ტექსტი ცოცხლდება. იგი აღარ არის ქაღალდზე დატანილი მშრალი ინფორმაცია; იგი ხდება დიალოგი, რომელშიც მკითხველიც თანაავტორად იქცევა.\n\nსწორედ ამგვარი გააზრებული კითხვა გვასწავლის არა მხოლოდ ლიტერატურის სიღრმის დანახვას, არამედ სხვა ადამიანის პოზიციის მოსმენასა და კრიტიკულ აზროვნებას ყოველდღიურ ცხოვრებაში.'
    );

    const cqStmt = db.prepare(
      `INSERT INTO comprehension_questions (id, item_id, prompt, skill_tag, explanation, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const coStmt = db.prepare(
      `INSERT INTO comprehension_options (id, question_id, label, is_correct, sort_order)
       VALUES (?, ?, ?, ?, ?)`
    );

    const addCompQ = (
      sortOrder: number,
      skillTag: string,
      prompt: string,
      explanation: string,
      options: Array<{ label: string; isCorrect: boolean }>
    ) => {
      const qid = newId();
      cqStmt.run(qid, compId, prompt, '', explanation, sortOrder);
      options.forEach((o, idx) => coStmt.run(newId(), qid, o.label, o.isCorrect ? 1 : 0, idx + 1));
    };

    addCompQ(
      1,
      'მთავარი სათქმელი',
      'რა არის მოცემული ტექსტის მთავარი სათქმელი?',
      'ავტორი აშკარად უპირისპირებს სწრაფ, ზედაპირულ კითხვას შეჩერებითა და დაფიქრებით სავსე დიალოგს ტექსტთან — სწორედ ეს ქმნის გააზრებულ კითხვას.',
      [
        { label: 'კარგი მკითხველი წიგნს რაც შეიძლება სწრაფად უნდა ამთავრებდეს.', isCorrect: false },
        { label: 'ჭეშმარიტი კითხვა მოითხოვს შეჩერებას, კითხვების დასმასა და ტექსტთან დიალოგს.', isCorrect: true },
        { label: 'მკითხველმა ავტორის არგუმენტებს ყოველთვის უპირობოდ უნდა დაუჯეროს.', isCorrect: false },
        { label: 'მხოლოდ ფაქტების დამახსოვრება საკმარისია ტექსტის გასააზრებლად.', isCorrect: false },
      ]
    );
    addCompQ(
      2,
      'მხატვრული ხერხი',
      'რომელი მხატვრული ხერხია გამოყენებული ფრაზაში: „თითქოს კითხვა სარბენი ბილიკია“?',
      '„თითქოს“ სიტყვის მეშვეობით კითხვა შეედრება სარბენ ბილიკს, რაც შედარებაა (სიმილე). იგი თვალსაჩინოდ აჩვენებს თანამედროვე აჩქარებულ დამოკიდებულებას.',
      [
        { label: 'შედარება', isCorrect: true },
        { label: 'ჰიპერბოლა', isCorrect: false },
        { label: 'ანტითეზა', isCorrect: false },
        { label: 'ლიტოტესი', isCorrect: false },
      ]
    );
    addCompQ(
      3,
      'ავტორის პოზიცია',
      'რას გულისხმობს ავტორი გამოთქმაში: „მკითხველიც თანაავტორად იქცევა“?',
      'როდესაც მკითხველი საკუთარ გამოცდილებასა და შეკითხვებს ურთავს ტექსტს, იგი აქტიურად მონაწილეობს აზრის შექმნასა და ინტერპრეტაციაში.',
      [
        { label: 'მკითხველი წიგნის ტექსტს ფიზიკურად გადაწერს ხოლმე.', isCorrect: false },
        { label: 'მკითხველი საკუთარი ფიქრითა და კითხვებით აქტიურად ქმნის ტექსტის მნიშვნელობას.', isCorrect: true },
        { label: 'მკითხველი უარყოფს ავტორის ნააზრევს.', isCorrect: false },
        { label: 'ყველა მკითხველი ზუსტად ერთნაირად აღიქვამს ტექსტს.', isCorrect: false },
      ]
    );
    addCompQ(
      4,
      'დასკვნა',
      'ტექსტის ბოლო აბზაცის მიხედვით, რაში ეხმარება გააზრებული კითხვა ადამიანს ლიტერატურის მიღმა?',
      'ბოლო აბზაცში პირდაპირ წერია, რომ იგი გვასწავლის „სხვა ადამიანის პოზიციის მოსმენასა და კრიტიკულ აზროვნებას ყოველდღიურ ცხოვრებაში“.',
      [
        { label: 'უფრო სწრაფად წერაში.', isCorrect: false },
        { label: 'სხვათა აზრის მოსმენასა და კრიტიკულ აზროვნებაში.', isCorrect: true },
        { label: 'უცხო ენების ზეპირად დასწავლაში.', isCorrect: false },
        { label: 'კონკურენციის მოგებაში.', isCorrect: false },
      ]
    );
  }

  // Seed one complete 3-part sequential Exam Simulation only on a fresh uninitialized DB
  const simCount = (db.prepare('SELECT COUNT(*) as c FROM exam_simulations').get() as { c: number }).c;
  if (simCount === 0 && !hasExistingAdmin) {
    const ts = nowIso();
    const simId = newId();
    db.prepare(
      `INSERT INTO exam_simulations (
        id, title, description, instructions, status,
        total_time_minutes, editing_time_minutes, comprehension_time_minutes, essay_time_minutes,
        editing_instruction, editing_original_text, editing_corrected_text, editing_extra_notes,
        comp_text_title, comp_author_name, comp_main_text, comp_cover_url,
        essay_title, essay_prompt, essay_instructions, essay_criteria, essay_max_score,
        sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'published', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, 1, ?, ?)`
    ).run(
      simId,
      'ეროვნული გამოცდის სრული სიმულაცია — ვარიანტი I',
      'სრული სამნაწილიანი გამოცდა: I. ტექსტის რედაქტირება, II. ტექსტის გააზრება, III. არგუმენტირებული თემა.',
      'სიმულაცია მოიცავს სამ თანმიმდევრულ ეტაპს. თითოეული ეტაპის დასრულების შემდეგ გადადიხარ მომდევნო ნაწილზე; უკან დაბრუნება და ეტაპების თანმიმდევრობის შეცვლა შეუძლებელია. ყურადღებით აკონტროლე დარჩენილი დრო.',
      135,
      25,
      45,
      65,
      'ყურადღებით წაიკითხე მოცემული ტექსტი და გაასწორე მასში დაშვებული ყველა ორთოგრაფიული, მორფოლოგიური, სინტაქსური და პუნქტუაციური შეცდომა.',
      'XIX საუკუნის მეორე ნახევარში საქართველოში დიდი კულტურული აღმავლობა დაიწყო. თერგდალეულებმა, რომლებმაც განათლება უცხოეთში მიიღეს სამშობლოში დაბრუნებისთანავე შეუდგნენ საზოგადოებრივი ცხოვრების განახლებას. მათი აზრით, ერის მომავალი განათლებაზე, თავისუფალ აზროვნებაზე და ეროვნული ცნობიერების გაღვივებაზე იყო დამოკიდებული. ილია ჭავჭავაძემ არა ერთი მნიშვნელოვანი სტატია დაწერა სადაც მკაფიოდ აყალიბებდა თავის შეხედულებებს. მან მკითხველებს შეახსენა, რომ წარსულის ცოდნის გარეშე, აწმყოს გააზრება შეუძლებელია.',
      'XIX საუკუნის მეორე ნახევარში საქართველოში დიდი კულტურული აღმავლობა დაიწყო. თერგდალეულები, რომლებმაც განათლება უცხოეთში მიიღეს, სამშობლოში დაბრუნებისთანავე შეუდგნენ საზოგადოებრივი ცხოვრების განახლებას. მათი აზრით, ერის მომავალი განათლებაზე, თავისუფალ აზროვნებასა და ეროვნული ცნობიერების გაღვივებაზე იყო დამოკიდებული. ილია ჭავჭავაძემ არაერთი მნიშვნელოვანი სტატია დაწერა, სადაც მკაფიოდ აყალიბებდა თავის შეხედულებებს. მან მკითხველებს შეახსენა, რომ წარსულის ცოდნის გარეშე აწმყოს გააზრება შეუძლებელია.',
      'ყურადღება მიაქციე დამოკიდებული წინადადებების მძიმეებით გამოყოფას, „და“ კავშირის წინ სავრცობი -ა-ს გამოყენებას და „არაერთი“ სიტყვის შერწყმულ მართლწერას.',
      'დრო და მეხსიერება ქალაქის ქუჩებში',
      'სასწავლო საგამოცდო ტექსტი',
      'ყოველი ძველი ქალაქი თავის თავში ორ სხვადასხვა სივრცეს იტევს: პირველი ის ქუჩებია, რომლებზეც ყოველდღე დავდივართ და რომლებიც თვალისათვის უკვე ჩვეულ სურათად იქცა, ხოლო მეორე — უხილავი ქალაქი, რომელიც ადამიანთა მეხსიერებაში ინახება.\n\nროდესაც მგზავრი უცხო უბანში აღმოჩნდება, მისთვის თითოეული აივანი და დარაბა უბრალო არქიტექტურული დეტალია. მაგრამ იგივე სახლი ადგილობრივი მცხოვრებისთვის მთელ ისტორიას ჰყვება: ვიღაცის ბავშვობის ხმას, მივიწყებულ ეზოს და იმ ძველ საათს, რომელიც წლებია აღარ მუშაობს, თუმცა დროს მაინც თავისებურად ითვლის.\n\nხშირად ქალაქის განახლებაზე საუბრისას მხოლოდ ახალი შენობების სილამაზესა და კომფორტს ვაქცევთ ყურადღებას. არადა, თუკი ქუჩები საკუთარ მეხსიერებას დაკარგავენ, ისინი ერთმანეთს დაემსგავსებიან და უსულო დეკორაციად გადაიქცევიან. სწორედ ამიტომ, ნამდვილი თანამედროვეობა წარსულის წაშლაში კი არა, მის შემოქმედებით შენარჩუნებაშია — როცა ძველი ფასადი ახალ სიცოცხლეს იძენს, მაგრამ არ კარგავს იმ ხმას, რომლითაც წინაპრები გვესაუბრებოდნენ.',
      'თანამედროვე სამყაროში პროგრესი და ტრადიცია — ერთმანეთის დაპირისპირება თუ თანაარსებობა?',
      'დაწერე არგუმენტირებული თემა იმის შესახებ, უშლის თუ არა ხელს ტრადიციების შენარჩუნება თანამედროვე განვითარებას. ჩამოაყალიბე შენი პოზიცია და გაამყარე იგი ლიტერატურული ან ცხოვრებისეული არგუმენტებით.',
      'ნაშრომი უნდა იყოს სტრუქტურირებული (შესავალი, ძირითადი ნაწილი არგუმენტებით, დასკვნა). მოერიდე ზოგად ფრაზებს და შეინარჩუნე აკადემიური, გამართული ქართული ენა. სასურველი მოცულობა: 250–450 სიტყვა.',
      '• თემის გააზრება და ნათელი თეზისი — 6 ქულა\n• არგუმენტაციის სიღრმე და მაგალითების სიზუსტე — 10 ქულა\n• ტექსტის აგებულება და ლოგიკური ბმულობა — 6 ქულა\n• ლექსიკური სიმდიდრე და სტილისტური გამართულობა — 6 ქულა\n• გრამატიკული და პუნქტუაციური სიზუსტე — 6 ქულა',
      34,
      ts,
      ts
    );

    const errStmt = db.prepare(
      `INSERT INTO sim_editing_errors (id, simulation_id, incorrect_fragment, correct_fragment, error_type, explanation, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const seedErrors = [
      ['თერგდალეულებმა, რომლებმაც ... შეუდგნენ', 'თერგდალეულები, რომლებმაც ... შეუდგნენ', 'მორფოლოგიური', 'ქვემდებარე ზმნასთან „შეუდგნენ“ (მეორე პირის/III პირის ობიექტური წყობა, ინვერსიის გარეშე) მოითხოვს სახელობით ბრუნვას: „თერგდალეულები შეუდგნენ“.', 1],
      ['მიიღეს სამშობლოში', 'მიიღეს, სამშობლოში', 'პუნქტუაციური', 'ჩართული დამოკიდებული წინადადება „რომლებმაც განათლება უცხოეთში მიიღეს“ ორივე მხრიდან მძიმით უნდა გამოიყოს.', 2],
      ['აზროვნებაზე და', 'აზროვნებასა და', 'ორთოგრაფიული', 'კავშირის „და“ წინ თანდებულიან სახელს (-ზე) ემატება სავრცობი „-ა“: „აზროვნებასა და“.', 3],
      ['არა ერთი', 'არაერთი', 'ორთოგრაფიული', '„არაერთი“ (მნიშვნელობით: ბევრი, მრავალი) იწერება ერთად, როგორც რთული სიტყვა.', 4],
      ['დაწერა სადაც', 'დაწერა, სადაც', 'პუნქტუაციური', 'მიმართებითი ნაცვალსახელით „სადაც“ დაწყებული დამოკიდებული წინადადება მთავარი წინადადებისგან მძიმით იმიჯნება.', 5],
      ['გარეშე, აწმყოს', 'გარეშე აწმყოს', 'პუნქტუაციური', 'თანდებულიანი გარემოების („წარსულის ცოდნის გარეშე“) შემდეგ მძიმე არ იწერება.', 6],
    ] as const;
    for (const [inc, cor, etype, exp, order] of seedErrors) {
      errStmt.run(newId(), simId, inc, cor, etype, exp, order);
    }

    const qStmt = db.prepare(
      `INSERT INTO sim_comp_questions (id, simulation_id, prompt, skill_tag, explanation, points, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const oStmt = db.prepare(
      `INSERT INTO sim_comp_options (id, question_id, label, is_correct, sort_order)
       VALUES (?, ?, ?, ?, ?)`
    );

    const addSimQ = (
      order: number,
      skillTag: string,
      prompt: string,
      explanation: string,
      options: Array<{ label: string; isCorrect: boolean }>
    ) => {
      const qid = newId();
      qStmt.run(qid, simId, prompt, skillTag, explanation, 1, order);
      options.forEach((o, i) => oStmt.run(newId(), qid, o.label, o.isCorrect ? 1 : 0, i + 1));
    };

    addSimQ(
      1,
      'მთავარი სათქმელი',
      'რა არის მოცემული ტექსტის ძირითადი სათქმელი?',
      'ავტორი ხაზს უსვამს, რომ ქალაქის ჭეშმარიტი განვითარება წარსულის მეხსიერების შენარჩუნებასა და თანამედროვეობასთან ჰარმონიულ შერწყმაშია.',
      [
        { label: 'ძველი შენობები მთლიანად უნდა შეიცვალოს თანამედროვე კონსტრუქციებით.', isCorrect: false },
        { label: 'ქალაქის ნამდვილი განახლება წარსულის მეხსიერების შემოქმედებით შენარჩუნებას გულისხმობს.', isCorrect: true },
        { label: 'მგზავრებს უცხო ქალაქების არქიტექტურა საერთოდ არ აინტერესებთ.', isCorrect: false },
        { label: 'მხოლოდ ადგილობრივ მცხოვრებლებს აქვთ ქალაქში ცხოვრების უფლება.', isCorrect: false },
      ]
    );
    addSimQ(
      2,
      'მხატვრული ხერხები',
      'რომელი მხატვრული ხერხია გამოყენებული ფრაზაში: „ძველი საათი... დროს მაინც თავისებურად ითვლის“?',
      'უსულო საგანს (საათს) მიეწერება ცოცხალი არსებისთვის დამახასიათებელი მოქმედება და ნება, რაც გაპიროვნებაა (პერსონიფიკაცია).',
      [
        { label: 'გაპიროვნება', isCorrect: true },
        { label: 'ალიტერაცია', isCorrect: false },
        { label: 'ანტითეზა', isCorrect: false },
        { label: 'ჰიპერბოლა', isCorrect: false },
      ]
    );
    addSimQ(
      3,
      'ავტორის პოზიცია',
      'რას გულისხმობს ავტორი გამოთქმაში: „უსულო დეკორაციად გადაიქცევიან“?',
      'ისტორიული მეხსიერების დაკარგვის შემთხვევაში ქუჩები ინდივიდუალურობას კარგავს და მხოლოდ გარეგნულ, ემოციებისგან დაცლილ სურათად იქცევა.',
      [
        { label: 'ქუჩებში მეტი თეატრი აშენდება.', isCorrect: false },
        { label: 'ქალაქი დაკარგავს უნიკალურობასა და ადამიანურ შინაარსს.', isCorrect: true },
        { label: 'შენობები უფრო ფერადი და მრავალფეროვანი გახდება.', isCorrect: false },
        { label: 'ძველი უბნები ტურისტებისთვის ხელმიუწვდომელი გახდება.', isCorrect: false },
      ]
    );
    addSimQ(
      4,
      'ინტერპრეტაცია',
      'ტექსტის მეორე აბზაცის მიხედვით, რით განსხვავდება მგზავრისა და ადგილობრივის აღქმა?',
      'მგზავრი მხოლოდ გარეგნულ არქიტექტურულ ფორმას ხედავს, ხოლო ადგილობრივისთვის იგივე სივრცე პირად მოგონებებსა და ისტორიებს უკავშირდება.',
      [
        { label: 'მგზავრი დეტალებს უკეთ სწავლობს, ვიდრე ადგილობრივი.', isCorrect: false },
        { label: 'ადგილობრივი სივრცეს მეხსიერებითა და ემოციებით აღიქვამს, მგზავრი კი — გარეგნულად.', isCorrect: true },
        { label: 'ადგილობრივი საერთოდ ვერ ამჩნევს ქალაქის ცვლილებებს.', isCorrect: false },
        { label: 'ორივე მათგანი ერთსა და იმავე ასოციაციებს იღებს.', isCorrect: false },
      ]
    );
    addSimQ(
      5,
      'დასკვნა',
      'რომელი დებულება გამომდინარეობს უშუალოდ ტექსტის ფინალიდან?',
      'ავტორი აჯამებს, რომ ძველი ფასადის შენარჩუნება და მისთვის ახალი სიცოცხლის მიცემა იცავს კავშირს წინაპრებთან.',
      [
        { label: 'წარსული და თანამედროვეობა შეუთავსებელია.', isCorrect: false },
        { label: 'ძველსა და ახალს შორის ბალანსი ინარჩუნებს ქალაქის კულტურულ ხმას.', isCorrect: true },
        { label: 'ახალი შენობები აკრძალული უნდა იყოს.', isCorrect: false },
        { label: 'მეხსიერება მხოლოდ წიგნებში რჩება და არა ქუჩებში.', isCorrect: false },
      ]
    );
  }
}

initSchema();
seedIfEmpty();
