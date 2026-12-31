import { db } from './db.ts';

// ============================================================================
// 1. UNIFIED 2027 EXAM CONSTANTS (SINGLE SOURCE OF TRUTH)
// ============================================================================

export const UNIFIED_EXAM_FORMAT = {
  year: 2027,
  editingMaxScore: 16,
  editingGrammarMax: 8,
  editingStyleMax: 2,
  editingPunctuationMax: 6,
  comprehensionMaxScore: 12,
  essayMaxScore: 32,
  totalMaxScore: 60,
  totalDurationMinutes: 210, // 3 სთ 30 წთ
} as const;

export type EditingCategoryKey = 'grammar' | 'style' | 'punctuation';

export interface EditableErrorDef {
  id: string;
  incorrectFragment: string;
  correctFragment: string;
  errorType?: string;
  category?: string;
  points?: number;
  alternatives?: string[];
  explanation?: string;
  sortOrder?: number;
}

export interface EditingCategoryScoreResult {
  key: EditingCategoryKey;
  label: string;
  maxScore: number;
  earnedPoints: number;
  penaltyPoints: number;
  score: number;
  fixedCount: number;
  missedCount: number;
  wrongCount: number;
  totalCount: number;
}

export interface EditingErrorEvaluation {
  id: string;
  incorrectFragment: string;
  correctFragment: string;
  errorType: string;
  category: EditingCategoryKey;
  points: number;
  alternatives: string[];
  explanation: string;
  status: 'fixed' | 'missed' | 'wrong_fix';
}

export interface UnnecessaryEditItem {
  fragment: string;
  reason: string;
  penalty: number;
  category: EditingCategoryKey;
}

export interface UnifiedEditingResult {
  score: number;
  maxScore: number;
  percentage: number;
  rawEarned: number;
  totalPenalty: number;
  totalErrors: number;
  fixedCount: number;
  wrongCount: number;
  missedCount: number;
  integrityOk: boolean;
  integrityNote: string;
  categoryScores: EditingCategoryScoreResult[];
  fixedErrors: EditingErrorEvaluation[];
  missedErrors: EditingErrorEvaluation[];
  wrongFixes: EditingErrorEvaluation[];
  unnecessaryEdits: UnnecessaryEditItem[];
  studentText: string;
  originalText: string;
  correctedText: string;
  weakTopics: string[];
}

export interface ComprehensionOptionDef {
  id: string;
  label: string;
  isCorrect: boolean;
  sortOrder: number;
}

export interface ComprehensionQuestionDef {
  id: string;
  prompt: string;
  skillTag: string;
  explanation: string;
  sourceExcerpt?: string;
  points: number;
  options: ComprehensionOptionDef[];
}

export interface UnifiedCompResultItem {
  questionId: string;
  prompt: string;
  skillTag: string;
  points: number;
  earnedPoints: number;
  isCorrect: boolean;
  selectedOptionIds: string[];
  correctOptionIds: string[];
  explanation: string;
  sourceExcerpt: string;
  options: ComprehensionOptionDef[];
}

export interface UnifiedCompResult {
  score: number;
  maxScore: number;
  percentage: number;
  correctCount: number;
  wrongCount: number;
  weakTopics: string[];
  results: UnifiedCompResultItem[];
}

export const EDITING_CATEGORY_DEFS: Array<{
  key: EditingCategoryKey;
  label: string;
  maxScore: number;
}> = [
  {
    key: 'grammar',
    label: 'გრამატიკული, მორფოლოგიურ-ორთოგრაფიული, სინტაქსური და მექანიკური შეცდომები',
    maxScore: UNIFIED_EXAM_FORMAT.editingGrammarMax,
  },
  {
    key: 'style',
    label: 'სტილისტური და ტექსტობრივი ხარვეზები',
    maxScore: UNIFIED_EXAM_FORMAT.editingStyleMax,
  },
  {
    key: 'punctuation',
    label: 'პუნქტუაცია',
    maxScore: UNIFIED_EXAM_FORMAT.editingPunctuationMax,
  },
];

