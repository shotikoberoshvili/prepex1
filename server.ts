import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import type { Request, Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  AUDIO_DIR,
  COVERS_DIR,
  COMPONENT_DEFS,
  computeStreaks,
  db,
  ensureChapterMaterials,
  getSetting,
  newId,
  nowIso,
  recordDailyActivity,
  setSetting,
  todayDateStr,
} from './server/db.ts';
import {
  clearSessionCookie,
  createSession,
  DESIGNATED_ADMIN_EMAIL,
  getUserById,
  hashPassword,
  optionalAuth,
  requireAdmin,
  requireAuth,
  revokeSession,
  setSessionCookie,
  verifyPassword,
} from './server/auth.ts';
import type { AuthedRequest } from './server/auth.ts';
import { generatePipoReply } from './server/pipo.ts';
import { createStudyItemsRouter } from './server/studyItems.ts';
import { createSimulationsRouter } from './server/simulations.ts';
import { createCurriculumRouter } from './server/curriculum.ts';
import { sendContactNotificationEmail } from './server/mailer.ts';
import {
  ensureInitialNeonSeed,
  flushNeonSync,
  getNeonSyncStatus,
  isNeonConfigured,
  runUniqueIndexVerificationNow,
  scheduleNeonSync,
  syncNowToNeon,
} from './server/neonPersistence.ts';
import { listLocalBackups, runFullNeonMigration, verifyNeonParity } from './server/neonMigrate.ts';

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '4mb' }));

// Automatically persist snapshots & uploaded files to Neon PostgreSQL after successful mutations
app.use((req, res, next) => {
  if (
    req.path.startsWith('/api/') &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())
  ) {
    res.on('finish', () => {
      if (res.statusCode < 400) {
        scheduleNeonSync();
      }
    });
  }
  next();
});

// Safe file helper preventing path traversal
function safeFilePath(baseDir: string, filename: string): string | null {
  const cleanName = path.basename(filename);
  const resolved = path.resolve(baseDir, cleanName);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

// Multer storage for MP3 audio
const audioStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, AUDIO_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() === '.mp3' ? '.mp3' : '.mp3';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const uploadAudio = multer({
  storage: audioStorage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB technical server limit
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const okMime = ['audio/mpeg', 'audio/mp3', 'audio/x-mpeg', 'application/octet-stream'].includes(
      file.mimetype
    );
    if (ext === '.mp3' && okMime) {
      cb(null, true);
    } else {
      cb(new Error('დაშვებულია მხოლოდ MP3 აუდიოფაილის ატვირთვა.'));
    }
  },
});

// Multer storage for cover photos
const coverStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, COVERS_DIR),
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'].includes(rawExt) ? rawExt : '.jpg';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const uploadCover = multer({
  storage: coverStorage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const okMime = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(file.mimetype);
    if (okMime) {
      cb(null, true);
    } else {
      cb(new Error('დაშვებულია JPG, PNG, WEBP, GIF ან AVIF ფორმატის ფოტო.'));
    }
  },
});

// Serve uploaded cover images safely
app.get('/api/covers/:filename', (req: Request, res: Response) => {
  const filePath = safeFilePath(COVERS_DIR, String(req.params.filename || ''));
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).end();
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.avif': 'image/avif',
  };
  res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  fs.createReadStream(filePath).pipe(res);
});

// Mount structured study materials router (Editing, Terminology, Text Comprehension)
app.use(createStudyItemsRouter());
app.use(createSimulationsRouter());
app.use(createCurriculumRouter());

// Stream uploaded MP3 with HTTP Range support for seeking
app.get('/api/audio/:id/stream', requireAuth, (req: Request, res: Response) => {
  const row = db
    .prepare('SELECT filename, mime_type, original_name FROM audio_files WHERE id = ?')
    .get(String(req.params.id)) as
    | { filename: string; mime_type: string; original_name: string }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'აუდიოფაილი ვერ მოიძებნა.' });
    return;
  }
  const filePath = safeFilePath(AUDIO_DIR, row.filename);
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'აუდიოფაილი დისკზე ვერ მოიძებნა.' });
    return;
  }

  const stat = fs.statSync(filePath);
  const totalSize = stat.size;
  const range = req.headers.range;

  res.setHeader('Content-Type', 'audio/mpeg');
  res.setHeader('Accept-Ranges', 'bytes');

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
      return;
    }
    const start = match[1] ? Number.parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(Number.parseInt(match[2], 10), totalSize - 1) : totalSize - 1;
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalSize) {
      res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
      return;
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
    res.setHeader('Content-Length', String(end - start + 1));
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.setHeader('Content-Length', String(totalSize));
    fs.createReadStream(filePath).pipe(res);
  }
});

// =========================================================================
// AUTH & ADMIN BOOTSTRAP
// =========================================================================

const registerSchema = z.object({
  firstName: z.string().trim().min(1, 'შეიყვანეთ სახელი.').max(80),
  lastName: z.string().trim().min(1, 'შეიყვანეთ გვარი.').max(80),
  email: z.string().trim().email('შეიყვანეთ სწორი ელფოსტა.').max(160),
  password: z.string().min(6, 'პაროლი უნდა შეიცავდეს მინიმუმ 6 სიმბოლოს.').max(128),
  targetYear: z.number().int().min(2025).max(2035).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('შეიყვანეთ სწორი ელფოსტა.'),
  password: z.string().min(1, 'შეიყვანეთ პაროლი.'),
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'არასწორი მონაცემები.' });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'ამ ელფოსტით ანგარიში უკვე არსებობს.' });
    return;
  }

  const userId = newId();
  const ts = nowIso();
  db.prepare(
    "INSERT INTO users (id, email, password_hash, role, status, created_at, updated_at) VALUES (?, ?, ?, 'user', 'active', ?, ?)"
  ).run(userId, email, hashPassword(parsed.data.password), ts, ts);
  db.prepare(
    `INSERT INTO user_profiles (user_id, first_name, last_name, target_year, bio, updated_at)
     VALUES (?, ?, ?, ?, '', ?)`
  ).run(userId, parsed.data.firstName, parsed.data.lastName, parsed.data.targetYear ?? 2027, ts);

  const token = createSession(userId);
  setSessionCookie(res, token);
  res.status(201).json({ token, user: getUserById(userId) });
});

const authRateLimits = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(req: Request, bucket: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  if (authRateLimits.size > 1000) {
    for (const [k, v] of authRateLimits.entries()) {
      if (v.resetAt <= now) authRateLimits.delete(k);
    }
  }
  const forwarded = req.headers['x-forwarded-for'];
  const ip =
    (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : undefined) ||
    req.socket.remoteAddress ||
    'unknown';
  const key = `${bucket}:${ip}`;
  const entry = authRateLimits.get(key);
  if (!entry || entry.resetAt <= now) {
    authRateLimits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

app.post('/api/auth/login', (req: Request, res: Response) => {
  if (!checkAuthRateLimit(req, 'login', 15, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'ძალიან ბევრი მცდელობა. გთხოვთ, სცადოთ რამდენიმე წუთში.' });
    return;
  }
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'არასწორი მონაცემები.' });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const row = db
    .prepare('SELECT id, password_hash, role, status FROM users WHERE email = ?')
    .get(email) as { id: string; password_hash: string; role: string; status: string } | undefined;

  if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
    res.status(401).json({ error: 'ელფოსტა ან პაროლი არასწორია.' });
    return;
  }
  if (row.status === 'suspended') {
    res.status(403).json({ error: 'თქვენი ანგარიში დროებით შეჩერებულია. მიმართეთ ადმინისტრაციას.' });
    return;
  }

  const token = createSession(row.id);
  setSessionCookie(res, token);
  res.json({ token, user: getUserById(row.id) });
});

app.post('/api/auth/logout', optionalAuth, (req: AuthedRequest, res: Response) => {
  if (req.tokenHash) {
    revokeSession(req.tokenHash);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ user: req.user });
});

// Password reset request + confirmation
app.post('/api/auth/request-reset', (req: Request, res: Response) => {
  if (!checkAuthRateLimit(req, 'reset_req', 8, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'ძალიან ბევრი მოთხოვნა. გთხოვთ, სცადოთ მოგვიანებით.' });
    return;
  }
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email) {
    res.status(400).json({ error: 'შეიყვანეთ ელფოსტა.' });
    return;
  }
  const user = db.prepare('SELECT id, role FROM users WHERE email = ?').get(email) as
    | { id: string; role: string }
    | undefined;
  if (!user) {
    res.json({
      ok: true,
      message: 'თუ ეს ელფოსტა რეგისტრირებულია, აღდგენის ინსტრუქცია მომზადდა.',
    });
    return;
  }
  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  db.prepare(
    'INSERT INTO password_resets (id, user_id, code_hash, expires_at, used_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)'
  ).run(newId(), user.id, codeHash, expires, nowIso());

  // Never expose reset codes for admin accounts or in production responses
  if (user.role === 'admin' || email === DESIGNATED_ADMIN_EMAIL || isProd) {
    res.json({
      ok: true,
      message: 'თუ ეს ელფოსტა რეგისტრირებულია, აღდგენის ინსტრუქცია მომზადდა.',
    });
    return;
  }

  res.json({
    ok: true,
    message:
      'აღდგენის კოდი გენერირებულია (ელფოსტის სერვერის არარსებობის გამო ნაჩვენებია აქ 15 წუთით).',
    previewResetCode: code,
  });
});

app.post('/api/auth/confirm-reset', (req: Request, res: Response) => {
  if (!checkAuthRateLimit(req, 'reset_confirm', 10, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'ძალიან ბევრი მცდელობა. გთხოვთ, სცადოთ მოგვიანებით.' });
    return;
  }
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!email || !code || newPassword.length < 6) {
    res.status(400).json({ error: 'შეავსეთ ელფოსტა, კოდი და ახალი პაროლი (მინ. 6 სიმბოლო).' });
    return;
  }
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as
    | { id: string }
    | undefined;
  if (!user) {
    res.status(400).json({ error: 'არასწორი ელფოსტა ან აღდგენის კოდი.' });
    return;
  }
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  const reset = db
    .prepare(
      'SELECT id, expires_at, used_at FROM password_resets WHERE user_id = ? AND code_hash = ? ORDER BY created_at DESC LIMIT 1'
    )
    .get(user.id, codeHash) as
    | { id: string; expires_at: string; used_at: string | null }
    | undefined;

  if (!reset || reset.used_at || new Date(reset.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'აღდგენის კოდი არასწორია ან ვადა გაუვიდა.' });
    return;
  }

  const ts = nowIso();
  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    hashPassword(newPassword),
    ts,
    user.id
  );
  db.prepare('UPDATE password_resets SET used_at = ? WHERE id = ?').run(ts, reset.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);

  res.json({ ok: true, message: 'პაროლი წარმატებით შეიცვალა. ახლა შეგიძლიათ შეხვიდეთ.' });
});

