import { GoogleGenAI } from '@google/genai';
import { db, getSetting } from './db.ts';

export interface PipoAction {
  label: string;
  route: 'home' | 'library' | 'practice' | 'exam' | 'about' | 'contact' | 'profile' | 'admin';
  workId?: string;
  chapterId?: string;
  componentKey?: string;
}

interface DetectedIntent {
  intent: string;
  actions: PipoAction[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectIntent(rawMessage: string): DetectedIntent {
  const norm = normalizeText(rawMessage);
  const actions: PipoAction[] = [];

  if (/(გამარჯ|სალამ|გაგიმარჯ|ჰაი|პიპოო|დილა მშვიდ|საღამო მშვიდ|gamarjob|salami|hai\b|rogor xar|ras shvebi)/.test(norm)) {
    return { intent: 'greeting', actions: [] };
  }
  if (/(მადლობ|გაიხარ|საუკეთესო ხარ|madlob|gaixar)/.test(norm)) {
    return { intent: 'thanks', actions: [] };
  }
  if (/(ნახვამდ|დროებით|აბა კარგ|მოგვიანებით|naxvamd|droebit)/.test(norm)) {
    return { intent: 'farewell', actions: [] };
  }
  if (/(აუდიო|mp3|მოვუსმინ|ჩანაწერ|audio)/.test(norm)) {
    actions.push({ label: 'სასწავლო მასალები', route: 'library' });
    return { intent: 'audio_help', actions };
  }
  if (/(მასალ|შინაარს|ნაწარმოებ|ლიტერატურ|თავი|masal|shinaars|nacarmoeb|tavi)/.test(norm)) {
    actions.push({ label: 'სასწავლო მასალები', route: 'library' });
    return { intent: 'materials_lookup', actions };
  }
  if (/(პრაქტიკ|სავარჯიშ|რედაქტირ|გრამატიკ|praktik|savarjish|redaktir|gramatik)/.test(norm)) {
    actions.push({ label: 'პრაქტიკა', route: 'practice' });
    return { intent: 'practice_help', actions };
  }
  if (/(გამოცდ|სიმულაცი|ტესტ|ქულა|gamocd|test)/.test(norm)) {
    actions.push({ label: 'გამოცდის სიმულაცია', route: 'exam' });
    return { intent: 'exam_help', actions };
  }
  if (/(კონტაქტ|დაკავშირ|მისამართ|მოგვწერ|kontakt|dakavshir)/.test(norm)) {
    actions.push({ label: 'კონტაქტი', route: 'contact' });
    return { intent: 'contact_help', actions };
  }
  if (/(ჩვენ შესახებ|ვინ ხართ|პლატფორმის შესახებ|about)/.test(norm)) {
    actions.push({ label: 'ჩვენ შესახებ', route: 'about' });
    return { intent: 'about_help', actions };
  }
  if (/(პროფილ|სტრეკ|კალენდარ|პროგრეს|გამოსვლ|profil|streak|kalendar)/.test(norm)) {
    actions.push({ label: 'ჩემი პროფილი', route: 'profile' });
    return { intent: 'profile_streak', actions };
  }
  if (/(პაროლ|ვერ შევდ|არ იტვირთ|არ მუშაობ|გაიჭედ|შეცდომ|ტექნიკურ|დახმარებ|parol|daxmareb)/.test(norm)) {
    return { intent: 'tech_support', actions: [] };
  }
  if (/(ეპითეტ|მეტაფორ|შედარებ|ჰიპერბოლ|ირონი|ალეგორი|სიმბოლ|თხზულებ|პუბლიცისტ|გრამატიკ)/.test(norm)) {
    return { intent: 'literary_concept', actions: [] };
  }
  return { intent: 'general', actions: [] };
}

function scoreMatch(queryNorm: string, tokens: string[], haystack: string): number {
  const hayNorm = normalizeText(haystack);
  if (!hayNorm) return 0;
  let score = 0;
  if (queryNorm.length >= 3 && hayNorm.includes(queryNorm)) score += 6;
  for (const tok of tokens) {
    if (tok.length < 2) continue;
    if (hayNorm.includes(tok)) {
      score += tok.length >= 5 ? 3 : 1.5;
    }
  }
  return score;
}

interface KnowledgeRow {
  id: string;
  title: string;
  question_patterns: string;
  answer: string;
  keywords: string;
  category_name: string | null;
  source_type: string | null;
}

function getActiveKnowledgeRows(): KnowledgeRow[] {
  return db
    .prepare(
      `SELECT k.id, k.title, k.question_patterns, k.answer, k.keywords,
              c.name as category_name, c.source_type
       FROM pipo_knowledge k
       LEFT JOIN pipo_categories c ON c.id = k.category_id
       WHERE k.is_active = 1`
    )
    .all() as unknown as KnowledgeRow[];
}

function splitPatterns(raw: string): string[] {
  return raw
    .split(/[,\n;|]+/)
    .map((part) => normalizeText(part))
    .filter((part) => part.length >= 2);
}

function expandQueryStems(norm: string): string[] {
  const baseTokens = norm.split(' ').filter((t) => t.length >= 2);
  const stems = new Set<string>(baseTokens);
  for (const tok of baseTokens) {
    if (tok.length >= 6) stems.add(tok.slice(0, 5));
    else if (tok.length >= 4) stems.add(tok.slice(0, 4));
  }
  return Array.from(stems);
}

function scoreKnowledgeEntry(messageNorm: string, tokens: string[], stems: string[], row: KnowledgeRow): number {
  let score = 0;
  const titleNorm = normalizeText(row.title);
  const keywordsNorm = normalizeText(row.keywords);
  const answerNorm = normalizeText(row.answer);
  const patterns = splitPatterns(row.question_patterns);

  // 1. Direct match against admin/pre-written question patterns
  for (const pat of patterns) {
    if (pat === messageNorm) {
      score += 24;
    } else if (messageNorm.length >= 3 && (messageNorm.includes(pat) || pat.includes(messageNorm))) {
      score += pat.length >= 5 ? 12 : 7;
    } else {
      const patTokens = pat.split(' ').filter((t) => t.length >= 3);
      if (patTokens.length > 0) {
        let patHits = 0;
        for (const pt of patTokens) {
          if (messageNorm.includes(pt)) patHits += 1;
        }
        if (patHits > 0) {
          score += patHits * 4.5;
        }
      }
    }
  }

  // 2. Title match
  if (titleNorm && messageNorm.length >= 3) {
    if (titleNorm === messageNorm) score += 20;
    else if (titleNorm.includes(messageNorm) || messageNorm.includes(titleNorm)) score += 10;
  }

  // 3. Token & Georgian/Latin stem matches across title, keywords, and patterns
  const patternsJoined = patterns.join(' ');
  const highValueHaystack = `${titleNorm} ${keywordsNorm} ${patternsJoined}`;
  for (const tok of tokens) {
    if (tok.length < 2) continue;
    if (keywordsNorm.includes(tok)) score += tok.length >= 5 ? 5 : 3;
    else if (titleNorm.includes(tok)) score += tok.length >= 5 ? 4.5 : 2.5;
    else if (patternsJoined.includes(tok)) score += 3;
    else if (answerNorm.includes(tok)) score += 1;
  }
  for (const stem of stems) {
    if (stem.length < 4) continue;
    if (highValueHaystack.includes(stem)) score += 2;
  }

  return score;
}

function getActionsForKnowledge(row: KnowledgeRow, detected: DetectedIntent): PipoAction[] {
  const combined = normalizeText(`${row.title} ${row.keywords} ${row.question_patterns}`);
  const out: PipoAction[] = [...detected.actions];
  if (/(მასალ|შინაარს|ნაწარმოებ|თავი|აუდიო|mp3)/.test(combined)) {
    out.push({ label: 'სასწავლო მასალები', route: 'library' });
  }
  if (/(გამოცდ|სიმულაცი|ტესტ)/.test(combined)) {
    out.push({ label: 'გამოცდის სიმულაცია', route: 'exam' });
  }
  if (/(პროფილ|სტრეკ|კალენდარ)/.test(combined)) {
    out.push({ label: 'ჩემი პროფილი', route: 'profile' });
  }
  if (/(პრაქტიკ|რედაქტ|სავარჯიშ)/.test(combined)) {
    out.push({ label: 'პრაქტიკა', route: 'practice' });
  }
  if (/(დახმარებ|ტექნიკურ|კონტაქტ|ადმინისტრაცი)/.test(combined)) {
    out.push({ label: 'კონტაქტი', route: 'contact' });
  }
  return out;
}

function dedupeActions(actions: PipoAction[]): PipoAction[] {
  const map = new Map<string, PipoAction>();
  for (const a of actions) {
    map.set(`${a.route}:${a.workId ?? ''}:${a.label}`, a);
  }
  return Array.from(map.values()).slice(0, 3);
}

function buildKnowledgeContext(message: string, historyText: string): {
  contextText: string;
  matchedWorkActions: PipoAction[];
  kRows: KnowledgeRow[];
} {
  const combinedNorm = normalizeText(`${message} ${historyText}`);
  const tokens = Array.from(new Set(combinedNorm.split(' ').filter((t) => t.length >= 2)));
  const kRows = getActiveKnowledgeRows();

  const rankedKnowledge = kRows
    .map((r) => ({
      row: r,
      score: scoreMatch(
        normalizeText(message),
        tokens,
        `${r.title} ${r.question_patterns} ${r.keywords} ${r.answer}`
      ),
    }))
    .sort((a, b) => b.score - a.score);

  const topKnowledge = rankedKnowledge
    .filter((x) => x.score > 0)
    .slice(0, 8)
    .map((x) => x.row);

  // Always include core PREPEX & conversation orientation even if zero keyword hit
  const kbList = topKnowledge.length > 0 ? topKnowledge : kRows.slice(0, 6);

  const convItems = kbList
    .filter((x) => x.source_type === 'conversation')
    .map((x) => `- [${x.title}] ${x.answer}`)
    .join('\n');
  const prepexItems = kbList
    .filter((x) => x.source_type === 'prepex')
    .map((x) => `- [${x.title}] ${x.answer}`)
    .join('\n');
  const studyKbItems = kbList
    .filter((x) => x.source_type === 'study')
    .map((x) => `- [${x.title}] ${x.answer}`)
    .join('\n');

  // Source C live study library (Works + Chapters + ChapterMaterials + Audio presence)
  const works = db
    .prepare('SELECT id, title, author, description FROM works WHERE is_published = 1 ORDER BY sort_order ASC, created_at ASC')
    .all() as Array<{ id: string; title: string; author: string; description: string }>;

  const chapters = db
    .prepare(
      `SELECT ch.id, ch.work_id, ch.title, ch.sort_order,
              (SELECT COUNT(*) FROM audio_files af WHERE af.chapter_id = ch.id) as has_audio
       FROM chapters ch
       ORDER BY ch.sort_order ASC`
    )
    .all() as Array<{ id: string; work_id: string; title: string; sort_order: number; has_audio: number }>;

  const matchedWorkActions: PipoAction[] = [];
  const libraryOverviewLines: string[] = [];
  const matchedMaterialSnippets: string[] = [];

  for (const w of works) {
    const wChapters = chapters.filter((c) => c.work_id === w.id);
    libraryOverviewLines.push(
      `- ნაწარმოები: „${w.title}“ (${w.author || 'ავტორი მითითებული არ არის'}) — თავები: ${
        wChapters.length > 0
          ? wChapters.map((c) => `${c.title}${c.has_audio ? ' [MP3]' : ''}`).join(', ')
          : 'ჯერ არ არის დამატებული'
      }`
    );

    const wScore = scoreMatch(normalizeText(message), tokens, `${w.title} ${w.author} ${w.description}`);
    if (wScore >= 3) {
      matchedWorkActions.push({
        label: `გახსენი: ${w.title}`,
        route: 'library',
        workId: w.id,
      });

      const matRows = db
        .prepare(
          `SELECT ch.id as chapter_id, ch.title as chapter_title, cm.title as comp_title, cm.content
           FROM chapter_materials cm
           JOIN chapters ch ON ch.id = cm.chapter_id
           WHERE ch.work_id = ? AND LENGTH(TRIM(cm.content)) > 0
           ORDER BY ch.sort_order ASC
           LIMIT 18`
        )
        .all(w.id) as Array<{
        chapter_id: string;
        chapter_title: string;
        comp_title: string;
        content: string;
      }>;

      for (const m of matRows) {
        const snippet = m.content.slice(0, 500);
        matchedMaterialSnippets.push(
          `[${w.title} · ${m.chapter_title} · ${m.comp_title}]: ${snippet}`
        );
      }
    }
  }

  const examDate = getSetting('exam_date', '');
  const examTitle = getSetting('exam_title', 'ეროვნული გამოცდები');

  const exams = db
    .prepare('SELECT id, title, description FROM exams WHERE is_published = 1 ORDER BY sort_order ASC')
    .all() as Array<{ id: string; title: string; description: string }>;

  const practiceModules = db
    .prepare('SELECT title, description FROM practice_modules WHERE is_published = 1 ORDER BY sort_order ASC')
    .all() as Array<{ title: string; description: string }>;

  const contextText = `
=== A. საუბრის ცოდნის ბაზა ===
${convItems || '(ზოგადი მეგობრული ქართული საუბარი)'}

=== B. PREPEX-ის ცოდნის ბაზა ===
${prepexItems || '(PREPEX პლატფორმის ძირითადი ნავიგაცია: მთავარი, პრაქტიკა, სასწავლო მასალები, გამოცდის სიმულაცია, ჩვენ შესახებ, კონტაქტი, ჩემი გვერდი.)'}
გამოცდის თარიღი: ${examDate ? `${examDate} (${examTitle})` : 'ჯერ არ არის გამოქვეყნებული'}
სასწავლო/პრაქტიკული მოდულები: ${practiceModules.map((p) => p.title).join('; ') || 'ჯერ არ არის დამატებული'}
გამოქვეყნებული გამოცდები: ${exams.map((e) => e.title).join('; ') || 'ჯერ არ არის დამატებული'}

=== C. სასწავლო ცოდნის ბაზა (ლექსიკონი და ადმინის ბიბლიოთეკა) ===
${studyKbItems ? studyKbItems + '\n' : ''}
PREPEX-ის ბიბლიოთეკაში არსებული ნაწარმოებები:
${libraryOverviewLines.join('\n') || '(ბიბლიოთეკაში ნაწარმოებები ჯერ არ არის დამატებული)'}

${matchedMaterialSnippets.length > 0 ? `შესაბამისი ამონარიდები ატვირთული მასალებიდან:\n${matchedMaterialSnippets.slice(0, 12).join('\n\n')}` : ''}
`.trim();

  return { contextText, matchedWorkActions: matchedWorkActions.slice(0, 2), kRows };
}

function buildDirectKnowledgeReply(params: {
  message: string;
  userName?: string | null;
  detected: DetectedIntent;
  kRows: KnowledgeRow[];
  matchedWorkActions: PipoAction[];
}): {
  reply: string;
  intent: string;
  actions: PipoAction[];
  source: 'knowledge' | 'library' | 'fallback';
} {
  const msgNorm = normalizeText(params.message);
  const tokens = Array.from(new Set(msgNorm.split(' ').filter((t) => t.length >= 2)));
  const stems = expandQueryStems(msgNorm);

  // 1. Score all active rows in pipo_knowledge (pre-written Q&A preserved from DB)
  const scored = params.kRows
    .map((row) => ({
      row,
      score: scoreKnowledgeEntry(msgNorm, tokens, stems, row),
    }))
    .sort((a, b) => b.score - a.score);

  const best = scored[0];

  // If user specifically asks about a published work in the library, prefer answering with that work if stronger
  if (params.matchedWorkActions.length > 0 && (!best || best.score < 10)) {
    const workTitles = params.matchedWorkActions.map((a) => a.label.replace(/^გახსენი:\s*/, ''));
    const workRows = db
      .prepare('SELECT id, title, author, description FROM works WHERE is_published = 1')
      .all() as Array<{ id: string; title: string; author: string; description: string }>;
    const matched = workRows.filter((w) => workTitles.includes(w.title));
    if (matched.length > 0) {
      const w = matched[0];
      const chCount = (
        db.prepare('SELECT COUNT(*) as c FROM chapters WHERE work_id = ?').get(w.id) as { c: number }
      ).c;
      return {
        reply: `PREPEX-ის ბიბლიოთეკაში მოიძებნა ნაწარმოები „${w.title}“${w.author ? ` (${w.author})` : ''} — ${chCount} თავით.${
          w.description ? `\n\n${w.description}` : ''
        }\n\nქვემოთ ღილაკით შეგიძლია პირდაპირ გახსნა სასწავლო მასალა.`,
        intent: params.detected.intent === 'general' ? 'materials_lookup' : params.detected.intent,
        actions: dedupeActions([...params.matchedWorkActions, ...params.detected.actions]),
        source: 'library',
      };
    }
  }

  // Direct match to existing pre-written Q&A entry
  if (best && best.score >= 3.5) {
    let reply = best.row.answer.trim();
    if (params.userName && params.detected.intent === 'greeting' && !reply.includes(params.userName)) {
      reply = reply.replace(/^გამარჯობა!?/, `გამარჯობა, ${params.userName}!`);
    }
    return {
      reply,
      intent: params.detected.intent,
      actions: dedupeActions([...params.matchedWorkActions, ...getActionsForKnowledge(best.row, params.detected)]),
      source: 'knowledge',
    };
  }

  // 2. Intent-specific live DB answers (exam date, practice modules, contact, about)
  if (/(თარიღ|როდის|როდისაა|ეროვნული გამოცდ)/.test(msgNorm)) {
    const examDate = getSetting('exam_date', '');
    const examTitle = getSetting('exam_title', 'ეროვნული გამოცდები');
    if (examDate) {
      return {
        reply: `${examTitle}-ის მითითებული თარიღია: ${examDate}. შეგიძლია მოემზადო სასწავლო მასალებითა და გამოცდის სიმულაციით.`,
        intent: 'exam_help',
        actions: dedupeActions([
          { label: 'გამოცდის სიმულაცია', route: 'exam' },
          { label: 'სასწავლო მასალები', route: 'library' },
        ]),
        source: 'library',
      };
    }
  }

  if (params.detected.intent === 'practice_help') {
    const mods = db
      .prepare('SELECT title FROM practice_modules WHERE is_published = 1 ORDER BY sort_order ASC LIMIT 6')
      .all() as Array<{ title: string }>;
    const listText = mods.length > 0 ? `\n\nხელმისაწვდომი მოდულები: ${mods.map((m) => `„${m.title}“`).join(', ')}.` : '';
    return {
      reply: `პრაქტიკული სავარჯიშოებისთვის გადადი განყოფილებაში „პრაქტიკა“.${listText}`,
      intent: 'practice_help',
      actions: dedupeActions([{ label: 'პრაქტიკა', route: 'practice' }]),
      source: 'library',
    };
  }

  if (params.detected.intent === 'contact_help') {
    return {
      reply: 'ჩვენთან დასაკავშირებლად გადადი განყოფილებაში „კონტაქტი“ ან მოგვწერე ელფოსტაზე: infoprepex@gmail.com.',
      intent: 'contact_help',
      actions: dedupeActions([{ label: 'კონტაქტი', route: 'contact' }]),
      source: 'library',
    };
  }

  if (params.detected.intent === 'about_help') {
    return {
      reply: 'PREPEX არის ქართული ენისა და ლიტერატურის საგანმანათლებლო პლატფორმა აბიტურიენტებისთვის — სასწავლო მასალებით, აუდიოწიგნებით, პრაქტიკით და გამოცდის სიმულაციებით.',
      intent: 'about_help',
      actions: dedupeActions([{ label: 'ჩვენ შესახებ', route: 'about' }]),
      source: 'library',
    };
  }

  // Fallback by detected intent matching category rows directly
  const intentFallbackMap: Record<string, string[]> = {
    greeting: ['მისალმება'],
    thanks: ['მადლობა'],
    farewell: ['დამშვიდობება'],
    audio_help: ['აუდიო', 'mp3'],
    materials_lookup: ['სასწავლო მასალების'],
    exam_help: ['გამოცდის სიმულაცია'],
    profile_streak: ['სტრეკი'],
    tech_support: ['ტექნიკური დახმარება'],
    literary_concept: ['მხატვრული ხერხები'],
  };
  const fallbackHints = intentFallbackMap[params.detected.intent] || [];
  for (const hint of fallbackHints) {
    const found = params.kRows.find((r) => normalizeText(r.title).includes(normalizeText(hint)));
    if (found) {
      return {
        reply: found.answer.trim(),
        intent: params.detected.intent,
        actions: dedupeActions([...params.matchedWorkActions, ...getActionsForKnowledge(found, params.detected)]),
        source: 'knowledge',
      };
    }
  }

  // 3. Friendly fallback listing real available pre-written topics
  const sampleTitles = params.kRows
    .filter((r) => r.source_type === 'prepex' || r.source_type === 'study')
    .slice(0, 5)
    .map((r) => `• ${r.title}`)
    .join('\n');

  return {
    reply: `ამ კითხვაზე ზუსტი პასუხი ჯერ ვერ მოვძებნე ჩემს ბაზაში. სცადე კითხვის სხვაგვარად დასმა ან აირჩიე ერთ-ერთი თემა:\n${
      sampleTitles || '• სასწავლო მასალები\n• აუდიომასალების მოსმენა\n• გამოცდის სიმულაცია\n• მხატვრული ხერხები'
    }`,
    intent: params.detected.intent,
    actions: dedupeActions([
      { label: 'სასწავლო მასალები', route: 'library' },
      { label: 'გამოცდის სიმულაცია', route: 'exam' },
      { label: 'კონტაქტი', route: 'contact' },
    ]),
    source: 'fallback',
  };
}

export async function generatePipoReply(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  userName?: string | null;
}): Promise<{
  reply: string;
  intent: string;
  actions: PipoAction[];
  source: 'ai' | 'knowledge' | 'library' | 'fallback';
}> {
  const recentHistory = params.history.slice(-10);
  const historyText = recentHistory
    .filter((h) => h.role === 'user')
    .slice(-3)
    .map((h) => h.content)
    .join(' ');

  const detected = detectIntent(params.message);
  const { contextText, matchedWorkActions, kRows } = buildKnowledgeContext(params.message, historyText);

  const ai = getGeminiClient();
  if (ai) {
    try {
      const pipoStyle = getSetting(
        'pipo_style',
        'მეგობრული, მხარდამჭერი, გასაგები და აკადემიურად ზუსტი ქართული'
      );
      const pipoInstructions = getSetting(
        'pipo_instructions',
        'შენ ხარ PIPO — PREPEX-ის AI ვირტუალური ასისტენტი ქართული ენისა და ლიტერატურის მიმართულებით.'
      );

      const systemInstruction = `${pipoInstructions}

საუბრის სტილი: ${pipoStyle}.
${params.userName ? `მომხმარებლის სახელი: ${params.userName}.` : 'მომხმარებელი სტუმრის რეჟიმშია.'}

მთავარი წესები:
1. უპასუხე ყოველთვის ბუნებრივ, მეგობრულ და გამართულ ქართულ ენაზე (მაშინაც კი, თუ მომხმარებელი ლათინური ასოებით წერს, მაგ. "gamarjoba", "rogor xar", "sad aris masalebi", "madloba").
2. გაითვალისწინე წინა საუბრის კონტექსტი — არ მოითხოვო მომხმარებლისგან იმის გამეორება, რაც უკვე ითქვა.
3. კონკრეტულ ნაწარმოებებზე ან თავებზე პასუხისას დაეყრდენი ქვემოთ მოცემულ PREPEX-ის ბაზას. არ მოიგონო ციტატები, თავები ან ფაქტები, რომლებიც წყაროში არ არის.
4. თუ კითხვა ტექნიკურ პრობლემას ეხება, ჯერ დააზუსტე დეტალი, შემდეგ შესთავაზე პრაქტიკული ნაბიჯები და საჭიროების შემთხვევაში ადმინისტრაციასთან დაკავშირება.
5. თუ პასუხი ზუსტად არ იცი ან ინფორმაცია არ გაქვს, თქვი გულწრფელად და ნუ გამოიგონებ.
6. პასუხი იყოს მოწესრიგებული, ლაკონიური და ადვილად წასაკითხი.

${contextText}`;

      const inputBlocks = [
        ...recentHistory.map((h) =>
          h.role === 'user'
            ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: h.content }] }
            : { type: 'model_output' as const, content: [{ type: 'text' as const, text: h.content }] }
        ),
        { type: 'user_input' as const, content: [{ type: 'text' as const, text: params.message }] },
      ];

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputBlocks,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const reply = (interaction.output_text ?? '').trim();
      if (reply) {
        return {
          reply,
          intent: detected.intent,
          actions: dedupeActions([...matchedWorkActions, ...detected.actions]),
          source: 'ai',
        };
      }
    } catch (err) {
      console.warn('PIPO AI unavailable, falling back to knowledge base:', err instanceof Error ? err.message : 'unknown error');
    }
  }

  return buildDirectKnowledgeReply({
    message: params.message,
    userName: params.userName,
    detected,
    kRows,
    matchedWorkActions,
  });
}