// ============================================================================
// 2. SAFE ADDITIVE MIGRATIONS (ZERO DATA LOSS, IDEMPOTENT)
// ============================================================================

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function runSafeUnifiedMigrations(): void {
  // Editing errors metadata for unified 16-pt scoring + alternatives
  ensureColumn('sim_editing_errors', 'category', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('sim_editing_errors', 'points', 'REAL NOT NULL DEFAULT 1');
  ensureColumn('sim_editing_errors', 'alternatives_json', "TEXT NOT NULL DEFAULT '[]'");

  ensureColumn('editing_errors', 'category', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('editing_errors', 'points', 'REAL NOT NULL DEFAULT 1');
  ensureColumn('editing_errors', 'alternatives_json', "TEXT NOT NULL DEFAULT '[]'");

  // Comprehension source excerpt column
  ensureColumn('sim_comp_questions', 'source_excerpt', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('comprehension_questions', 'source_excerpt', "TEXT NOT NULL DEFAULT ''");

  // Unified attempt metadata on sim_attempts
  ensureColumn('sim_attempts', 'practice_mode', "TEXT NOT NULL DEFAULT 'full_simulation'");
  ensureColumn('sim_attempts', 'stage1_score', 'REAL');
  ensureColumn('sim_attempts', 'stage1_max_score', 'REAL NOT NULL DEFAULT 16');
  ensureColumn('sim_attempts', 'stage1_result_json', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('sim_attempts', 'essay_criteria_json', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('sim_attempts', 'total_score', 'REAL');
  ensureColumn('sim_attempts', 'total_max_score', 'REAL NOT NULL DEFAULT 60');
  ensureColumn('sim_attempts', 'source_item_id', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('sim_attempts', 'started_at', 'TEXT');
  ensureColumn('sim_attempts', 'expires_at', 'TEXT');
  ensureColumn('sim_attempts', 'total_time_limit_sec', 'INTEGER NOT NULL DEFAULT 0');

  // Optional dedicated literary text for Part III (ტექსტის მიხედვით თემის დაწერა)
  ensureColumn('exam_simulations', 'essay_literary_title', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('exam_simulations', 'essay_literary_author', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('exam_simulations', 'essay_literary_text', "TEXT NOT NULL DEFAULT ''");

  // Align legacy default essay_max_score 34 -> 32 WITHOUT losing any attempt or text
  db.prepare('UPDATE exam_simulations SET essay_max_score = 32 WHERE essay_max_score = 34').run();
}

// ============================================================================
// 3. CATEGORY & TEXT NORMALIZATION HELPERS
// ============================================================================

export function inferEditingCategory(errorType?: string, explicitCategory?: string): EditingCategoryKey {
  const c = (explicitCategory || '').trim().toLowerCase();
  if (c === 'grammar' || c === 'style' || c === 'punctuation') return c;

  const t = (errorType || '').trim().toLowerCase();
  if (t.includes('პუნქტ') || t.includes('მძიმ') || t.includes('ბრჭყ') || t.includes('ორწერტილ')) {
    return 'punctuation';
  }
  if (t.includes('სტილ') || t.includes('ტავტოლოგ') || t.includes('უზუსტ') || t.includes('ტექსტობრივ') || t.includes('პლეონაზმ')) {
    return 'style';
  }
  return 'grammar';
}

function normalizeSpacing(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeForPunctuation(text: string): string {
  return normalizeSpacing(text)
    .replace(/\u2013|\u2014/g, '—')
    .replace(/\u00a0/g, ' ');
}

function stripWordPunct(word: string): string {
  return word.toLowerCase().replace(/^[„“”"',.:;!?()[\]{}—–\-…«»]+|[„“”"',.:;!?()[\]{}—–\-…«»]+$/g, '');
}

function tokenizeNormalizedWords(text: string): string[] {
  return normalizeSpacing(text)
    .split(/\s+/)
    .map(stripWordPunct)
    .filter((w) => w.length > 0);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function safeParseAlternatives(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x || '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((x) => String(x || '').trim()).filter(Boolean);
      }
    } catch {
      return raw
        .split(/[\n;|]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function extractAcceptedVariants(err: EditableErrorDef): string[] {
  const set = new Set<string>();
  const primary = String(err.correctFragment || '').trim();
  if (primary) set.add(primary);
  for (const alt of safeParseAlternatives(err.alternatives)) {
    if (alt) set.add(alt);
  }
  // Common Georgian quote normalization variants
  for (const v of Array.from(set)) {
    if (v.includes('„') || v.includes('“')) {
      set.add(v.replace(/„/g, '"').replace(/“/g, '"'));
      set.add(v.replace(/„/g, '„').replace(/“/g, '”'));
    }
  }
  return Array.from(set);
}

function checkPunctuationFragment(
  studentNorm: string,
  err: EditableErrorDef,
  acceptedVariants: string[]
): 'fixed' | 'missed' | 'wrong_fix' {
  const inc = normalizeForPunctuation(err.incorrectFragment);
  for (const variant of acceptedVariants) {
    const cor = normalizeForPunctuation(variant);
    if (!cor) continue;
    if (studentNorm.includes(cor)) return 'fixed';

    // Handle quote + period placement (e.g. „...უძლებს.“ -> „...უძლებს“.)
    if (inc.includes('.“') || cor.includes('“.')) {
      const coreWord = inc.replace(/[.„“”"'\s]+/g, '');
      if (coreWord) {
        if (new RegExp(`${escapeRegex(coreWord)}[“”"]\\.`).test(studentNorm)) return 'fixed';
        if (new RegExp(`${escapeRegex(coreWord)}\\.[“”"]`).test(studentNorm)) return 'missed';
      }
    }

    // Handle comma/colon insertion between two words even if an adjacent word was also corrected
    const corSpan = cor.match(/^(\S+)([,:;—])\s+(\S+)/);
    const incSpan = inc.match(/^(\S+)\s+(\S+)/);
    if (corSpan && incSpan && stripWordPunct(corSpan[1]) === stripWordPunct(incSpan[1])) {
      const first = escapeRegex(stripWordPunct(corSpan[1]));
      const mark = escapeRegex(corSpan[2]);
      const secondBase = escapeRegex(stripWordPunct(corSpan[3]).replace(/^ზოგ-/, ''));
      const fixedRe = new RegExp(`${first}\\s*${mark}\\s*(?:ზოგ-)?${secondBase}`);
      if (fixedRe.test(studentNorm)) return 'fixed';
      const missingRe = new RegExp(`${first}\\s+(?:ზოგ-)?${secondBase}`);
      if (missingRe.test(studentNorm)) return 'missed';
    }
  }

  if (inc && studentNorm.includes(inc)) return 'missed';
  return 'wrong_fix';
}

function matchesExpectedError(
  studentNorm: string,
  originalNorm: string,
  err: EditableErrorDef,
  category: EditingCategoryKey
): 'fixed' | 'missed' | 'wrong_fix' {
  const accepted = extractAcceptedVariants(err);
  const inc = normalizeForPunctuation(err.incorrectFragment);

  if (accepted.length === 0) return 'missed';

  if (category === 'punctuation') {
    return checkPunctuationFragment(studentNorm, err, accepted);
  }

  // Direct match against primary or any admin-defined alternative
  for (const variant of accepted) {
    const cor = normalizeForPunctuation(variant);
    if (!cor) continue;
    if (studentNorm.includes(cor)) {
      if (inc && !inc.includes(' ')) {
        // Ensure a single-word error isn't still left uncorrected elsewhere at same frequency
        const origCount = originalNorm.split(inc).length - 1;
        const studCount = studentNorm.split(inc).length - 1;
        if (origCount > 0 && studCount >= origCount) {
          continue;
        }
      }
      return 'fixed';
    }
  }

  // Flexible word-boundary check for single-word replacements (e.g. punctuation added around fixed word)
  for (const variant of accepted) {
    const corClean = stripWordPunct(variant);
    if (corClean && !variant.trim().includes(' ')) {
      const boundaryRe = new RegExp(`(^|[\\s„“"',.:;!?()—–-])${escapeRegex(corClean)}([\\s„“"',.:;!?()—–-]|$)`, 'i');
      if (boundaryRe.test(studentNorm)) {
        const incClean = stripWordPunct(inc);
        const origCount = originalNorm.split(incClean).length - 1;
        const studCount = studentNorm.split(incClean).length - 1;
        if (!incClean || studCount < origCount || origCount === 0) {
          return 'fixed';
        }
      }
    }
  }

  // Also accept removing a redundant word inside tautology/pleonasm phrases if phrase target wasn't kept
  if (category === 'style' && inc.includes(' ')) {
    const incParts = inc.split(/\s+/);
    const corParts = accepted[0].split(/\s+/);
    if (incParts.length === corParts.length + 1) {
      // e.g. "უკან უნდა დაბრუნდეს" -> "უნდა დაუბრუნდეს" or "მთავარი ძირითადი საგანძური" -> "მთავარი საგანძური"
      const remaining = incParts.filter((w) => !corParts.includes(w));
      if (remaining.length === 1 && !studentNorm.includes(inc)) {
        const altWithoutOther = incParts.slice(1).join(' ');
        if (altWithoutOther && studentNorm.includes(altWithoutOther)) return 'fixed';
      }
    }
  }

  if (inc && studentNorm.includes(inc)) return 'missed';
  return 'wrong_fix';
}

// ============================================================================
// 4. UNIFIED FULL-TEXT EDITING GRADER (16 PTS: 8 GRAMMAR + 2 STYLE + 6 PUNCT)
//    - Correct fix: +error.points
//    - Unnecessary or wrong edit: -1 point (deduplicated, never double-counted)
//    - Missed error: 0 (NO extra minus penalty!)
//    - Category score = clamp(0, maxScore, earned - penalty)
//    - Total capped at maxScore (16)
// ============================================================================

export function gradeEditingFullText(params: {
  originalText: string;
  correctedText: string;
  studentText: string;
  errors: EditableErrorDef[];
  maxScore?: number;
}): UnifiedEditingResult {
  const originalNorm = normalizeForPunctuation(params.originalText || '');
  const correctedNorm = normalizeForPunctuation(params.correctedText || '');
  const studentNorm = normalizeForPunctuation(params.studentText || '');
  const maxScoreCap = params.maxScore ?? UNIFIED_EXAM_FORMAT.editingMaxScore;

  const origWords = tokenizeNormalizedWords(originalNorm);
  const studWords = tokenizeNormalizedWords(studentNorm);
  const ratio = origWords.length > 0 ? studWords.length / origWords.length : 0;

  let integrityOk = true;
  let integrityNote = 'ტექსტის მთლიანობა დაცულია — შეფასებულია სრული გადაწერილი ტექსტი.';
  if (studWords.length === 0) {
    integrityOk = false;
    integrityNote = 'ტექსტი ცარიელია — საჭიროა მთლიანი ტექსტის გადაწერა.';
  } else if (ratio < 0.72) {
    integrityOk = false;
    integrityNote = `ყურადღება: ტექსტი მნიშვნელოვნად შემოკლებულია (${studWords.length} / ${origWords.length} სიტყვა). რედაქტირებისას მთლიანი ტექსტი უნდა შენარჩუნდეს.`;
  } else if (ratio > 1.38) {
    integrityOk = false;
    integrityNote = `ყურადღება: ტექსტს დამატებული აქვს ზედმეტი მოცულობის მონაკვეთები (${studWords.length} / ${origWords.length} სიტყვა).`;
  }

  const buckets: Record<
    EditingCategoryKey,
    {
      earnedPoints: number;
      penaltyPoints: number;
      fixedCount: number;
      missedCount: number;
      wrongCount: number;
      totalCount: number;
      maxScore: number;
    }
  > = {
    grammar: {
      earnedPoints: 0,
      penaltyPoints: 0,
      fixedCount: 0,
      missedCount: 0,
      wrongCount: 0,
      totalCount: 0,
      maxScore: UNIFIED_EXAM_FORMAT.editingGrammarMax,
    },
    style: {
      earnedPoints: 0,
      penaltyPoints: 0,
      fixedCount: 0,
      missedCount: 0,
      wrongCount: 0,
      totalCount: 0,
      maxScore: UNIFIED_EXAM_FORMAT.editingStyleMax,
    },
    punctuation: {
      earnedPoints: 0,
      penaltyPoints: 0,
      fixedCount: 0,
      missedCount: 0,
      wrongCount: 0,
      totalCount: 0,
      maxScore: UNIFIED_EXAM_FORMAT.editingPunctuationMax,
    },
  };

  const fixedErrors: EditingErrorEvaluation[] = [];
  const missedErrors: EditingErrorEvaluation[] = [];
  const wrongFixes: EditingErrorEvaluation[] = [];
  const penalizedFragments = new Set<string>(); // prevent double-counting any wrong/unnecessary edit!
  const unnecessaryEdits: UnnecessaryEditItem[] = [];

  // Track which error fragments are intentionally modified so clean untouched words can be checked
  const intentionallyChangedWords = new Set<string>();
  for (const err of params.errors) {
    for (const w of tokenizeNormalizedWords(err.incorrectFragment)) intentionallyChangedWords.add(w);
    for (const w of tokenizeNormalizedWords(err.correctFragment)) intentionallyChangedWords.add(w);
    for (const alt of safeParseAlternatives(err.alternatives)) {
      for (const w of tokenizeNormalizedWords(alt)) intentionallyChangedWords.add(w);
    }
  }

  // Evaluate each admin-defined error strictly ONCE
  const seenErrorKeys = new Set<string>();
  for (const err of params.errors) {
    const dedupKey = `${err.incorrectFragment.trim().toLowerCase()}->${err.correctFragment.trim().toLowerCase()}`;
    if (seenErrorKeys.has(dedupKey)) continue;
    seenErrorKeys.add(dedupKey);

    const category = inferEditingCategory(err.errorType, err.category);
    const pts = Math.max(0, Number(err.points ?? 1) || 1);
    const alternatives = safeParseAlternatives(err.alternatives);
    const bucket = buckets[category];
    bucket.totalCount += 1;

    const status: 'fixed' | 'missed' | 'wrong_fix' =
      studWords.length === 0
        ? 'missed'
        : matchesExpectedError(studentNorm, originalNorm, { ...err, alternatives }, category);

    const item: EditingErrorEvaluation = {
      id: err.id,
      incorrectFragment: err.incorrectFragment,
      correctFragment: err.correctFragment,
      errorType: err.errorType || category,
      category,
      points: pts,
      alternatives,
      explanation: err.explanation || '',
      status,
    };

    if (status === 'fixed') {
      bucket.earnedPoints += pts;
      bucket.fixedCount += 1;
      fixedErrors.push(item);
    } else if (status === 'missed') {
      // Missed errors do NOT incur any penalty!
      bucket.missedCount += 1;
      missedErrors.push(item);
    } else {
      // Wrong fix deducts 1 point in that category (never double-counted!)
      bucket.wrongCount += 1;
      wrongFixes.push(item);
      const pKey = `wrong:${dedupKey}`;
      if (!penalizedFragments.has(pKey)) {
        penalizedFragments.add(pKey);
        bucket.penaltyPoints += 1;
      }
    }
  }

  // Detect unnecessary edits on words that were CLEAN (unchanged between original and corrected)
  // and NOT part of any expected error or alternative
  if (integrityOk && origWords.length > 0 && correctedNorm) {
    const correctedWordSet = new Set(tokenizeNormalizedWords(correctedNorm));
    const studWordSet = new Set(studWords);
    const seenOrig = new Set<string>();

    for (const w of origWords) {
      if (seenOrig.has(w) || w.length < 3) continue;
      seenOrig.add(w);
      const isCleanUnchanged = correctedWordSet.has(w) && !intentionallyChangedWords.has(w);
      if (isCleanUnchanged && !studWordSet.has(w)) {
        const pKey = `unnec:${w}`;
        if (!penalizedFragments.has(pKey)) {
          penalizedFragments.add(pKey);
          buckets.grammar.penaltyPoints += 1;
          unnecessaryEdits.push({
            fragment: w,
            reason: `უცვლელი, სწორი სიტყვა „${w}“ ამოღებულია ან ზედმეტად შეიცვალა.`,
            penalty: 1,
            category: 'grammar',
          });
        }
      }
    }
  }

  // Also check if admin-defined error points differ from default 8/2/6 (e.g. legacy 4-error Library item)
  const configuredGrammarPts = [...fixedErrors, ...missedErrors, ...wrongFixes]
    .filter((e) => e.category === 'grammar')
    .reduce((s, e) => s + e.points, 0);
  const configuredStylePts = [...fixedErrors, ...missedErrors, ...wrongFixes]
    .filter((e) => e.category === 'style')
    .reduce((s, e) => s + e.points, 0);
  const configuredPunctPts = [...fixedErrors, ...missedErrors, ...wrongFixes]
    .filter((e) => e.category === 'punctuation')
    .reduce((s, e) => s + e.points, 0);
  const totalConfigured = configuredGrammarPts + configuredStylePts + configuredPunctPts;

  // Keep category maxes faithful to 8 / 2 / 6 for 16-pt exam tasks; scale cap honestly if fewer errors configured
  const categoryScores: EditingCategoryScoreResult[] = EDITING_CATEGORY_DEFS.map((def) => {
    const b = buckets[def.key];
    const effectiveMax =
      totalConfigured > 0 && totalConfigured !== maxScoreCap
        ? def.key === 'grammar'
          ? configuredGrammarPts
          : def.key === 'style'
            ? configuredStylePts
            : configuredPunctPts
        : def.maxScore;
    const score = Math.max(0, Math.min(effectiveMax, Math.round((b.earnedPoints - b.penaltyPoints) * 10) / 10));
    return {
      key: def.key,
      label: def.label,
      maxScore: effectiveMax,
      earnedPoints: Math.round(b.earnedPoints * 10) / 10,
      penaltyPoints: Math.round(b.penaltyPoints * 10) / 10,
      score,
      fixedCount: b.fixedCount,
      missedCount: b.missedCount,
      wrongCount: b.wrongCount,
      totalCount: b.totalCount,
    };
  });

  const rawEarned = Math.round((buckets.grammar.earnedPoints + buckets.style.earnedPoints + buckets.punctuation.earnedPoints) * 10) / 10;
  const totalPenalty = Math.round((buckets.grammar.penaltyPoints + buckets.style.penaltyPoints + buckets.punctuation.penaltyPoints) * 10) / 10;
  const effectiveTotalMax = categoryScores.reduce((s, c) => s + c.maxScore, 0) || maxScoreCap;
  // Apply penalties globally (rawEarned - totalPenalty) so cross-category wrong edits
  // are never silently hidden by per-category zero clamping.
  const score = Math.max(
    0,
    Math.min(maxScoreCap, effectiveTotalMax, Math.round((rawEarned - totalPenalty) * 10) / 10)
  );
  const effectiveDisplayMax = Math.min(maxScoreCap, effectiveTotalMax);
  const percentage = effectiveDisplayMax > 0 ? Math.round((score / effectiveDisplayMax) * 100) : 0;

  const fixedCount = fixedErrors.length;
  const wrongCount = wrongFixes.length + unnecessaryEdits.length;
  const missedCount = missedErrors.length;
  const totalErrors = fixedErrors.length + wrongFixes.length + missedErrors.length;

  const weakMap = new Map<string, number>();
  for (const e of [...missedErrors, ...wrongFixes]) {
    const topic = e.errorType || e.category;
    weakMap.set(topic, (weakMap.get(topic) || 0) + 1);
  }
  const weakTopics = Array.from(weakMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([t]) => t);

  return {
    score,
    maxScore: effectiveDisplayMax,
    percentage,
    rawEarned,
    totalPenalty,
    totalErrors,
    fixedCount,
    wrongCount,
    missedCount,
    integrityOk,
    integrityNote,
    categoryScores,
    fixedErrors,
    missedErrors,
    wrongFixes,
    unnecessaryEdits,
    studentText: params.studentText.trim(),
    originalText: params.originalText,
    correctedText: params.correctedText,
    weakTopics,
  };
}

// ============================================================================
// 5. UNIFIED READING COMPREHENSION GRADER (12 PTS: 1 RIGHT, 0 WRONG, NO MINUS)
// ============================================================================

export function gradeComprehensionQuiz(
  questions: ComprehensionQuestionDef[],
  rawAnswers: Record<string, unknown>
): UnifiedCompResult {
  let score = 0;
  let maxScore = 0;
  let correctCount = 0;
  let wrongCount = 0;
  const weakMap = new Map<string, number>();

  const results: UnifiedCompResultItem[] = questions.map((q) => {
    const pts = Math.max(0, Number(q.points ?? 1) || 1);
    maxScore += pts;
    const correctIds = q.options.filter((o) => o.isCorrect).map((o) => String(o.id));
    const rawSel = rawAnswers[q.id];
    const selected = Array.isArray(rawSel) ? rawSel.map(String) : typeof rawSel === 'string' && rawSel ? [rawSel] : [];

    const selSet = new Set(selected);
    const corSet = new Set(correctIds);
    const isCorrect =
      corSet.size > 0 && selSet.size === corSet.size && [...corSet].every((cid) => selSet.has(cid));

    const earnedPoints = isCorrect ? pts : 0;
    score += earnedPoints;
    if (isCorrect) correctCount += 1;
    else {
      wrongCount += 1;
      if (q.skillTag) weakMap.set(q.skillTag, (weakMap.get(q.skillTag) || 0) + 1);
    }

    return {
      questionId: q.id,
      prompt: q.prompt,
      skillTag: q.skillTag,
      points: pts,
      earnedPoints,
      isCorrect,
      selectedOptionIds: selected,
      correctOptionIds: correctIds,
      explanation: q.explanation,
      sourceExcerpt: q.sourceExcerpt || '',
      options: q.options,
    };
  });

  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  const weakTopics = Array.from(weakMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([t]) => t);

  return {
    score,
    maxScore,
    percentage,
    correctCount,
    wrongCount,
    weakTopics,
    results,
  };
}