app.put('/api/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    targetYear: z.number().int().min(2025).max(2035).optional(),
    bio: z.string().trim().max(400).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'შეამოწმეთ პროფილის ველები.' });
    return;
  }
  const ts = nowIso();
  db.prepare(
    `UPDATE user_profiles
     SET first_name = ?, last_name = ?, target_year = ?, bio = ?, updated_at = ?
     WHERE user_id = ?`
  ).run(
    parsed.data.firstName,
    parsed.data.lastName,
    parsed.data.targetYear ?? req.user!.targetYear,
    parsed.data.bio ?? req.user!.bio,
    ts,
    req.user!.id
  );
  res.json({ user: getUserById(req.user!.id) });
});

// =========================================================================
// SETTINGS & DASHBOARD
// =========================================================================

app.get('/api/settings', (_req: Request, res: Response) => {
  res.json({
    examDate: getSetting('exam_date', '2027-07-05'),
    examTitle: getSetting('exam_title', 'ეროვნული გამოცდები — ქართული ენა და ლიტერატურა'),
  });
});

app.put('/api/admin/settings', requireAdmin, (req: AuthedRequest, res: Response) => {
  if (typeof req.body?.examDate === 'string') {
    const trimmed = req.body.examDate.trim();
    if (trimmed === '') {
      setSetting('exam_date', '');
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      setSetting('exam_date', trimmed);
    }
  }
  const examTitle = typeof req.body?.examTitle === 'string' ? req.body.examTitle.trim() : '';
  if (examTitle) {
    setSetting('exam_title', examTitle.slice(0, 160));
  }
  res.json({
    examDate: getSetting('exam_date', '2027-07-05'),
    examTitle: getSetting('exam_title', 'ეროვნული გამოცდები — ქართული ენა და ლიტერატურა'),
  });
});

app.get('/api/dashboard', optionalAuth, (req: AuthedRequest, res: Response) => {
  const examDate = getSetting('exam_date', '2027-07-05');
  const examTitle = getSetting('exam_title', 'ეროვნული გამოცდები — ქართული ენა და ლიტერატურა');

  let daysLeft: number | null = null;
  if (examDate && /^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
    const targetMs = new Date(`${examDate}T09:00:00+04:00`).getTime();
    if (!Number.isNaN(targetMs)) {
      daysLeft = Math.max(0, Math.ceil((targetMs - Date.now()) / 86400000));
    }
  }

  const worksCount = (db.prepare('SELECT COUNT(*) as c FROM works WHERE is_published = 1').get() as { c: number }).c;
  const chaptersCount = (db.prepare('SELECT COUNT(*) as c FROM chapters').get() as { c: number }).c;
  const examsCount = (db.prepare('SELECT COUNT(*) as c FROM exams WHERE is_published = 1').get() as { c: number }).c;
  const audioCount = (db.prepare('SELECT COUNT(*) as c FROM audio_files').get() as { c: number }).c;
  const totalComponents = (
    db.prepare('SELECT COUNT(*) as c FROM chapter_materials WHERE LENGTH(TRIM(content)) > 0').get() as {
      c: number;
    }
  ).c;

  let currentStreak = 0;
  let bestStreak = 0;
  let activeDaysCount = 0;
  let todayActions = 0;
  let completedComponents = 0;
  let attemptsCount = 0;
  let averagePercentage = 0;
  let calendarDays: Array<{ date: string; actionCount: number; actionsSummary: string[] }> = [];
  let recentAttempts: Array<Record<string, unknown>> = [];
  let lastOpened: Record<string, unknown> | null = null;

  if (req.user) {
    const actRows = db
      .prepare(
        'SELECT activity_date, action_count, actions_summary FROM daily_activity WHERE user_id = ? ORDER BY activity_date DESC LIMIT 120'
      )
      .all(req.user.id) as Array<{
      activity_date: string;
      action_count: number;
      actions_summary: string;
    }>;

    calendarDays = actRows.map((r) => {
      let summary: string[] = [];
      try {
        const parsed = JSON.parse(r.actions_summary);
        if (Array.isArray(parsed)) summary = parsed;
      } catch {
        summary = [];
      }
      return {
        date: r.activity_date,
        actionCount: r.action_count,
        actionsSummary: summary,
      };
    });

    const streaks = computeStreaks(actRows.map((r) => r.activity_date));
    currentStreak = streaks.currentStreak;
    bestStreak = streaks.bestStreak;
    activeDaysCount = actRows.length;
    todayActions = calendarDays.find((d) => d.date === todayDateStr())?.actionCount ?? 0;

    completedComponents = (
      db.prepare('SELECT COUNT(*) as c FROM user_progress WHERE user_id = ?').get(req.user.id) as {
        c: number;
      }
    ).c;

    const attStats = db
      .prepare('SELECT COUNT(*) as c, AVG(percentage) as avg_p FROM exam_attempts WHERE user_id = ?')
      .get(req.user.id) as { c: number; avg_p: number | null };
    attemptsCount = attStats.c;
    averagePercentage = attStats.avg_p ? Math.round(attStats.avg_p) : 0;

    const attRows = db
      .prepare(
        `SELECT a.id, a.exam_id, e.title as exam_title, a.score, a.max_score,
                a.correct_count, a.incorrect_count, a.pending_count, a.percentage,
                a.time_spent_sec, a.completed_at
         FROM exam_attempts a
         JOIN exams e ON e.id = a.exam_id
         WHERE a.user_id = ?
         ORDER BY a.completed_at DESC
         LIMIT 10`
      )
      .all(req.user.id) as Array<Record<string, unknown>>;

    recentAttempts = attRows.map((r) => ({
      id: r.id,
      examId: r.exam_id,
      examTitle: r.exam_title,
      score: r.score,
      maxScore: r.max_score,
      correctCount: r.correct_count,
      incorrectCount: r.incorrect_count,
      pendingCount: r.pending_count,
      percentage: r.percentage,
      timeSpentSec: r.time_spent_sec,
      completedAt: r.completed_at,
      disclaimer:
        'ეს არის PREPEX-ის სიმულაციური შეფასება და არ წარმოადგენს ოფიციალურ ეროვნული გამოცდის ქულას.',
    }));

    if (req.user.lastChapterId) {
      const chRow = db
        .prepare(
          `SELECT ch.id as chapter_id, ch.title as chapter_title, w.id as work_id, w.title as work_title
           FROM chapters ch
           JOIN works w ON w.id = ch.work_id
           WHERE ch.id = ?`
        )
        .get(req.user.lastChapterId) as
        | { chapter_id: string; chapter_title: string; work_id: string; work_title: string }
        | undefined;
      if (chRow) {
        lastOpened = {
          workId: chRow.work_id,
          workTitle: chRow.work_title,
          chapterId: chRow.chapter_id,
          chapterTitle: chRow.chapter_title,
          componentKey: req.user.lastComponentKey || 'short_summary',
        };
      }
    }
  }

  res.json({
    examDate,
    examTitle,
    daysLeft,
    worksCount,
    chaptersCount,
    examsCount,
    audioCount,
    currentStreak,
    bestStreak,
    activeDaysCount,
    todayActions,
    completedComponents,
    totalComponents,
    attemptsCount,
    averagePercentage,
    recentActivities: calendarDays.slice(0, 7),
    calendarDays,
    recentAttempts,
    lastOpened,
  });
});

// =========================================================================
// WORKS & CHAPTERS & 9 MATERIALS & AUDIO
// =========================================================================

app.get('/api/works', requireAuth, (req: AuthedRequest, res: Response) => {
  const includeAll = req.user?.role === 'admin' && req.query.all === '1';
  const rows = db
    .prepare(
      `SELECT w.id, w.title, w.author, w.description, w.cover_url, w.sort_order, w.is_published, w.updated_at,
              (SELECT COUNT(*) FROM chapters c WHERE c.work_id = w.id) as chapter_count,
              (SELECT COUNT(*) FROM audio_files af JOIN chapters c ON c.id = af.chapter_id WHERE c.work_id = w.id) as audio_count
       FROM works w
       ${includeAll ? '' : 'WHERE w.is_published = 1'}
       ORDER BY w.sort_order ASC, w.created_at ASC`
    )
    .all() as Array<Record<string, unknown>>;

  res.json({
    works: rows.map((r) => ({
      id: r.id,
      title: r.title,
      author: r.author,
      description: r.description,
      coverUrl: r.cover_url,
      sortOrder: r.sort_order,
      isPublished: Boolean(r.is_published),
      chapterCount: r.chapter_count,
      audioCount: r.audio_count,
      updatedAt: r.updated_at,
    })),
  });
});

app.get('/api/works/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const work = db
    .prepare(
      `SELECT w.id, w.title, w.author, w.description, w.cover_url, w.sort_order, w.is_published, w.updated_at
       FROM works w WHERE w.id = ?`
    )
    .get(String(req.params.id)) as Record<string, unknown> | undefined;

  if (!work || (!work.is_published && req.user?.role !== 'admin')) {
    res.status(404).json({ error: 'ნაწარმოები ვერ მოიძებნა.' });
    return;
  }

  const chapterRows = db
    .prepare(
      `SELECT ch.id, ch.work_id, ch.title, ch.sort_order, ch.updated_at,
              (SELECT COUNT(*) FROM audio_files af WHERE af.chapter_id = ch.id) as has_audio,
              (SELECT COUNT(*) FROM chapter_materials cm WHERE cm.chapter_id = ch.id AND LENGTH(TRIM(cm.content)) > 0) as filled_components
       FROM chapters ch
       WHERE ch.work_id = ?
       ORDER BY ch.sort_order ASC, ch.created_at ASC`
    )
    .all(String(work.id)) as Array<Record<string, unknown>>;

  const completedMap = new Map<string, number>();
  if (req.user) {
    const pRows = db
      .prepare(
        `SELECT up.chapter_id, COUNT(*) as c
         FROM user_progress up
         JOIN chapters ch ON ch.id = up.chapter_id
         WHERE up.user_id = ? AND ch.work_id = ?
         GROUP BY up.chapter_id`
      )
      .all(req.user.id, String(work.id)) as Array<{ chapter_id: string; c: number }>;
    for (const p of pRows) completedMap.set(p.chapter_id, p.c);
  }

  res.json({
    work: {
      id: work.id,
      title: work.title,
      author: work.author,
      description: work.description,
      coverUrl: work.cover_url,
      sortOrder: work.sort_order,
      isPublished: Boolean(work.is_published),
      chapterCount: chapterRows.length,
      audioCount: chapterRows.filter((c) => Number(c.has_audio) > 0).length,
      updatedAt: work.updated_at,
      chapters: chapterRows.map((c) => ({
        id: c.id,
        workId: c.work_id,
        title: c.title,
        sortOrder: c.sort_order,
        hasAudio: Number(c.has_audio) > 0,
        filledComponents: Number(c.filled_components),
        completedComponents: completedMap.get(String(c.id)) ?? 0,
        updatedAt: c.updated_at,
      })),
    },
  });
});

