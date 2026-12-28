import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db, nowIso } from './db.ts';

export const DESIGNATED_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'infoprepex@gmail.com')
  .trim()
  .toLowerCase();

export interface AuthUserRecord {
  id: string;
  email: string;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  firstName: string;
  lastName: string;
  targetYear: number;
  bio: string;
  lastWorkId: string | null;
  lastChapterId: string | null;
  lastComponentKey: string | null;
  createdAt: string;
}

export interface AuthedRequest extends Request {
  user?: AuthUserRecord;
  tokenHash?: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function verifyEnvAdminPasscode(passcode: string): boolean {
  const configured = (process.env.ADMIN_PASSCODE || '').trim();
  if (!configured || !passcode) return false;
  const a = Buffer.from(passcode);
  const b = Buffer.from(configured);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const created = nowIso();
  const expires = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString();
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ).run(tokenHash, userId, created, expires);
  return token;
}

export function revokeSession(tokenHash: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function getUserById(userId: string): AuthUserRecord | null {
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.role, u.status, u.created_at,
              p.first_name, p.last_name, p.target_year, p.bio,
              p.last_work_id, p.last_chapter_id, p.last_component_key
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE u.id = ?`
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    role: row.role === 'admin' ? 'admin' : 'user',
    status: row.status === 'suspended' ? 'suspended' : 'active',
    firstName: String(row.first_name ?? ''),
    lastName: String(row.last_name ?? ''),
    targetYear: Number(row.target_year ?? 2027),
    bio: String(row.bio ?? ''),
    lastWorkId: row.last_work_id ? String(row.last_work_id) : null,
    lastChapterId: row.last_chapter_id ? String(row.last_chapter_id) : null,
    lastComponentKey: row.last_component_key ? String(row.last_component_key) : null,
    createdAt: String(row.created_at),
  };
}

export const SESSION_COOKIE_NAME = 'prepex_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14;

export function setSessionCookie(res: Response, token: string): void {
  res.append(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${SESSION_MAX_AGE_SECONDS}`
  );
}

export function clearSessionCookie(res: Response): void {
  res.append(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
}

function parseCookieHeader(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      const raw = part.slice(eqIdx + 1).trim();
      try {
        return raw ? decodeURIComponent(raw) : null;
      } catch {
        return null;
      }
    }
  }
  return null;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    return token || null;
  }
  return null;
}

function isSameOriginOrCustomHeader(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'PREPEX') return true;
  const origin = req.headers.origin;
  if (typeof origin !== 'string' || !origin) return false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwardedHost = typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim().toLowerCase()
      : '';
    const hostHeader = typeof req.headers.host === 'string' ? req.headers.host.trim().toLowerCase() : '';
    return Boolean(
      (forwardedHost && originHost === forwardedHost) ||
      (hostHeader && originHost === hostHeader)
    );
  } catch {
    return false;
  }
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const bearerToken = extractBearerToken(req);
  const cookieToken = bearerToken ? null : parseCookieHeader(req.headers.cookie, SESSION_COOKIE_NAME);
  const token = bearerToken || cookieToken;
  if (!token) {
    next();
    return;
  }

  // Enforce CSRF check on cookie-authenticated state-changing requests
  const method = req.method.toUpperCase();
  if (
    cookieToken &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
    !isSameOriginOrCustomHeader(req)
  ) {
    next();
    return;
  }

  const tokenHash = hashToken(token);
  const sess = db
    .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
    .get(tokenHash) as { user_id: string; expires_at: string } | undefined;

  if (!sess) {
    next();
    return;
  }
  if (new Date(sess.expires_at).getTime() < Date.now()) {
    revokeSession(tokenHash);
    next();
    return;
  }
  const user = getUserById(sess.user_id);
  if (user && user.status === 'active') {
    req.user = user;
    req.tokenHash = tokenHash;
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  optionalAuth(req, res, () => {
    if (!req.user) {
      res.status(401).json({ error: 'გთხოვთ შეხვიდეთ ანგარიშში ამ ფუნქციის გამოსაყენებლად.' });
      return;
    }
    next();
  });
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  optionalAuth(req, res, () => {
    if (!req.user) {
      res.status(401).json({ error: 'საჭიროა ადმინისტრატორის ანგარიშით შესვლა.' });
      return;
    }
    if (req.user.role !== 'admin') {
      res.status(403).json({ error: 'ამ მოქმედების შესრულება შეუძლია მხოლოდ ადმინისტრატორს.' });
      return;
    }
    next();
  });
}

export function hasAnyAdmin(): boolean {
  const row = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as {
    c: number;
  };
  return row.c > 0;
}