app.post('/api/admin/works', requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    title: z.string().trim().min(1, 'შეიყვანეთ ნაწარმოების სათაური.').max(200),
    author: z.string().trim().max(160).optional(),
    description: z.string().trim().max(2000).optional(),
    isPublished: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'არასწორი მონაცემები.' });
    return;
  }
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM works').get() as { m: number }).m;
  const id = newId();
  const ts = nowIso();
  db.prepare(
    `INSERT INTO works (id, title, author, description, cover_url, sort_order, is_published, created_at, updated_at)
     VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)`
  ).run(
    id,
    parsed.data.title,
    parsed.data.author ?? '',
    parsed.data.description ?? '',
    maxOrder + 1,
    parsed.data.isPublished === false ? 0 : 1,
    ts,
    ts
  );
  res.status(201).json({ id });
});

app.put('/api/admin/works/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const workId = String(req.params.id);
  const existing = db.prepare('SELECT id FROM works WHERE id = ?').get(workId);
  if (!existing) {
    res.status(404).json({ error: 'ნაწარმოები ვერ მოიძებნა.' });
    return;
  }
  const schema = z.object({
    title: z.string().trim().min(1).max(200),
    author: z.string().trim().max(160).optional(),
    description: z.string().trim().max(2000).optional(),
    isPublished: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'არასწორი მონაცემები.' });
    return;
  }
  db.prepare(
    'UPDATE works SET title = ?, author = ?, description = ?, is_published = ?, updated_at = ? WHERE id = ?'
  ).run(
    parsed.data.title,
    parsed.data.author ?? '',
    parsed.data.description ?? '',
    parsed.data.isPublished === false ? 0 : 1,
    nowIso(),
    workId
  );
  res.json({ ok: true });
});

app.post('/api/admin/works/reorder', requireAdmin, (req: AuthedRequest, res: Response) => {
  const ids = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(String) : [];
  const stmt = db.prepare('UPDATE works SET sort_order = ?, updated_at = ? WHERE id = ?');
  const ts = nowIso();
  ids.forEach((id: string, idx: number) => stmt.run(idx + 1, ts, id));
  res.json({ ok: true });
});

app.delete('/api/admin/works/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const workId = String(req.params.id);
  const work = db.prepare('SELECT cover_url FROM works WHERE id = ?').get(workId) as
    | { cover_url: string | null }
    | undefined;
  if (work?.cover_url) {
    const coverFile = safeFilePath(COVERS_DIR, work.cover_url.split('/').pop() || '');
    if (coverFile && fs.existsSync(coverFile)) fs.unlinkSync(coverFile);
  }
  const audios = db
    .prepare(
      'SELECT af.filename FROM audio_files af JOIN chapters ch ON ch.id = af.chapter_id WHERE ch.work_id = ?'
    )
    .all(workId) as Array<{ filename: string }>;
  for (const a of audios) {
    const audioFile = safeFilePath(AUDIO_DIR, a.filename);
    if (audioFile && fs.existsSync(audioFile)) fs.unlinkSync(audioFile);
  }
  db.prepare('DELETE FROM works WHERE id = ?').run(workId);
  res.json({ ok: true });
});

app.post('/api/admin/works/:id/cover', requireAdmin, (req: AuthedRequest, res: Response) => {
  uploadCover.single('cover')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'ფოტოს ატვირთვა ვერ მოხერხდა.' });
      return;
    }
    const workId = String(req.params.id);
    const work = db.prepare('SELECT cover_url FROM works WHERE id = ?').get(workId) as
      | { cover_url: string | null }
      | undefined;
    if (!work) {
      if (req.file) fs.unlinkSync(req.file.path);
      res.status(404).json({ error: 'ნაწარმოები ვერ მოიძებნა.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'აირჩიეთ ფოტო.' });
      return;
    }
    if (work.cover_url) {
      const oldFile = safeFilePath(COVERS_DIR, work.cover_url.split('/').pop() || '');
      if (oldFile && fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
    }
    const coverUrl = `/api/covers/${req.file.filename}`;
    db.prepare('UPDATE works SET cover_url = ?, updated_at = ? WHERE id = ?').run(
      coverUrl,
      nowIso(),
      workId
    );
    res.json({ coverUrl });
  });
});

app.delete('/api/admin/works/:id/cover', requireAdmin, (req: AuthedRequest, res: Response) => {
  const workId = String(req.params.id);
  const work = db.prepare('SELECT cover_url FROM works WHERE id = ?').get(workId) as
    | { cover_url: string | null }
    | undefined;
  if (work?.cover_url) {
    const oldFile = safeFilePath(COVERS_DIR, work.cover_url.split('/').pop() || '');
    if (oldFile && fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
  }
  db.prepare('UPDATE works SET cover_url = NULL, updated_at = ? WHERE id = ?').run(nowIso(), workId);
  res.json({ ok: true });
});

// Chapters CRUD
app.post('/api/admin/works/:workId/chapters', requireAdmin, (req: AuthedRequest, res: Response) => {
  const workId = String(req.params.workId);
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    res.status(400).json({ error: 'შეიყვანეთ თავის სათაური.' });
    return;
  }
  const work = db.prepare('SELECT id FROM works WHERE id = ?').get(workId);
  if (!work) {
    res.status(404).json({ error: 'ნაწარმოები ვერ მოიძებნა.' });
    return;
  }
  const maxOrder = (
    db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM chapters WHERE work_id = ?').get(workId) as {
      m: number;
    }
  ).m;
  const id = newId();
  const ts = nowIso();
  db.prepare(
    'INSERT INTO chapters (id, work_id, title, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, workId, title.slice(0, 200), maxOrder + 1, ts, ts);
  ensureChapterMaterials(id);
  res.status(201).json({ id });
});

app.put('/api/admin/chapters/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id);
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    res.status(400).json({ error: 'შეიყვანეთ თავის სათაური.' });
    return;
  }
  db.prepare('UPDATE chapters SET title = ?, updated_at = ? WHERE id = ?').run(
    title.slice(0, 200),
    nowIso(),
    id
  );
  res.json({ ok: true });
});

app.post('/api/admin/works/:workId/chapters/reorder', requireAdmin, (req: AuthedRequest, res: Response) => {
  const workId = String(req.params.workId);
  const ids = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(String) : [];
  const stmt = db.prepare('UPDATE chapters SET sort_order = ?, updated_at = ? WHERE id = ? AND work_id = ?');
  const ts = nowIso();
  ids.forEach((id: string, idx: number) => stmt.run(idx + 1, ts, id, workId));
  res.json({ ok: true });
});

app.delete('/api/admin/chapters/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id);
  const af = db.prepare('SELECT filename FROM audio_files WHERE chapter_id = ?').get(id) as
    | { filename: string }
    | undefined;
  if (af) {
    const filePath = safeFilePath(AUDIO_DIR, af.filename);
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  db.prepare('DELETE FROM chapters WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Get Chapter Detail with all 9 components & MP3 audio
app.get('/api/chapters/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const chId = String(req.params.id);
  const ch = db
    .prepare(
      `SELECT ch.id, ch.work_id, ch.title, ch.sort_order, w.title as work_title, w.author as work_author, w.is_published
       FROM chapters ch
       JOIN works w ON w.id = ch.work_id
       WHERE ch.id = ?`
    )
    .get(chId) as Record<string, unknown> | undefined;

  if (!ch || (!ch.is_published && req.user?.role !== 'admin')) {
    res.status(404).json({ error: 'თავი ვერ მოიძებნა.' });
    return;
  }

  ensureChapterMaterials(chId);

  const matRows = db
    .prepare('SELECT id, chapter_id, component_key, title, content, updated_at FROM chapter_materials WHERE chapter_id = ?')
    .all(chId) as Array<Record<string, unknown>>;

  const orderMap = new Map<string, number>(COMPONENT_DEFS.map((d, i) => [d.key, i]));
  matRows.sort((a, b) => (orderMap.get(String(a.component_key)) ?? 99) - (orderMap.get(String(b.component_key)) ?? 99));

  const completedSet = new Set<string>();
  if (req.user) {
    const pRows = db
      .prepare('SELECT component_key FROM user_progress WHERE user_id = ? AND chapter_id = ?')
      .all(req.user.id, chId) as Array<{ component_key: string }>;
    for (const p of pRows) completedSet.add(p.component_key);

    // Track last opened chapter
    db.prepare(
      'UPDATE user_profiles SET last_work_id = ?, last_chapter_id = ?, updated_at = ? WHERE user_id = ?'
    ).run(String(ch.work_id), chId, nowIso(), req.user.id);
  }

  const audioRow = db
    .prepare('SELECT id, chapter_id, original_name, mime_type, size_bytes, duration_sec, uploaded_at FROM audio_files WHERE chapter_id = ?')
    .get(chId) as Record<string, unknown> | undefined;

  let savedPositionSec = 0;
  if (audioRow && req.user) {
    const pos = db
      .prepare('SELECT position_sec FROM audio_positions WHERE user_id = ? AND audio_id = ?')
      .get(req.user.id, String(audioRow.id)) as { position_sec: number } | undefined;
    savedPositionSec = pos ? Number(pos.position_sec) : 0;
  }

  const allChapters = db
    .prepare('SELECT id, title, sort_order FROM chapters WHERE work_id = ? ORDER BY sort_order ASC, created_at ASC')
    .all(String(ch.work_id)) as Array<{ id: string; title: string; sort_order: number }>;

  const idx = allChapters.findIndex((c) => c.id === chId);
  const prevChapter = idx > 0 ? { id: allChapters[idx - 1].id, title: allChapters[idx - 1].title } : null;
  const nextChapter =
    idx >= 0 && idx < allChapters.length - 1
      ? { id: allChapters[idx + 1].id, title: allChapters[idx + 1].title }
      : null;

  res.json({
    chapter: {
      id: ch.id,
      workId: ch.work_id,
      workTitle: ch.work_title,
      workAuthor: ch.work_author,
      title: ch.title,
      sortOrder: ch.sort_order,
      materials: matRows.map((m) => ({
        id: m.id,
        chapterId: m.chapter_id,
        componentKey: m.component_key,
        title: m.title,
        content: m.content,
        updatedAt: m.updated_at,
        completed: completedSet.has(String(m.component_key)),
      })),
      audio: audioRow
        ? {
            id: audioRow.id,
            chapterId: audioRow.chapter_id,
            originalName: audioRow.original_name,
            mimeType: audioRow.mime_type,
            sizeBytes: audioRow.size_bytes,
            durationSec: audioRow.duration_sec,
            uploadedAt: audioRow.uploaded_at,
            streamUrl: `/api/audio/${audioRow.id}/stream`,
            savedPositionSec,
          }
        : null,
      prevChapter,
      nextChapter,
      allChapters: allChapters.map((c) => ({
        id: c.id,
        title: c.title,
        sortOrder: c.sort_order,
      })),
    },
  });
});

// Update one of the 9 independent components
app.put('/api/admin/chapters/:chapterId/materials/:componentKey', requireAdmin, (req: AuthedRequest, res: Response) => {
  const chapterId = String(req.params.chapterId);
  const componentKey = String(req.params.componentKey);
  const valid = COMPONENT_DEFS.find((d) => d.key === componentKey);
  if (!valid) {
    res.status(400).json({ error: 'უცნობი სასწავლო კომპონენტი.' });
    return;
  }
  const content = typeof req.body?.content === 'string' ? req.body.content : '';
  const title = typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim() : valid.title;
  ensureChapterMaterials(chapterId);
  db.prepare(
    'UPDATE chapter_materials SET title = ?, content = ?, updated_at = ? WHERE chapter_id = ? AND component_key = ?'
  ).run(title.slice(0, 200), content, nowIso(), chapterId, componentKey);
  res.json({ ok: true });
});

// Record real learning progress on a chapter component (updates streak!)
app.post('/api/chapters/:chapterId/complete', requireAuth, (req: AuthedRequest, res: Response) => {
  const chapterId = String(req.params.chapterId);
  const componentKey = typeof req.body?.componentKey === 'string' ? req.body.componentKey : '';
  const valid = COMPONENT_DEFS.find((d) => d.key === componentKey);
  if (!valid) {
    res.status(400).json({ error: 'უცნობი კომპონენტი.' });
    return;
  }
  const ch = db.prepare('SELECT id, work_id, title FROM chapters WHERE id = ?').get(chapterId) as
    | { id: string; work_id: string; title: string }
    | undefined;
  if (!ch) {
    res.status(404).json({ error: 'თავი ვერ მოიძებნა.' });
    return;
  }

  db.prepare(
    `INSERT OR IGNORE INTO user_progress (id, user_id, chapter_id, component_key, completed_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(newId(), req.user!.id, chapterId, componentKey, nowIso());

  db.prepare(
    'UPDATE user_profiles SET last_work_id = ?, last_chapter_id = ?, last_component_key = ?, updated_at = ? WHERE user_id = ?'
  ).run(ch.work_id, ch.id, componentKey, nowIso(), req.user!.id);

  recordDailyActivity(req.user!.id, `შესწავლილი: ${ch.title} — ${valid.title}`);
  res.json({ ok: true });
});

// MP3 upload / replace / delete / save position
app.post('/api/admin/chapters/:chapterId/audio', requireAdmin, (req: AuthedRequest, res: Response) => {
  uploadAudio.single('audio')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'MP3 ფაილის ატვირთვა ვერ მოხერხდა.' });
      return;
    }
    const chapterId = String(req.params.chapterId);
    const ch = db.prepare('SELECT id FROM chapters WHERE id = ?').get(chapterId);
    if (!ch) {
      if (req.file) fs.unlinkSync(req.file.path);
      res.status(404).json({ error: 'თავი ვერ მოიძებნა.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'აირჩიეთ MP3 ფაილი.' });
      return;
    }

    const old = db.prepare('SELECT id, filename FROM audio_files WHERE chapter_id = ?').get(chapterId) as
      | { id: string; filename: string }
      | undefined;
    if (old) {
      const oldPath = safeFilePath(AUDIO_DIR, old.filename);
      if (oldPath && fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      db.prepare('DELETE FROM audio_files WHERE id = ?').run(old.id);
    }

    const id = newId();
    const durationSec = Number(req.body?.durationSec) || 0;
    const ts = nowIso();
    db.prepare(
      `INSERT INTO audio_files (id, chapter_id, filename, original_name, mime_type, size_bytes, duration_sec, uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, chapterId, req.file.filename, req.file.originalname, 'audio/mpeg', req.file.size, durationSec, ts);

    res.status(201).json({
      audio: {
        id,
        chapterId,
        originalName: req.file.originalname,
        mimeType: 'audio/mpeg',
        sizeBytes: req.file.size,
        durationSec,
        uploadedAt: ts,
        streamUrl: `/api/audio/${id}/stream`,
        savedPositionSec: 0,
      },
    });
  });
});

app.delete('/api/admin/chapters/:chapterId/audio', requireAdmin, (req: AuthedRequest, res: Response) => {
  const chapterId = String(req.params.chapterId);
  const old = db.prepare('SELECT id, filename FROM audio_files WHERE chapter_id = ?').get(chapterId) as
    | { id: string; filename: string }
    | undefined;
  if (old) {
    const oldPath = safeFilePath(AUDIO_DIR, old.filename);
    if (oldPath && fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    db.prepare('DELETE FROM audio_files WHERE id = ?').run(old.id);
  }
  res.json({ ok: true });
});

app.put('/api/audio/:id/position', requireAuth, (req: AuthedRequest, res: Response) => {
  const audioId = String(req.params.id);
  const positionSec = Math.max(0, Number(req.body?.positionSec) || 0);
  const durationSec = Math.max(0, Number(req.body?.durationSec) || 0);

  db.prepare(
    `INSERT INTO audio_positions (user_id, audio_id, position_sec, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, audio_id) DO UPDATE SET position_sec = excluded.position_sec, updated_at = excluded.updated_at`
  ).run(req.user!.id, audioId, positionSec, nowIso());

  if (durationSec > 0) {
    db.prepare('UPDATE audio_files SET duration_sec = ? WHERE id = ? AND duration_sec = 0').run(
      durationSec,
      audioId
    );
  }

  if (positionSec >= 10) {
    recordDailyActivity(req.user!.id, 'აუდიოტექსტის მოსმენა');
  }
  res.json({ ok: true });
});

// =========================================================================
// EXAMS & QUESTIONS & SUBMISSIONS
// =========================================================================

app.get('/api/exams', requireAuth, (req: AuthedRequest, res: Response) => {
  const includeAll = req.user?.role === 'admin' && req.query.all === '1';
  const rows = db
    .prepare(
      `SELECT e.id, e.title, e.description, e.instructions, e.time_limit_minutes, e.is_published, e.sort_order, e.updated_at,
              (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) as question_count,
              (SELECT COALESCE(SUM(q.points), 0) FROM questions q WHERE q.exam_id = e.id) as total_points
       FROM exams e
       ${includeAll ? '' : 'WHERE e.is_published = 1'}
       ORDER BY e.sort_order ASC, e.created_at ASC`
    )
    .all() as Array<Record<string, unknown>>;

  res.json({
    exams: rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      instructions: r.instructions,
      timeLimitMinutes: Number(r.time_limit_minutes),
      isPublished: Boolean(r.is_published),
      sortOrder: Number(r.sort_order),
      questionCount: Number(r.question_count),
      totalPoints: Number(r.total_points),
      updatedAt: r.updated_at,
    })),
  });
});

app.get('/api/exams/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const examId = String(req.params.id);
  const forAdmin = req.user?.role === 'admin' && req.query.admin === '1';
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId) as Record<string, unknown> | undefined;
  if (!exam || (!exam.is_published && req.user?.role !== 'admin')) {
    res.status(404).json({ error: 'გამოცდა ვერ მოიძებნა.' });
    return;
  }
  const qRows = db
    .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC, created_at ASC')
    .all(examId) as Array<Record<string, unknown>>;

  const questions = qRows.map((q) => {
    const opts = db
      .prepare('SELECT id, question_id, label, is_correct, sort_order FROM answer_options WHERE question_id = ? ORDER BY sort_order ASC')
      .all(String(q.id)) as Array<Record<string, unknown>>;
    return {
      id: q.id,
      examId: q.exam_id,
      type: q.type,
      prompt: q.prompt,
      passage: q.passage,
      points: Number(q.points),
      sortOrder: Number(q.sort_order),
      ...(forAdmin
        ? {
            explanation: q.explanation,
            rubricKeywords: q.rubric_keywords,
            sampleAnswer: q.sample_answer,
          }
        : {}),
      options: opts.map((o) => ({
        id: o.id,
        questionId: o.question_id,
        label: o.label,
        sortOrder: Number(o.sort_order),
        ...(forAdmin ? { isCorrect: Boolean(o.is_correct) } : {}),
      })),
    };
  });

  res.json({
    exam: {
      id: exam.id,
      title: exam.title,
      description: exam.description,
      instructions: exam.instructions,
      timeLimitMinutes: Number(exam.time_limit_minutes),
      isPublished: Boolean(exam.is_published),
      sortOrder: Number(exam.sort_order),
      questionCount: questions.length,
      totalPoints: questions.reduce((sum, q) => sum + q.points, 0),
      updatedAt: exam.updated_at,
      questions,
    },
  });
});

app.post('/api/exams/:id/submit', requireAuth, (req: AuthedRequest, res: Response) => {
  const examId = String(req.params.id);
  const exam = db.prepare('SELECT id, title, is_published FROM exams WHERE id = ?').get(examId) as
    | { id: string; title: string; is_published: number }
    | undefined;
  if (!exam || (!exam.is_published && req.user?.role !== 'admin')) {
    res.status(404).json({ error: 'გამოცდა ვერ მოიძებნა.' });
    return;
  }

  const submittedMap = (req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {}) as Record<
    string,
    { selectedOptionIds?: string[]; openText?: string }
  >;
  const timeSpentSec = Math.max(0, Math.round(Number(req.body?.timeSpentSec) || 0));

  const qRows = db
    .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC, created_at ASC')
    .all(examId) as Array<Record<string, unknown>>;

  let score = 0;
  let maxScore = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let pendingCount = 0;

  const reviews: Array<Record<string, unknown>> = [];

  for (const q of qRows) {
    const qId = String(q.id);
    const qType = String(q.type);
    const qPoints = Number(q.points);
    maxScore += qPoints;

    const opts = db
      .prepare('SELECT id, question_id, label, is_correct, sort_order FROM answer_options WHERE question_id = ? ORDER BY sort_order ASC')
      .all(qId) as Array<{ id: string; question_id: string; label: string; is_correct: number; sort_order: number }>;

    const correctOptionIds = opts.filter((o) => o.is_correct === 1).map((o) => o.id);
    const ans = submittedMap[qId] || {};
    const selectedOptionIds = Array.isArray(ans.selectedOptionIds)
      ? ans.selectedOptionIds.map(String)
      : [];
    const openText = typeof ans.openText === 'string' ? ans.openText.trim() : '';

    let isCorrect: boolean | null = false;
    let earnedPoints = 0;
    let feedback = '';

    if (qType === 'open_ended') {
      const keywords = String(q.rubric_keywords || '')
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean);
      if (!openText) {
        isCorrect = false;
        earnedPoints = 0;
        incorrectCount += 1;
        feedback = 'პასუხი არ იყო ჩაწერილი.';
      } else if (keywords.length > 0) {
        const lower = openText.toLowerCase();
        const hits = keywords.filter((kw) => lower.includes(kw));
        const ratio = hits.length / Math.min(3, keywords.length);
        if (ratio >= 1) {
          isCorrect = true;
          earnedPoints = qPoints;
          correctCount += 1;
          feedback = 'საკვანძო ცნებები ზუსტად არის გამოყენებული (ავტომატური სასწავლო შეფასება).';
        } else if (ratio >= 0.5) {
          isCorrect = null;
          earnedPoints = Math.round(qPoints * 5) / 10;
          pendingCount += 1;
          feedback = 'პასუხი ნაწილობრივ შეიცავს საკვანძო ცნებებს. შეადარე ნიმუშ-პასუხს.';
        } else {
          isCorrect = null;
          earnedPoints = 0;
          pendingCount += 1;
          feedback = 'ღია ტიპის პასუხი შეადარე ქვემოთ მოცემულ ნიმუშსა და განმარტებას.';
        }
      } else {
        isCorrect = null;
        earnedPoints = 0;
        pendingCount += 1;
        feedback = 'ღია პასუხი საჭიროებს თვითშემოწმებას ნიმუშ-პასუხის მიხედვით.';
      }
    } else if (qType === 'multiple_choice') {
      const selSet = new Set(selectedOptionIds);
      const corSet = new Set(correctOptionIds);
      const exact = selSet.size === corSet.size && [...corSet].every((id) => selSet.has(id));
      if (exact && corSet.size > 0) {
        isCorrect = true;
        earnedPoints = qPoints;
        correctCount += 1;
        feedback = 'ყველა სწორი ვარიანტი ზუსტად არის მონიშნული.';
      } else {
        isCorrect = false;
        earnedPoints = 0;
        incorrectCount += 1;
        feedback = 'მონიშნული ვარიანტები სრულად არ ემთხვევა სწორ პასუხებს.';
      }
    } else {
      const picked = selectedOptionIds[0];
      if (picked && correctOptionIds.includes(picked)) {
        isCorrect = true;
        earnedPoints = qPoints;
        correctCount += 1;
        feedback = 'სწორი პასუხია.';
      } else {
        isCorrect = false;
        earnedPoints = 0;
        incorrectCount += 1;
        feedback = picked ? 'არჩეული პასუხი არასწორია.' : 'კითხვაზე პასუხი არ არის მონიშნული.';
      }
    }

    score += earnedPoints;
    reviews.push({
      questionId: qId,
      type: qType,
      prompt: q.prompt,
      passage: q.passage,
      points: qPoints,
      earnedPoints,
      isCorrect,
      selectedOptionIds,
      correctOptionIds,
      openText,
      sampleAnswer: q.sample_answer,
      explanation: q.explanation,
      feedback,
      options: opts.map((o) => ({
        id: o.id,
        questionId: o.question_id,
        label: o.label,
        isCorrect: o.is_correct === 1,
        sortOrder: o.sort_order,
      })),
    });
  }

  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  const completedAt = nowIso();
  const attemptId = newId();

  // Save attempt if user is logged in
  if (req.user) {
    db.prepare(
      `INSERT INTO exam_attempts (id, exam_id, user_id, score, max_score, correct_count, incorrect_count, pending_count, percentage, time_spent_sec, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      attemptId,
      examId,
      req.user.id,
      score,
      maxScore,
      correctCount,
      incorrectCount,
      pendingCount,
      percentage,
      timeSpentSec,
      completedAt
    );

    const aStmt = db.prepare(
      `INSERT INTO user_answers (id, attempt_id, question_id, selected_option_ids, open_text, is_correct, earned_points, feedback)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const r of reviews) {
      aStmt.run(
        newId(),
        attemptId,
        String(r.questionId),
        JSON.stringify(r.selectedOptionIds),
        String(r.openText),
        r.isCorrect === null ? null : r.isCorrect ? 1 : 0,
        Number(r.earnedPoints),
        String(r.feedback)
      );
    }

    recordDailyActivity(req.user.id, `გამოცდის სიმულაცია: ${exam.title} (${percentage}%)`);
  }

  res.json({
    result: {
      id: attemptId,
      examId,
      examTitle: exam.title,
      score,
      maxScore,
      correctCount,
      incorrectCount,
      pendingCount,
      percentage,
      timeSpentSec,
      completedAt,
      savedToProfile: Boolean(req.user),
      disclaimer:
        'ეს არის PREPEX-ის სიმულაციური შეფასება და არ წარმოადგენს ოფიციალურ ეროვნული გამოცდის ქულას.',
      answers: reviews,
    },
  });
});

app.get('/api/attempts/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const attemptId = String(req.params.id);
  const att = db
    .prepare(
      `SELECT a.*, e.title as exam_title
       FROM exam_attempts a
       JOIN exams e ON e.id = a.exam_id
       WHERE a.id = ? AND (a.user_id = ? OR ? = 'admin')`
    )
    .get(attemptId, req.user!.id, req.user!.role) as Record<string, unknown> | undefined;

  if (!att) {
    res.status(404).json({ error: 'გამოცდის შედეგი ვერ მოიძებნა.' });
    return;
  }

  const uAns = db
    .prepare(
      `SELECT ua.*, q.type, q.prompt, q.passage, q.points, q.explanation, q.sample_answer
       FROM user_answers ua
       JOIN questions q ON q.id = ua.question_id
       WHERE ua.attempt_id = ?
       ORDER BY q.sort_order ASC`
    )
    .all(attemptId) as Array<Record<string, unknown>>;

  const answers = uAns.map((a) => {
    const opts = db
      .prepare('SELECT id, question_id, label, is_correct, sort_order FROM answer_options WHERE question_id = ? ORDER BY sort_order ASC')
      .all(String(a.question_id)) as Array<{ id: string; question_id: string; label: string; is_correct: number; sort_order: number }>;
    let sel: string[] = [];
    try {
      sel = JSON.parse(String(a.selected_option_ids));
    } catch {
      sel = [];
    }
    return {
      questionId: a.question_id,
      type: a.type,
      prompt: a.prompt,
      passage: a.passage,
      points: Number(a.points),
      earnedPoints: Number(a.earned_points),
      isCorrect: a.is_correct === null ? null : Boolean(a.is_correct),
      selectedOptionIds: sel,
      correctOptionIds: opts.filter((o) => o.is_correct === 1).map((o) => o.id),
      openText: a.open_text,
      sampleAnswer: a.sample_answer,
      explanation: a.explanation,
      feedback: a.feedback,
      options: opts.map((o) => ({
        id: o.id,
        questionId: o.question_id,
        label: o.label,
        isCorrect: o.is_correct === 1,
        sortOrder: o.sort_order,
      })),
    };
  });

  res.json({
    result: {
      id: att.id,
      examId: att.exam_id,
      examTitle: att.exam_title,
      score: Number(att.score),
      maxScore: Number(att.max_score),
      correctCount: Number(att.correct_count),
      incorrectCount: Number(att.incorrect_count),
      pendingCount: Number(att.pending_count),
      percentage: Number(att.percentage),
      timeSpentSec: Number(att.time_spent_sec),
      completedAt: att.completed_at,
      disclaimer:
        'ეს არის PREPEX-ის სიმულაციური შეფასება და არ წარმოადგენს ოფიციალურ ეროვნული გამოცდის ქულას.',
      answers,
    },
  });
});

// Admin Exam & Question CRUD
app.post('/api/admin/exams', requireAdmin, (req: AuthedRequest, res: Response) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    res.status(400).json({ error: 'შეიყვანეთ გამოცდის სათაური.' });
    return;
  }
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM exams').get() as { m: number }).m;
  const id = newId();
  const ts = nowIso();
  db.prepare(
    `INSERT INTO exams (id, title, description, instructions, time_limit_minutes, is_published, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    title.slice(0, 200),
    String(req.body?.description ?? '').slice(0, 1000),
    String(req.body?.instructions ?? '').slice(0, 1500),
    Math.max(0, Number(req.body?.timeLimitMinutes) || 0),
    req.body?.isPublished === false ? 0 : 1,
    maxOrder + 1,
    ts,
    ts
  );
  res.status(201).json({ id });
});

app.put('/api/admin/exams/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id);
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    res.status(400).json({ error: 'შეიყვანეთ გამოცდის სათაური.' });
    return;
  }
  db.prepare(
    `UPDATE exams SET title = ?, description = ?, instructions = ?, time_limit_minutes = ?, is_published = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    title.slice(0, 200),
    String(req.body?.description ?? '').slice(0, 1000),
    String(req.body?.instructions ?? '').slice(0, 1500),
    Math.max(0, Number(req.body?.timeLimitMinutes) || 0),
    req.body?.isPublished === false ? 0 : 1,
    nowIso(),
    id
  );
  res.json({ ok: true });
});

app.delete('/api/admin/exams/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  db.prepare('DELETE FROM exams WHERE id = ?').run(String(req.params.id));
  res.json({ ok: true });
});

app.post('/api/admin/exams/:examId/questions', requireAdmin, (req: AuthedRequest, res: Response) => {
  const examId = String(req.params.examId);
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt) {
    res.status(400).json({ error: 'შეიყვანეთ კითხვის ტექსტი.' });
    return;
  }
  const allowedTypes = [
    'single_choice',
    'multiple_choice',
    'text_comprehension',
    'text_based',
    'editing',
    'grammar',
    'open_ended',
  ];
  const type = allowedTypes.includes(req.body?.type) ? req.body.type : 'single_choice';
  const maxOrder = (
    db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM questions WHERE exam_id = ?').get(examId) as {
      m: number;
    }
  ).m;
  const qId = newId();
  const ts = nowIso();
  db.prepare(
    `INSERT INTO questions (id, exam_id, type, prompt, passage, explanation, points, rubric_keywords, sample_answer, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    qId,
    examId,
    type,
    prompt,
    String(req.body?.passage ?? ''),
    String(req.body?.explanation ?? ''),
    Math.max(0.5, Number(req.body?.points) || 1),
    String(req.body?.rubricKeywords ?? ''),
    String(req.body?.sampleAnswer ?? ''),
    maxOrder + 1,
    ts
  );

  const options = Array.isArray(req.body?.options) ? req.body.options : [];
  const oStmt = db.prepare(
    'INSERT INTO answer_options (id, question_id, label, is_correct, sort_order) VALUES (?, ?, ?, ?, ?)'
  );
  options.forEach((opt: { label?: string; isCorrect?: boolean }, idx: number) => {
    const label = String(opt?.label ?? '').trim();
    if (label) oStmt.run(newId(), qId, label, opt.isCorrect ? 1 : 0, idx + 1);
  });

  res.status(201).json({ id: qId });
});

app.put('/api/admin/questions/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const qId = String(req.params.id);
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt) {
    res.status(400).json({ error: 'შეიყვანეთ კითხვის ტექსტი.' });
    return;
  }
  const allowedTypes = [
    'single_choice',
    'multiple_choice',
    'text_comprehension',
    'text_based',
    'editing',
    'grammar',
    'open_ended',
  ];
  const type = allowedTypes.includes(req.body?.type) ? req.body.type : 'single_choice';

  db.prepare(
    `UPDATE questions SET type = ?, prompt = ?, passage = ?, explanation = ?, points = ?, rubric_keywords = ?, sample_answer = ?
     WHERE id = ?`
  ).run(
    type,
    prompt,
    String(req.body?.passage ?? ''),
    String(req.body?.explanation ?? ''),
    Math.max(0.5, Number(req.body?.points) || 1),
    String(req.body?.rubricKeywords ?? ''),
    String(req.body?.sampleAnswer ?? ''),
    qId
  );

  db.prepare('DELETE FROM answer_options WHERE question_id = ?').run(qId);
  const options = Array.isArray(req.body?.options) ? req.body.options : [];
  const oStmt = db.prepare(
    'INSERT INTO answer_options (id, question_id, label, is_correct, sort_order) VALUES (?, ?, ?, ?, ?)'
  );
  options.forEach((opt: { label?: string; isCorrect?: boolean }, idx: number) => {
    const label = String(opt?.label ?? '').trim();
    if (label) oStmt.run(newId(), qId, label, opt.isCorrect ? 1 : 0, idx + 1);
  });

  res.json({ ok: true });
});

app.post('/api/admin/exams/:examId/questions/reorder', requireAdmin, (req: AuthedRequest, res: Response) => {
  const examId = String(req.params.examId);
  const ids = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(String) : [];
  const stmt = db.prepare('UPDATE questions SET sort_order = ? WHERE id = ? AND exam_id = ?');
  ids.forEach((id: string, idx: number) => stmt.run(idx + 1, id, examId));
  res.json({ ok: true });
});

app.delete('/api/admin/questions/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  db.prepare('DELETE FROM questions WHERE id = ?').run(String(req.params.id));
  res.json({ ok: true });
});

// =========================================================================
// PIPO AI ASSISTANT & CONVERSATION HISTORY
// =========================================================================

app.get('/api/pipo/history', optionalAuth, (req: AuthedRequest, res: Response) => {
  const sessionKey = String(req.query.sessionKey || '').trim().slice(0, 128);
  if (!sessionKey && !req.user) {
    res.json({ conversationId: null, messages: [] });
    return;
  }

  const conv = req.user
    ? (db
        .prepare('SELECT id FROM pipo_conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1')
        .get(req.user.id) as { id: string } | undefined)
    : (db
        .prepare('SELECT id FROM pipo_conversations WHERE user_id IS NULL AND session_key = ? ORDER BY updated_at DESC LIMIT 1')
        .get(sessionKey) as { id: string } | undefined);

  if (!conv) {
    res.json({ conversationId: null, messages: [] });
    return;
  }

  const rows = db
    .prepare('SELECT id, conversation_id, role, content, intent, actions_json, created_at FROM pipo_messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC')
    .all(conv.id) as Array<Record<string, unknown>>;

  res.json({
    conversationId: conv.id,
    messages: rows.map((r) => {
      let actions = [];
      try {
        actions = JSON.parse(String(r.actions_json));
      } catch {
        actions = [];
      }
      return {
        id: r.id,
        conversationId: r.conversation_id,
        role: r.role,
        content: r.content,
        intent: r.intent,
        actions,
        createdAt: r.created_at,
      };
    }),
  });
});

app.post('/api/pipo/clear', optionalAuth, (req: AuthedRequest, res: Response) => {
  const sessionKey = String(req.body?.sessionKey || '').trim().slice(0, 128);
  if (req.user) {
    db.prepare('DELETE FROM pipo_conversations WHERE user_id = ?').run(req.user.id);
  } else if (sessionKey) {
    db.prepare('DELETE FROM pipo_conversations WHERE user_id IS NULL AND session_key = ?').run(sessionKey);
  }
  res.json({ ok: true });
});

app.post('/api/pipo/chat', optionalAuth, async (req: AuthedRequest, res: Response) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const sessionKey = typeof req.body?.sessionKey === 'string' ? req.body.sessionKey.trim().slice(0, 128) : 'guest';
  if (!message) {
    res.status(400).json({ error: 'გთხოვთ ჩაწეროთ შეტყობინება.' });
    return;
  }

  let conv = req.user
    ? (db
        .prepare('SELECT id FROM pipo_conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1')
        .get(req.user.id) as { id: string } | undefined)
    : (db
        .prepare('SELECT id FROM pipo_conversations WHERE user_id IS NULL AND session_key = ? ORDER BY updated_at DESC LIMIT 1')
        .get(sessionKey) as { id: string } | undefined);

  const ts = nowIso();
  if (!conv) {
    const convId = newId();
    db.prepare(
      'INSERT INTO pipo_conversations (id, user_id, session_key, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(convId, req.user ? req.user.id : null, sessionKey, message.slice(0, 60), ts, ts);
    conv = { id: convId };
  }

  const historyRows = db
    .prepare('SELECT role, content FROM pipo_messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC')
    .all(conv.id) as Array<{ role: 'user' | 'assistant'; content: string }>;

  try {
    const result = await generatePipoReply({
      message,
      history: historyRows,
      userName: req.user ? `${req.user.firstName}`.trim() : null,
    });

    const userMsgId = newId();
    const botTs = nowIso();
    const botMsgId = newId();
    db.prepare(
      `INSERT INTO pipo_messages (id, conversation_id, role, content, intent, actions_json, created_at)
       VALUES (?, ?, 'user', ?, NULL, '[]', ?)`
    ).run(userMsgId, conv.id, message, ts);
    db.prepare(
      `INSERT INTO pipo_messages (id, conversation_id, role, content, intent, actions_json, created_at)
       VALUES (?, ?, 'assistant', ?, ?, ?, ?)`
    ).run(botMsgId, conv.id, result.reply, result.intent, JSON.stringify(result.actions), botTs);
    db.prepare('UPDATE pipo_conversations SET updated_at = ? WHERE id = ?').run(botTs, conv.id);

    res.json({
      conversationId: conv.id,
      userMessage: {
        id: userMsgId,
        conversationId: conv.id,
        role: 'user',
        content: message,
        intent: null,
        actions: [],
        createdAt: ts,
      },
      assistantMessage: {
        id: botMsgId,
        conversationId: conv.id,
        role: 'assistant',
        content: result.reply,
        intent: result.intent,
        actions: result.actions,
        createdAt: botTs,
      },
    });
  } catch (err) {
    const errText = err instanceof Error ? err.message : 'PIPO სერვისის შეცდომა.';
    res.status(502).json({ error: errText });
  }
});

// Admin PIPO management
app.get('/api/admin/pipo', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const categories = db
    .prepare('SELECT id, slug, name, source_type, sort_order FROM pipo_categories ORDER BY sort_order ASC')
    .all() as Array<Record<string, unknown>>;
  const entries = db
    .prepare(
      `SELECT k.*, COALESCE(c.name, 'სხვა') as category_name, COALESCE(c.source_type, 'study') as source_type
       FROM pipo_knowledge k
       LEFT JOIN pipo_categories c ON c.id = k.category_id
       ORDER BY k.updated_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  res.json({
    style: getSetting('pipo_style', ''),
    instructions: getSetting('pipo_instructions', ''),
    categories: categories.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      sourceType: c.source_type,
      sortOrder: Number(c.sort_order),
    })),
    entries: entries.map((e) => ({
      id: e.id,
      categoryId: e.category_id,
      categoryName: e.category_name,
      sourceType: e.source_type,
      title: e.title,
      questionPatterns: e.question_patterns,
      answer: e.answer,
      keywords: e.keywords,
      isActive: Boolean(e.is_active),
      updatedAt: e.updated_at,
    })),
  });
});

app.put('/api/admin/pipo/config', requireAdmin, (req: AuthedRequest, res: Response) => {
  if (typeof req.body?.style === 'string') setSetting('pipo_style', req.body.style.trim());
  if (typeof req.body?.instructions === 'string') setSetting('pipo_instructions', req.body.instructions.trim());
  res.json({ ok: true });
});

app.post('/api/admin/pipo/categories', requireAdmin, (req: AuthedRequest, res: Response) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const sourceType = ['conversation', 'prepex', 'study'].includes(req.body?.sourceType)
    ? req.body.sourceType
    : 'study';
  if (!name) {
    res.status(400).json({ error: 'შეიყვანეთ კატეგორიის სახელი.' });
    return;
  }
  const id = newId();
  const slug = `cat-${crypto.randomBytes(4).toString('hex')}`;
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM pipo_categories').get() as { m: number }).m;
  db.prepare(
    'INSERT INTO pipo_categories (id, slug, name, source_type, sort_order) VALUES (?, ?, ?, ?, ?)'
  ).run(id, slug, name.slice(0, 120), sourceType, maxOrder + 1);
  res.status(201).json({ id });
});

app.post('/api/admin/pipo/knowledge', requireAdmin, (req: AuthedRequest, res: Response) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const answer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';
  const categoryId = typeof req.body?.categoryId === 'string' ? req.body.categoryId : '';
  if (!title || !answer || !categoryId) {
    res.status(400).json({ error: 'შეავსეთ სათაური, კატეგორია და პასუხი.' });
    return;
  }
  const id = newId();
  const ts = nowIso();
  db.prepare(
    `INSERT INTO pipo_knowledge (id, category_id, title, question_patterns, answer, keywords, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    categoryId,
    title.slice(0, 200),
    String(req.body?.questionPatterns ?? ''),
    answer,
    String(req.body?.keywords ?? ''),
    req.body?.isActive === false ? 0 : 1,
    ts,
    ts
  );
  res.status(201).json({ id });
});

app.put('/api/admin/pipo/knowledge/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id);
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const answer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';
  if (!title || !answer) {
    res.status(400).json({ error: 'შეავსეთ სათაური და პასუხი.' });
    return;
  }
  db.prepare(
    `UPDATE pipo_knowledge SET category_id = ?, title = ?, question_patterns = ?, answer = ?, keywords = ?, is_active = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    String(req.body?.categoryId),
    title.slice(0, 200),
    String(req.body?.questionPatterns ?? ''),
    answer,
    String(req.body?.keywords ?? ''),
    req.body?.isActive === false ? 0 : 1,
    nowIso(),
    id
  );
  res.json({ ok: true });
});

app.delete('/api/admin/pipo/knowledge/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  db.prepare('DELETE FROM pipo_knowledge WHERE id = ?').run(String(req.params.id));
  res.json({ ok: true });
});

// Admin users management (privacy-safe: never exposes password hashes or private chats)
app.get('/api/admin/users', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT u.id, u.email, u.role, u.status, u.created_at,
              p.first_name, p.last_name,
              (SELECT COUNT(*) FROM exam_attempts a WHERE a.user_id = u.id) as attempts_count,
              (SELECT COUNT(*) FROM user_progress up WHERE up.user_id = u.id) as completed_components,
              (SELECT COUNT(*) FROM daily_activity da WHERE da.user_id = u.id) as active_days_count,
              (SELECT MAX(activity_date) FROM daily_activity da WHERE da.user_id = u.id) as last_active_date
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       ORDER BY u.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  res.json({
    users: rows.map((r) => ({
      id: r.id,
      email: r.email,
      role: r.role,
      status: r.status,
      firstName: r.first_name ?? '',
      lastName: r.last_name ?? '',
      createdAt: r.created_at,
      attemptsCount: Number(r.attempts_count),
      completedComponents: Number(r.completed_components),
      activeDaysCount: Number(r.active_days_count),
      lastActiveDate: r.last_active_date ?? null,
    })),
  });
});

app.put('/api/admin/users/:id/status', requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id);
  const status = req.body?.status === 'suspended' ? 'suspended' : 'active';
  const target = db.prepare('SELECT email FROM users WHERE id = ?').get(id) as { email: string } | undefined;
  if (!target) {
    res.status(404).json({ error: 'მომხმარებელი ვერ მოიძებნა.' });
    return;
  }
  if ((id === req.user!.id || target.email.toLowerCase() === DESIGNATED_ADMIN_EMAIL) && status === 'suspended') {
    res.status(400).json({ error: 'მთავარი ადმინისტრატორის ანგარიშის შეჩერება შეუძლებელია.' });
    return;
  }
  db.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?').run(status, nowIso(), id);
  if (status === 'suspended') {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  }
  res.json({ ok: true });
});

app.put('/api/admin/users/:id/role', requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id);
  const parsedRole = z.enum(['user', 'admin']).safeParse(req.body?.role);
  if (!parsedRole.success) {
    res.status(400).json({ error: 'არასწორი როლი.' });
    return;
  }
  const role = parsedRole.data;
  const target = db.prepare('SELECT email FROM users WHERE id = ?').get(id) as { email: string } | undefined;
  if (!target) {
    res.status(404).json({ error: 'მომხმარებელი ვერ მოიძებნა.' });
    return;
  }
  if ((id === req.user!.id || target.email.toLowerCase() === DESIGNATED_ADMIN_EMAIL) && role !== 'admin') {
    res.status(400).json({ error: 'მთავარი ადმინისტრატორისთვის ადმინის უფლების მოხსნა შეუძლებელია.' });
    return;
  }
  db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(role, nowIso(), id);
  res.json({ ok: true });
});

// =========================================================================
// PRACTICE MODULES & INTERACTIVE QUESTIONS
// =========================================================================

const PRACTICE_ICONS = ['book', 'pencil', 'sparkles', 'file-text', 'headphones', 'timer', 'graduation-cap', 'brain'] as const;
const PRACTICE_ROUTES = ['practice', 'library', 'exam'] as const;

app.get('/api/practice/modules', requireAuth, (req: AuthedRequest, res: Response) => {
  const includeAll = req.user?.role === 'admin' && req.query.all === '1';
  const rows = db
    .prepare(
      `SELECT m.*,
              (SELECT COUNT(*) FROM practice_questions q WHERE q.module_id = m.id ${includeAll ? '' : 'AND q.is_published = 1'}) as question_count
       FROM practice_modules m
       ${includeAll ? '' : 'WHERE m.is_published = 1'}
       ORDER BY m.sort_order ASC, m.created_at ASC`
    )
    .all() as Array<Record<string, unknown>>;

  res.json({
    modules: rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      description: r.description,
      icon: r.icon,
      targetRoute: r.target_route,
      sortOrder: Number(r.sort_order),
      isPublished: Boolean(r.is_published),
      questionCount: Number(r.question_count),
      updatedAt: r.updated_at,
    })),
  });
});

app.get('/api/practice/modules/:id/questions', requireAuth, (req: AuthedRequest, res: Response) => {
  const moduleId = String(req.params.id);
  const forAdmin = req.user?.role === 'admin' && req.query.admin === '1';
  const mod = db.prepare('SELECT id, title, is_published FROM practice_modules WHERE id = ?').get(moduleId) as
    | { id: string; title: string; is_published: number }
    | undefined;
  if (!mod || (!mod.is_published && req.user?.role !== 'admin')) {
    res.status(404).json({ error: 'პრაქტიკული მოდული ვერ მოიძებნა.' });
    return;
  }

  const qRows = db
    .prepare(
      `SELECT * FROM practice_questions
       WHERE module_id = ? ${forAdmin ? '' : 'AND is_published = 1'}
       ORDER BY sort_order ASC, created_at ASC`
    )
    .all(moduleId) as Array<Record<string, unknown>>;

  const questions = qRows.map((q) => {
    const opts = db
      .prepare('SELECT id, question_id, label, is_correct, sort_order FROM practice_options WHERE question_id = ? ORDER BY sort_order ASC')
      .all(String(q.id)) as Array<Record<string, unknown>>;
    return {
      id: q.id,
      moduleId: q.module_id,
      prompt: q.prompt,
      passage: q.passage,
      sortOrder: Number(q.sort_order),
      isPublished: Boolean(q.is_published),
      ...(forAdmin ? { explanation: q.explanation } : {}),
      options: opts.map((o) => ({
        id: o.id,
        questionId: o.question_id,
        label: o.label,
        sortOrder: Number(o.sort_order),
        ...(forAdmin ? { isCorrect: Boolean(o.is_correct) } : {}),
      })),
    };
  });

  res.json({ questions });
});

app.post('/api/practice/questions/:id/check', requireAuth, (req: AuthedRequest, res: Response) => {
  const qId = String(req.params.id);
  const q = db
    .prepare(
      `SELECT pq.id, pq.explanation, pq.is_published, pm.title as module_title
       FROM practice_questions pq
       JOIN practice_modules pm ON pm.id = pq.module_id
       WHERE pq.id = ?`
    )
    .get(qId) as { id: string; explanation: string; is_published: number; module_title: string } | undefined;

  if (!q || (!q.is_published && req.user?.role !== 'admin')) {
    res.status(404).json({ error: 'დავალება ვერ მოიძებნა.' });
    return;
  }

  const selectedOptionIds = Array.isArray(req.body?.selectedOptionIds)
    ? req.body.selectedOptionIds.map(String)
    : [];
  if (selectedOptionIds.length === 0) {
    res.status(400).json({ error: 'გთხოვთ აირჩიოთ პასუხი.' });
    return;
  }

  const opts = db
    .prepare('SELECT id, is_correct FROM practice_options WHERE question_id = ?')
    .all(qId) as Array<{ id: string; is_correct: number }>;

  const correctOptionIds = opts.filter((o) => o.is_correct === 1).map((o) => o.id);
  const selSet = new Set(selectedOptionIds);
  const corSet = new Set(correctOptionIds);
  const isCorrect =
    corSet.size > 0 && selSet.size === corSet.size && [...corSet].every((id) => selSet.has(id));

  if (req.user) {
    recordDailyActivity(req.user.id, `პრაქტიკული დავალება: ${q.module_title}`);
  }

  res.json({
    questionId: qId,
    isCorrect,
    correctOptionIds,
    explanation: q.explanation,
  });
});

app.post('/api/admin/practice/modules', requireAdmin, (req: AuthedRequest, res: Response) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    res.status(400).json({ error: 'შეიყვანეთ მოდულის სათაური.' });
    return;
  }
  const icon = PRACTICE_ICONS.includes(req.body?.icon) ? req.body.icon : 'book';
  const targetRoute = PRACTICE_ROUTES.includes(req.body?.targetRoute) ? req.body.targetRoute : 'practice';
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM practice_modules').get() as { m: number }).m;
  const id = newId();
  const slug = `mod-${crypto.randomBytes(4).toString('hex')}`;
  const ts = nowIso();
  db.prepare(
    `INSERT INTO practice_modules (id, slug, title, description, icon, target_route, sort_order, is_published, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    slug,
    title.slice(0, 140),
    String(req.body?.description ?? '').slice(0, 600),
    icon,
    targetRoute,
    maxOrder + 1,
    req.body?.isPublished === false ? 0 : 1,
    ts,
    ts
  );
  res.status(201).json({ id });
});

app.put('/api/admin/practice/modules/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id);
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    res.status(400).json({ error: 'შეიყვანეთ მოდულის სათაური.' });
    return;
  }
  const icon = PRACTICE_ICONS.includes(req.body?.icon) ? req.body.icon : 'book';
  const targetRoute = PRACTICE_ROUTES.includes(req.body?.targetRoute) ? req.body.targetRoute : 'practice';
  db.prepare(
    `UPDATE practice_modules SET title = ?, description = ?, icon = ?, target_route = ?, is_published = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    title.slice(0, 140),
    String(req.body?.description ?? '').slice(0, 600),
    icon,
    targetRoute,
    req.body?.isPublished === false ? 0 : 1,
    nowIso(),
    id
  );
  res.json({ ok: true });
});

app.post('/api/admin/practice/modules/reorder', requireAdmin, (req: AuthedRequest, res: Response) => {
  const ids = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(String) : [];
  const stmt = db.prepare('UPDATE practice_modules SET sort_order = ?, updated_at = ? WHERE id = ?');
  const ts = nowIso();
  ids.forEach((id: string, idx: number) => stmt.run(idx + 1, ts, id));
  res.json({ ok: true });
});

app.delete('/api/admin/practice/modules/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  db.prepare('DELETE FROM practice_modules WHERE id = ?').run(String(req.params.id));
  res.json({ ok: true });
});

app.post('/api/admin/practice/modules/:moduleId/questions', requireAdmin, (req: AuthedRequest, res: Response) => {
  const moduleId = String(req.params.moduleId);
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt) {
    res.status(400).json({ error: 'შეიყვანეთ დავალების ტექსტი.' });
    return;
  }
  const mod = db.prepare('SELECT id FROM practice_modules WHERE id = ?').get(moduleId);
  if (!mod) {
    res.status(404).json({ error: 'მოდული ვერ მოიძებნა.' });
    return;
  }
  const maxOrder = (
    db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM practice_questions WHERE module_id = ?').get(moduleId) as {
      m: number;
    }
  ).m;
  const qId = newId();
  const ts = nowIso();
  db.prepare(
    `INSERT INTO practice_questions (id, module_id, prompt, passage, explanation, sort_order, is_published, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    qId,
    moduleId,
    prompt,
    String(req.body?.passage ?? ''),
    String(req.body?.explanation ?? ''),
    maxOrder + 1,
    req.body?.isPublished === false ? 0 : 1,
    ts
  );

  const options = Array.isArray(req.body?.options) ? req.body.options : [];
  const oStmt = db.prepare(
    'INSERT INTO practice_options (id, question_id, label, is_correct, sort_order) VALUES (?, ?, ?, ?, ?)'
  );
  options.forEach((opt: { label?: string; isCorrect?: boolean }, idx: number) => {
    const label = String(opt?.label ?? '').trim();
    if (label) oStmt.run(newId(), qId, label, opt.isCorrect ? 1 : 0, idx + 1);
  });

  res.status(201).json({ id: qId });
});

app.put('/api/admin/practice/questions/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const qId = String(req.params.id);
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt) {
    res.status(400).json({ error: 'შეიყვანეთ დავალების ტექსტი.' });
    return;
  }
  db.prepare(
    `UPDATE practice_questions SET prompt = ?, passage = ?, explanation = ?, is_published = ? WHERE id = ?`
  ).run(
    prompt,
    String(req.body?.passage ?? ''),
    String(req.body?.explanation ?? ''),
    req.body?.isPublished === false ? 0 : 1,
    qId
  );

  db.prepare('DELETE FROM practice_options WHERE question_id = ?').run(qId);
  const options = Array.isArray(req.body?.options) ? req.body.options : [];
  const oStmt = db.prepare(
    'INSERT INTO practice_options (id, question_id, label, is_correct, sort_order) VALUES (?, ?, ?, ?, ?)'
  );
  options.forEach((opt: { label?: string; isCorrect?: boolean }, idx: number) => {
    const label = String(opt?.label ?? '').trim();
    if (label) oStmt.run(newId(), qId, label, opt.isCorrect ? 1 : 0, idx + 1);
  });

  res.json({ ok: true });
});

app.delete('/api/admin/practice/questions/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  db.prepare('DELETE FROM practice_questions WHERE id = ?').run(String(req.params.id));
  res.json({ ok: true });
});

// =========================================================================
// CONTACT MESSAGES
// =========================================================================

const contactSchema = z.object({
  name: z.string().trim().min(2, 'შეიყვანეთ სახელი.').max(120),
  email: z.string().trim().email('შეიყვანეთ სწორი ელფოსტა.').max(160),
  subject: z.string().trim().max(180).optional(),
  message: z.string().trim().min(5, 'შეტყობინება ძალიან მოკლეა.').max(3000),
});

const contactRateLimits = new Map<string, { count: number; resetAt: number }>();
const CONTACT_RATE_WINDOW_MS = 10 * 60 * 1000;
const CONTACT_RATE_MAX = 5;

function checkContactRateLimit(req: Request): boolean {
  const now = Date.now();
  if (contactRateLimits.size > 500) {
    for (const [key, entry] of contactRateLimits.entries()) {
      if (entry.resetAt <= now) contactRateLimits.delete(key);
    }
  }
  const forwarded = req.headers['x-forwarded-for'];
  const clientIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : undefined) ||
    req.socket.remoteAddress ||
    'unknown';
  const entry = contactRateLimits.get(clientIp);
  if (!entry || entry.resetAt <= now) {
    contactRateLimits.set(clientIp, { count: 1, resetAt: now + CONTACT_RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= CONTACT_RATE_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
}

app.post('/api/contact', async (req: Request, res: Response) => {
  try {
    if (!checkContactRateLimit(req)) {
      res.status(429).json({ error: 'ძალიან ბევრი მოთხოვნა. გთხოვთ, სცადოთ მოგვიანებით.' });
      return;
    }
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'შეამოწმეთ ველები.' });
      return;
    }
    const id = newId();
    const createdAt = nowIso();
    const subject = parsed.data.subject ?? '';
    db.prepare(
      `INSERT INTO contact_messages (id, name, email, subject, message, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'new', ?)`
    ).run(id, parsed.data.name, parsed.data.email, subject, parsed.data.message, createdAt);

    const emailResult = await sendContactNotificationEmail({
      id,
      name: parsed.data.name,
      email: parsed.data.email,
      subject,
      message: parsed.data.message,
      createdAt,
    });

    res.status(201).json({ ok: true, id, emailSent: emailResult.sent });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Contact handler error';
    console.error(`[contact] Unexpected error: ${msg.slice(0, 180)}`);
    res.status(500).json({ error: 'შეტყობინების გაგზავნა ვერ მოხერხდა. სცადეთ მოგვიანებით.' });
  }
});

app.get('/api/admin/contact-messages', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const rows = db
    .prepare('SELECT id, name, email, subject, message, status, created_at FROM contact_messages ORDER BY created_at DESC LIMIT 200')
    .all() as Array<Record<string, unknown>>;
  res.json({
    messages: rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      subject: r.subject,
      message: r.message,
      status: r.status,
      createdAt: r.created_at,
    })),
  });
});

app.put('/api/admin/contact-messages/:id/status', requireAdmin, (req: AuthedRequest, res: Response) => {
  const status = req.body?.status === 'read' ? 'read' : 'new';
  db.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').run(status, String(req.params.id));
  res.json({ ok: true });
});

app.delete('/api/admin/contact-messages/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  db.prepare('DELETE FROM contact_messages WHERE id = ?').run(String(req.params.id));
  res.json({ ok: true });
});

// =========================================================================
// ADMIN EXAM ATTEMPTS (PRIVACY-SAFE OVERVIEW)
// =========================================================================

app.get('/api/admin/exam-attempts', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT a.id, a.exam_id, e.title as exam_title, a.user_id, u.email,
              p.first_name, p.last_name, a.score, a.max_score, a.percentage,
              a.correct_count, a.incorrect_count, a.pending_count, a.time_spent_sec, a.completed_at
       FROM exam_attempts a
       JOIN exams e ON e.id = a.exam_id
       JOIN users u ON u.id = a.user_id
       LEFT JOIN user_profiles p ON p.user_id = a.user_id
       ORDER BY a.completed_at DESC
       LIMIT 200`
    )
    .all() as Array<Record<string, unknown>>;

  res.json({
    attempts: rows.map((r) => ({
      id: r.id,
      examId: r.exam_id,
      examTitle: r.exam_title,
      userId: r.user_id,
      userName: `${String(r.first_name ?? '')} ${String(r.last_name ?? '')}`.trim() || String(r.email ?? ''),
      userEmail: r.email,
      score: Number(r.score),
      maxScore: Number(r.max_score),
      percentage: Number(r.percentage),
      correctCount: Number(r.correct_count),
      incorrectCount: Number(r.incorrect_count),
      pendingCount: Number(r.pending_count),
      timeSpentSec: Number(r.time_spent_sec),
      completedAt: r.completed_at,
    })),
  });
});

// =========================================================================
// ADMIN NEON POSTGRESQL MIGRATION & PARITY VERIFICATION
// =========================================================================

app.get('/api/admin/neon-status', requireAdmin, async (_req: AuthedRequest, res: Response) => {
  const sync = getNeonSyncStatus();
  const backups = listLocalBackups();
  if (!isNeonConfigured()) {
    res.json({ configured: false, ok: false, sync, backups });
    return;
  }
  try {
    const dbPath = path.resolve(process.cwd(), 'data', 'prepex.db');
    const parity = await verifyNeonParity(dbPath);
    res.json({
      configured: true,
      ...parity,
      sync,
      backups,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Verification error';
    res.status(502).json({
      configured: true,
      ok: false,
      error: msg.replace(/postgres(ql)?:\/\/\S+/gi, '[postgres-url]').slice(0, 180),
      sync,
      backups,
    });
  }
});

app.post('/api/admin/neon-ensure-unique-indexes', requireAdmin, async (_req: AuthedRequest, res: Response) => {
  if (!isNeonConfigured()) {
    res.status(400).json({ error: 'DATABASE_URL არ არის კონფიგურირებული სერვერის Secrets-ში.' });
    return;
  }
  try {
    const uniqueIndexReport = await runUniqueIndexVerificationNow();
    res.json({ uniqueIndexReport, sync: getNeonSyncStatus() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'UNIQUE index verification error';
    res.status(500).json({
      error: msg.replace(/postgres(ql)?:\/\/\S+/gi, '[postgres-url]').slice(0, 200),
      sync: getNeonSyncStatus(),
    });
  }
});

app.post('/api/admin/neon-migrate', requireAdmin, async (_req: AuthedRequest, res: Response) => {
  if (!isNeonConfigured()) {
    res.status(400).json({ error: 'DATABASE_URL არ არის კონფიგურირებული სერვერის Secrets-ში.' });
    return;
  }
  try {
    const dbPath = path.resolve(process.cwd(), 'data', 'prepex.db');
    const report = await runFullNeonMigration({ dbPath, createBackup: true, pruneDeleted: true });
    await syncNowToNeon({ forceMirror: false });
    res.json({ report, sync: getNeonSyncStatus(), backups: listLocalBackups() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Migration error';
    res.status(500).json({
      error: msg.replace(/postgres(ql)?:\/\/\S+/gi, '[postgres-url]').slice(0, 200),
      sync: getNeonSyncStatus(),
    });
  }
});

// =========================================================================
// VITE MIDDLEWARE (DEV) OR STATIC SERVING (PROD)
// =========================================================================

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API მისამართი ვერ მოიძებნა.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`PREPEX server listening on http://localhost:${PORT}`);
    ensureInitialNeonSeed();
  });

  let shutdownStarted = false;
  const handleShutdown = async (signal: string) => {
    if (shutdownStarted) return;
    shutdownStarted = true;
    console.log(`Received ${signal}, flushing Neon sync safely...`);
    const forceExitTimer = setTimeout(() => {
      console.warn('Shutdown timeout reached (20s), exiting safely.');
      process.exit(0);
    }, 20000);
    forceExitTimer.unref();

    server.close();
    try {
      await flushNeonSync();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Shutdown Neon flush warning: ${msg.replace(/postgres(ql)?:\/\/\S+/gi, '[postgres-url]').slice(0, 180)}`);
    } finally {
      clearTimeout(forceExitTimer);
      process.exit(0);
    }
  };

  process.once('SIGTERM', () => void handleShutdown('SIGTERM'));
  process.once('SIGINT', () => void handleShutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start PREPEX server:', err);
  process.exit(1);
});
