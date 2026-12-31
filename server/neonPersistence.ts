import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import {
  ensureNeonUniqueIndexesOnly,
  runFullNeonMigration,
  verifyNeonParity,
} from './neonMigrate.ts';
import type { UniqueIndexReport } from './neonMigrate.ts';

const { Pool } = pg;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const AUDIO_DIR = path.resolve(UPLOADS_DIR, 'audio');
const COVERS_DIR = path.resolve(UPLOADS_DIR, 'covers');
const DB_PATH = path.resolve(DATA_DIR, 'prepex.db');
const STATUS_FILE_PATH = path.resolve(DATA_DIR, 'neon-sync-status.json');

const MAX_SNAPSHOTS_KEPT = 10;
const SYNC_DEBOUNCE_MS = 1500;
const MAX_SYNC_RETRIES = 5;
const BASE_RETRY_DELAY_MS = 2000;
const DEFAULT_MAX_NEON_MEDIA_MB = 12;

export type NeonSyncState = 'idle' | 'syncing' | 'retrying' | 'ok' | 'error' | 'unconfigured';

export interface NeonSyncStatusSnapshot {
  configured: boolean;
  state: NeonSyncState;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastError: string | null;
  consecutiveFailures: number;
  retryAttempt: number;
  maxRetries: number;
  retriesRemaining: number;
  nextRetryAt: string | null;
  lastDurationMs: number | null;
  lastSnapshotBytes: number | null;
  lastSnapshotSha256: string | null;
  lastMigratedMirrorRows: number;
  lastDeletedMirrorRows: number;
  lastUniqueIndexesEnsured: number;
  lastMatchedTables: number | null;
  lastSqliteTables: number | null;
  uniqueIndexReport: UniqueIndexReport | null;
  lastMediaWarning: string | null;
  mediaSkippedLargeFiles: string[];
  mediaSyncedCount: number;
  maxNeonMediaBytes: number;
  syncInFlight: boolean;
  pendingSync: boolean;
  updatedAt: string;
}

let pool: pg.Pool | null = null;
let poolKey = '';
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let syncInFlight: Promise<boolean> | null = null;
let syncPendingAgain = false;
let lastUploadedDbSha256 = '';
const lastSyncedMediaHashes = new Map<string, string>();
let initialSyncDone = false;
let restorePromise: Promise<boolean> | null = null;
let shuttingDown = false;

function getMaxNeonMediaBytes(): number {
  const raw = Number(process.env.NEON_MAX_MEDIA_MB || DEFAULT_MAX_NEON_MEDIA_MB);
  const mb = Number.isFinite(raw) && raw >= 1 && raw <= 50 ? raw : DEFAULT_MAX_NEON_MEDIA_MB;
  return Math.floor(mb * 1024 * 1024);
}

function defaultSyncStatus(): NeonSyncStatusSnapshot {
  const configured = isNeonConfigured();
  return {
    configured,
    state: configured ? 'idle' : 'unconfigured',
    lastSuccessAt: null,
    lastFailureAt: null,
    lastError: null,
    consecutiveFailures: 0,
    retryAttempt: 0,
    maxRetries: MAX_SYNC_RETRIES,
    retriesRemaining: MAX_SYNC_RETRIES,
    nextRetryAt: null,
    lastDurationMs: null,
    lastSnapshotBytes: null,
    lastSnapshotSha256: null,
    lastMigratedMirrorRows: 0,
    lastDeletedMirrorRows: 0,
    lastUniqueIndexesEnsured: 0,
    lastMatchedTables: null,
    lastSqliteTables: null,
    uniqueIndexReport: null,
    lastMediaWarning: null,
    mediaSkippedLargeFiles: [],
    mediaSyncedCount: 0,
    maxNeonMediaBytes: getMaxNeonMediaBytes(),
    syncInFlight: false,
    pendingSync: false,
    updatedAt: new Date().toISOString(),
  };
}

function loadPersistedSyncStatus(): NeonSyncStatusSnapshot {
  const base = defaultSyncStatus();
  try {
    if (!fs.existsSync(STATUS_FILE_PATH)) return base;
    const raw = JSON.parse(fs.readFileSync(STATUS_FILE_PATH, 'utf8')) as Partial<NeonSyncStatusSnapshot>;
    const configured = isNeonConfigured();
    return {
      ...base,
      ...raw,
      configured,
      state: !configured ? 'unconfigured' : raw.state === 'syncing' ? 'idle' : raw.state || 'idle',
      maxRetries: MAX_SYNC_RETRIES,
      maxNeonMediaBytes: getMaxNeonMediaBytes(),
      syncInFlight: false,
      pendingSync: false,
      mediaSkippedLargeFiles: Array.isArray(raw.mediaSkippedLargeFiles)
        ? raw.mediaSkippedLargeFiles.slice(0, 50).map(String)
        : [],
    };
  } catch {
    return base;
  }
}

let syncStatus: NeonSyncStatusSnapshot = loadPersistedSyncStatus();

function persistLocalSyncStatus(): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${STATUS_FILE_PATH}.tmp-${crypto.randomUUID()}`;
    fs.writeFileSync(tmpPath, JSON.stringify(syncStatus, null, 2), 'utf8');
    fs.renameSync(tmpPath, STATUS_FILE_PATH);
  } catch (err) {
    console.warn(`[neon] Status file persist warning: ${sanitizeError(err)}`);
  }
}

async function persistRemoteSyncStatus(client: pg.Pool): Promise<void> {
  try {
    await client.query(
      `INSERT INTO prepex_sync_state (id, status_json, updated_at)
       VALUES (1, $1::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET status_json = EXCLUDED.status_json, updated_at = NOW()`,
      [JSON.stringify(syncStatus)]
    );
  } catch (err) {
    console.warn(`[neon] Remote status persist warning: ${sanitizeError(err)}`);
  }
}

function updateSyncStatus(patch: Partial<NeonSyncStatusSnapshot>): void {
  syncStatus = {
    ...syncStatus,
    ...patch,
    configured: isNeonConfigured(),
    maxRetries: MAX_SYNC_RETRIES,
    retriesRemaining: Math.max(0, MAX_SYNC_RETRIES - (patch.retryAttempt ?? syncStatus.retryAttempt)),
    maxNeonMediaBytes: getMaxNeonMediaBytes(),
    syncInFlight: syncInFlight !== null,
    pendingSync: syncPendingAgain || syncTimer !== null,
    updatedAt: new Date().toISOString(),
  };
  persistLocalSyncStatus();
}

export function getNeonSyncStatus(): NeonSyncStatusSnapshot {
  return {
    ...syncStatus,
    configured: isNeonConfigured(),
    maxRetries: MAX_SYNC_RETRIES,
    retriesRemaining: Math.max(0, MAX_SYNC_RETRIES - syncStatus.retryAttempt),
    maxNeonMediaBytes: getMaxNeonMediaBytes(),
    syncInFlight: syncInFlight !== null,
    pendingSync: syncPendingAgain || syncTimer !== null,
    mediaSkippedLargeFiles: [...syncStatus.mediaSkippedLargeFiles],
  };
}

export function computeBackoffDelayMs(attempt: number, withJitter = true): number {
  const safeAttempt = Math.max(1, Math.min(attempt, MAX_SYNC_RETRIES));
  const exp = BASE_RETRY_DELAY_MS * Math.pow(2, safeAttempt - 1);
  if (!withJitter) return exp;
  const jitter = exp * 0.15 * (Math.random() * 2 - 1);
  return Math.max(1000, Math.round(exp + jitter));
}

function getConnectionString(): string | null {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url) return null;
  if (!url.startsWith('postgres://') && !url.startsWith('postgresql://')) return null;
  return url;
}

function isLocalPostgresUrl(connectionString: string): boolean {
  try {
    const parsed = new URL(connectionString);
    return ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function getPool(): pg.Pool | null {
  const connectionString = getConnectionString();
  if (!connectionString) return null;
  if (pool && poolKey === connectionString) return pool;

  const isLocal = isLocalPostgresUrl(connectionString);
  pool = new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: true },
    max: 3,
    idleTimeoutMillis: 15000,
    connectionTimeoutMillis: 10000,
  });
  pool.on('error', (err) => {
    console.warn(`[neon] Idle client warning: ${sanitizeError(err)}`);
  });
  poolKey = connectionString;
  return pool;
}

function sanitizeError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  // Strip any accidental credential URI leakage
  return msg.replace(/postgres(ql)?:\/\/\S+/gi, '[postgres-url]').slice(0, 220);
}

function safeTargetFile(baseDir: string, filename: string): string | null {
  const cleanName = path.basename(filename);
  if (!cleanName || cleanName === '.' || cleanName === '..') return null;
  const resolved = path.resolve(baseDir, cleanName);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

export function streamFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

async function ensureNeonTables(client: pg.Pool): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS prepex_db_snapshots (
      id BIGSERIAL PRIMARY KEY,
      snapshot_gzip BYTEA NOT NULL,
      sha256 TEXT NOT NULL UNIQUE,
      size_bytes INTEGER NOT NULL,
      compressed_bytes INTEGER NOT NULL,
      table_count INTEGER NOT NULL DEFAULT 0,
      row_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await client.query(`
    CREATE TABLE IF NOT EXISTS prepex_media_files (
      folder TEXT NOT NULL CHECK (folder IN ('covers', 'audio')),
      filename TEXT NOT NULL,
      content BYTEA NOT NULL,
      sha256 TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (folder, filename)
    );
  `);
  await client.query(`
    CREATE TABLE IF NOT EXISTS prepex_sync_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      status_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

function collectRowSummary(sqlitePath: string): { tableCount: number; summary: Record<string, number> } {
  const summary: Record<string, number> = {};
  const ro = new DatabaseSync(sqlitePath, { readOnly: true });
  try {
    const tables = ro
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all() as Array<{ name: string }>;
    for (const { name } of tables) {
      if (!/^[a-zA-Z0-9_]+$/.test(name)) continue;
      const row = ro.prepare(`SELECT COUNT(*) as c FROM "${name}"`).get() as { c: number } | undefined;
      if (row && Number(row.c) > 0) summary[name] = Number(row.c);
    }
    return { tableCount: tables.length, summary };
  } finally {
    ro.close();
  }
}

export function isNeonConfigured(): boolean {
  return getConnectionString() !== null;
}

function clearRetryTimer(): void {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

function scheduleRetryAfterFailure(errorMessage: string): void {
  const nextAttempt = syncStatus.retryAttempt + 1;
  const consecutiveFailures = syncStatus.consecutiveFailures + 1;
  const now = new Date().toISOString();

  if (shuttingDown || nextAttempt > MAX_SYNC_RETRIES) {
    clearRetryTimer();
    updateSyncStatus({
      state: 'error',
      lastFailureAt: now,
      lastError: errorMessage,
      consecutiveFailures,
      retryAttempt: MAX_SYNC_RETRIES,
      nextRetryAt: null,
    });
    return;
  }

  const delayMs = computeBackoffDelayMs(nextAttempt);
  const nextRetryAt = new Date(Date.now() + delayMs).toISOString();
  clearRetryTimer();
  updateSyncStatus({
    state: 'retrying',
    lastFailureAt: now,
    lastError: errorMessage,
    consecutiveFailures,
    retryAttempt: nextAttempt,
    nextRetryAt,
  });

  console.warn(
    `[neon] Sync retry ${nextAttempt}/${MAX_SYNC_RETRIES} scheduled in ${Math.round(delayMs / 1000)}s.`
  );
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (!shuttingDown) {
      void syncNowToNeon();
    }
  }, delayMs);
  retryTimer.unref?.();
}

/**
 * Restores the latest verified SQLite snapshot and uploaded media files from Neon PostgreSQL
 * strictly before server/db.ts opens ./data/prepex.db. Safe no-op when DATABASE_URL is unset.
 */
export function restoreFromNeonBeforeDbOpen(): Promise<boolean> {
  if (!restorePromise) {
    restorePromise = runRestoreFromNeonBeforeDbOpen();
  }
  return restorePromise;
}

async function runRestoreFromNeonBeforeDbOpen(): Promise<boolean> {
  const client = getPool();
  if (!client) return false;

  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  fs.mkdirSync(COVERS_DIR, { recursive: true });

  try {
    await ensureNeonTables(client);

    // Load remote persistent sync status if newer than local copy
    try {
      const stateRes = await client.query<{ status_json: Partial<NeonSyncStatusSnapshot> }>(
        'SELECT status_json FROM prepex_sync_state WHERE id = 1'
      );
      const remote = stateRes.rows[0]?.status_json;
      if (remote && (!syncStatus.updatedAt || String(remote.updatedAt || '') > syncStatus.updatedAt)) {
        updateSyncStatus({
          lastSuccessAt: remote.lastSuccessAt ?? syncStatus.lastSuccessAt,
          lastFailureAt: remote.lastFailureAt ?? syncStatus.lastFailureAt,
          lastError: remote.lastError ?? syncStatus.lastError,
          lastMatchedTables: remote.lastMatchedTables ?? syncStatus.lastMatchedTables,
          lastSqliteTables: remote.lastSqliteTables ?? syncStatus.lastSqliteTables,
          lastSnapshotBytes: remote.lastSnapshotBytes ?? syncStatus.lastSnapshotBytes,
          lastSnapshotSha256: remote.lastSnapshotSha256 ?? syncStatus.lastSnapshotSha256,
        });
      }
    } catch {
      // Non-fatal: continue snapshot restore
    }

    const latestRes = await client.query<{
      snapshot_gzip: Buffer;
      sha256: string;
      size_bytes: number;
    }>(
      'SELECT snapshot_gzip, sha256, size_bytes FROM prepex_db_snapshots ORDER BY id DESC LIMIT 1'
    );

    if (latestRes.rows.length > 0) {
      const row = latestRes.rows[0];
      const rawBuffer = zlib.gunzipSync(row.snapshot_gzip);
      const actualSha = crypto.createHash('sha256').update(rawBuffer).digest('hex');

      if (actualSha !== row.sha256) {
        const msg = 'Latest snapshot checksum mismatch; keeping local database.';
        console.warn(`[neon] ${msg}`);
        updateSyncStatus({ state: 'error', lastFailureAt: new Date().toISOString(), lastError: msg });
        return false;
      }

      const tmpPath = path.join(os.tmpdir(), `prepex-restore-${crypto.randomUUID()}.db`);
      fs.writeFileSync(tmpPath, rawBuffer);
      try {
        const checkDb = new DatabaseSync(tmpPath, { readOnly: true });
        const check = checkDb.prepare('PRAGMA integrity_check;').all() as Array<{ integrity_check?: string }>;
        checkDb.close();
        if (check[0]?.integrity_check !== 'ok') {
          const msg = 'Snapshot integrity check failed; keeping local database.';
          console.warn(`[neon] ${msg}`);
          fs.unlinkSync(tmpPath);
          updateSyncStatus({ state: 'error', lastFailureAt: new Date().toISOString(), lastError: msg });
          return false;
        }
      } catch (verifyErr) {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
        const msg = `Snapshot verification failed: ${sanitizeError(verifyErr)}`;
        console.warn(`[neon] ${msg}`);
        updateSyncStatus({ state: 'error', lastFailureAt: new Date().toISOString(), lastError: msg });
        return false;
      }

      // Remove stale WAL/SHM files before atomically replacing prepex.db
      for (const suffix of ['-wal', '-shm']) {
        const sidecar = `${DB_PATH}${suffix}`;
        if (fs.existsSync(sidecar)) fs.unlinkSync(sidecar);
      }
      const atomicDest = `${DB_PATH}.restoring-${crypto.randomUUID()}`;
      fs.copyFileSync(tmpPath, atomicDest);
      fs.renameSync(atomicDest, DB_PATH);
      fs.unlinkSync(tmpPath);
      lastUploadedDbSha256 = actualSha;
      initialSyncDone = true;
      console.log(`[neon] Restored database snapshot (${rawBuffer.byteLength} bytes).`);
    } else {
      console.log('[neon] Connected to Neon PostgreSQL (no snapshot yet; will upload current database).');
    }

    // Restore uploaded covers & audio files from Neon (stream write metadata safely)
    const mediaRes = await client.query<{
      folder: 'covers' | 'audio';
      filename: string;
      content: Buffer;
      sha256: string;
    }>('SELECT folder, filename, content, sha256 FROM prepex_media_files');

    let restoredFiles = 0;
    for (const file of mediaRes.rows) {
      const baseDir = file.folder === 'audio' ? AUDIO_DIR : COVERS_DIR;
      const target = safeTargetFile(baseDir, file.filename);
      if (!target) continue;
      const atomicFile = `${target}.restoring-${crypto.randomUUID()}`;
      fs.writeFileSync(atomicFile, file.content);
      fs.renameSync(atomicFile, target);
      lastSyncedMediaHashes.set(`${file.folder}/${path.basename(file.filename)}`, file.sha256);
      restoredFiles += 1;
    }
    if (restoredFiles > 0) {
      console.log(`[neon] Restored ${restoredFiles} uploaded media file(s).`);
    }

    return true;
  } catch (err) {
    const msg = `Restore skipped (${sanitizeError(err)}); continuing with local SQLite.`;
    console.warn(`[neon] ${msg}`);
    updateSyncStatus({
      lastFailureAt: new Date().toISOString(),
      lastError: msg,
    });
    return false;
  }
}

async function syncMediaDirectory(
  client: pg.Pool,
  folder: 'covers' | 'audio',
  dirPath: string
): Promise<{ syncedCount: number; skippedLarge: string[]; warnings: string[] }> {
  const skippedLarge: string[] = [];
  const warnings: string[] = [];
  let syncedCount = 0;
  if (!fs.existsSync(dirPath)) return { syncedCount, skippedLarge, warnings };

  const maxBytes = getMaxNeonMediaBytes();
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const localNames = new Set<string>();

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const filename = path.basename(entry.name);
    if (filename.includes('.restoring-')) continue;
    const fullPath = safeTargetFile(dirPath, filename);
    if (!fullPath) continue;
    localNames.add(filename);

    const cacheKey = `${folder}/${filename}`;
    try {
      const stat = fs.statSync(fullPath);
      if (stat.size > maxBytes) {
        const mb = (stat.size / (1024 * 1024)).toFixed(1);
        const capMb = (maxBytes / (1024 * 1024)).toFixed(0);
        skippedLarge.push(`${folder}/${filename} (${mb}MB > ${capMb}MB cap; kept locally)`);
        warnings.push(`Skipped large file ${folder}/${filename} (${mb}MB); kept locally to protect Neon quota.`);
        continue;
      }

      // Stream-hash first so unchanged files are NEVER loaded into RAM
      const sha256 = await streamFileSha256(fullPath);
      if (lastSyncedMediaHashes.get(cacheKey) === sha256) {
        syncedCount += 1;
        continue;
      }

      const content = fs.readFileSync(fullPath);
      await client.query(
        `INSERT INTO prepex_media_files (folder, filename, content, sha256, size_bytes, updated_at)
         VALUES ($1, $2, $3, $4, $5, NOW())
         ON CONFLICT (folder, filename) DO UPDATE SET
           content = EXCLUDED.content,
           sha256 = EXCLUDED.sha256,
           size_bytes = EXCLUDED.size_bytes,
           updated_at = NOW()`,
        [folder, filename, content, sha256, content.byteLength]
      );
      lastSyncedMediaHashes.set(cacheKey, sha256);
      syncedCount += 1;
    } catch (fileErr) {
      // Never delete or lose local files if a Neon media upload fails
      warnings.push(`Media upload warning for ${cacheKey}: ${sanitizeError(fileErr)}`);
    }
  }

  // Prune files deleted locally from Neon as well
  for (const key of Array.from(lastSyncedMediaHashes.keys())) {
    if (!key.startsWith(`${folder}/`)) continue;
    const filename = key.slice(folder.length + 1);
    if (!localNames.has(filename)) {
      try {
        await client.query('DELETE FROM prepex_media_files WHERE folder = $1 AND filename = $2', [
          folder,
          filename,
        ]);
        lastSyncedMediaHashes.delete(key);
      } catch (delErr) {
        warnings.push(`Media delete sync warning for ${key}: ${sanitizeError(delErr)}`);
      }
    }
  }

  return { syncedCount, skippedLarge, warnings };
}

/**
 * Takes an atomic WAL-consistent SQLite snapshot via VACUUM INTO, compresses it with gzip,
 * stores it versioned in Neon PostgreSQL, mirrors all 45 normalized tables (including safe DELETEs and UNIQUEs),
 * syncs media files with streaming hash & quota guards, and tracks persistent sync status with exponential backoff.
 */
export async function syncNowToNeon(options?: { forceMirror?: boolean }): Promise<boolean> {
  const client = getPool();
  if (!client) return false;

  if (syncInFlight) {
    syncPendingAgain = true;
    return syncInFlight;
  }

  clearRetryTimer();
  const startedMs = Date.now();
  syncInFlight = (async () => {
    const tmpPath = path.join(os.tmpdir(), `prepex-snap-${crypto.randomUUID()}.db`);
    updateSyncStatus({ state: 'syncing', syncInFlight: true });

    try {
      await ensureNeonTables(client);

      // Atomic snapshot including WAL transactions
      const srcDb = new DatabaseSync(DB_PATH);
      try {
        srcDb.exec('PRAGMA busy_timeout = 5000;');
        srcDb.exec(`VACUUM INTO '${tmpPath.replace(/'/g, "''")}'`);
      } finally {
        srcDb.close();
      }

      const rawBuffer = fs.readFileSync(tmpPath);
      const sha256 = crypto.createHash('sha256').update(rawBuffer).digest('hex');

      let migratedMirrorRows = syncStatus.lastMigratedMirrorRows;
      let deletedMirrorRows = syncStatus.lastDeletedMirrorRows;
      let uniqueIndexesEnsured = syncStatus.lastUniqueIndexesEnsured;
      let matchedTables = syncStatus.lastMatchedTables;
      let sqliteTables = syncStatus.lastSqliteTables;
      let mirrorError: string | null = null;

      if (sha256 !== lastUploadedDbSha256 || options?.forceMirror) {
        const compressed = zlib.gzipSync(rawBuffer, { level: 6 });
        const { tableCount, summary } = collectRowSummary(tmpPath);

        await client.query(
          `INSERT INTO prepex_db_snapshots (snapshot_gzip, sha256, size_bytes, compressed_bytes, table_count, row_summary, created_at)
           VALUES ($1, $2, $3, $4, $5, $6::jsonb, NOW())
           ON CONFLICT (sha256) DO NOTHING`,
          [compressed, sha256, rawBuffer.byteLength, compressed.byteLength, tableCount, JSON.stringify(summary)]
        );

        await client.query(
          `DELETE FROM prepex_db_snapshots
           WHERE id NOT IN (
             SELECT id FROM prepex_db_snapshots ORDER BY id DESC LIMIT $1
           )`,
          [MAX_SNAPSHOTS_KEPT]
        );

        // Keep the 45 normalized PostgreSQL tables mirrored transactionally (with UNIQUEs + safe DELETE reconciliation)
        try {
          const mirReport = await runFullNeonMigration({
            dbPath: tmpPath,
            createBackup: false,
            pruneDeleted: true,
            existingPool: client,
          });
          migratedMirrorRows = mirReport.migratedRows;
          deletedMirrorRows = mirReport.deletedRows;
          uniqueIndexesEnsured = mirReport.uniqueIndexesEnsured;
          matchedTables = mirReport.matchedTables;
          sqliteTables = mirReport.sqliteTables;
          if (!mirReport.ok) {
            mirrorError = `Table parity mismatch: ${mirReport.matchedTables}/${mirReport.sqliteTables} matched`;
          }
          console.log(
            `[neon] Mirrored ${mirReport.matchedTables}/${mirReport.sqliteTables} tables (upserted=${mirReport.migratedRows}, deleted=${mirReport.deletedRows}, unique=${mirReport.uniqueIndexesEnsured}, ok=${mirReport.ok}).`
          );
        } catch (mirErr) {
          mirrorError = `Table mirror error: ${sanitizeError(mirErr)}`;
          console.warn(`[neon] ${mirrorError}`);
        }

        if (!mirrorError) {
          lastUploadedDbSha256 = sha256;
          initialSyncDone = true;
        }
      }

      const coversRes = await syncMediaDirectory(client, 'covers', COVERS_DIR);
      const audioRes = await syncMediaDirectory(client, 'audio', AUDIO_DIR);
      const skippedLarge = [...coversRes.skippedLarge, ...audioRes.skippedLarge];
      const allWarnings = [...coversRes.warnings, ...audioRes.warnings];
      const mediaSyncedCount = coversRes.syncedCount + audioRes.syncedCount;
      const lastMediaWarning = allWarnings.length > 0 ? allWarnings.join(' | ').slice(0, 320) : null;

      if (mirrorError) {
        await persistRemoteSyncStatus(client);
        scheduleRetryAfterFailure(mirrorError);
        return false;
      }

      updateSyncStatus({
        state: 'ok',
        lastSuccessAt: new Date().toISOString(),
        lastError: null,
        consecutiveFailures: 0,
        retryAttempt: 0,
        nextRetryAt: null,
        lastDurationMs: Date.now() - startedMs,
        lastSnapshotBytes: rawBuffer.byteLength,
        lastSnapshotSha256: sha256,
        lastMigratedMirrorRows: migratedMirrorRows,
        lastDeletedMirrorRows: deletedMirrorRows,
        lastUniqueIndexesEnsured: uniqueIndexesEnsured,
        lastMatchedTables: matchedTables,
        lastSqliteTables: sqliteTables,
        lastMediaWarning,
        mediaSkippedLargeFiles: skippedLarge,
        mediaSyncedCount,
      });
      await persistRemoteSyncStatus(client);
      return true;
    } catch (err) {
      const msg = sanitizeError(err);
      console.warn(`[neon] Sync failed: ${msg}`);
      scheduleRetryAfterFailure(msg);
      return false;
    } finally {
      if (fs.existsSync(tmpPath)) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // ignore cleanup failure
        }
      }
      syncInFlight = null;
      syncStatus.syncInFlight = false;
      if (syncPendingAgain && !shuttingDown) {
        syncPendingAgain = false;
        scheduleNeonSync();
      }
    }
  })();

  return syncInFlight;
}

export function scheduleNeonSync(): void {
  if (!isNeonConfigured() || shuttingDown) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    void syncNowToNeon();
  }, SYNC_DEBOUNCE_MS);
  syncStatus.pendingSync = true;
}

export async function flushNeonSync(): Promise<void> {
  shuttingDown = true;
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  clearRetryTimer();
  if (!isNeonConfigured()) return;

  // Never abort an in-flight sync prematurely; wait for it to finish cleanly first
  if (syncInFlight) {
    try {
      await syncInFlight;
    } catch {
      // handled below
    }
  }
  await syncNowToNeon();
}

export async function runUniqueIndexVerificationNow(): Promise<UniqueIndexReport> {
  const client = getPool();
  if (!client) {
    throw new Error('DATABASE_URL is not configured');
  }
  await ensureNeonTables(client);
  const report = await ensureNeonUniqueIndexesOnly(DB_PATH, client);
  const parity = await verifyNeonParity(DB_PATH, client);

  if (report.ok && parity.ok) {
    updateSyncStatus({
      state: 'ok',
      lastSuccessAt: report.checkedAt,
      lastError: null,
      consecutiveFailures: 0,
      retryAttempt: 0,
      nextRetryAt: null,
      lastUniqueIndexesEnsured: report.verifiedCount,
      lastMatchedTables: parity.matchedTables,
      lastSqliteTables: parity.sqliteTables,
      uniqueIndexReport: report,
    });
  } else {
    const issueMsg = !report.ok
      ? `UNIQUE index check: ${report.verifiedCount}/${report.totalRequired} verified, conflicts=${report.conflictCount}, errors=${report.errorCount}`
      : `Parity mismatch: ${parity.matchedTables}/${parity.sqliteTables} matched`;
    updateSyncStatus({
      state: 'error',
      lastFailureAt: report.checkedAt,
      lastError: issueMsg,
      lastUniqueIndexesEnsured: report.verifiedCount,
      lastMatchedTables: parity.matchedTables,
      lastSqliteTables: parity.sqliteTables,
      uniqueIndexReport: report,
    });
  }

  await persistRemoteSyncStatus(client);
  return report;
}

export function ensureInitialNeonSeed(): void {
  if (!isNeonConfigured()) return;
  void (async () => {
    const client = getPool();
    if (!client) return;
    try {
      await ensureNeonTables(client);
      const parity = await verifyNeonParity(DB_PATH, client);
      if (!parity.ok) {
        console.log(
          `[neon] Running full migration (${parity.matchedTables}/${parity.sqliteTables} tables currently matched)...`
        );
        const report = await runFullNeonMigration({
          dbPath: DB_PATH,
          createBackup: true,
          pruneDeleted: true,
          existingPool: client,
        });
        updateSyncStatus({
          lastMatchedTables: report.matchedTables,
          lastSqliteTables: report.sqliteTables,
          lastMigratedMirrorRows: report.migratedRows,
          lastDeletedMirrorRows: report.deletedRows,
          lastUniqueIndexesEnsured: report.uniqueIndexesEnsured,
        });
        console.log(
          `[neon] Migration complete: ${report.matchedTables}/${report.sqliteTables} tables matched, ${report.totalNeonRows}/${report.totalSqliteRows} rows verified, deleted=${report.deletedRows}, unique=${report.uniqueIndexesEnsured}, backup=${report.backupPath || 'none'}.`
        );
      } else {
        // Tables already match 45/45: run ONLY the narrow non-destructive UNIQUE index verification/creation
        const uqReport = await runUniqueIndexVerificationNow();
        console.log(
          `[neon] All ${parity.matchedTables}/${parity.sqliteTables} Neon tables verified (${parity.totalNeonRows} rows); UNIQUE indexes ${uqReport.verifiedCount}/${uqReport.totalRequired} verified (created=${uqReport.createdCount}, existing=${uqReport.alreadyExistsCount}, conflicts=${uqReport.conflictCount}).`
        );
      }
      if (!initialSyncDone) {
        await syncNowToNeon();
      }
    } catch (err) {
      const msg = sanitizeError(err);
      console.warn(`[neon] Initial migration check skipped: ${msg}`);
      scheduleRetryAfterFailure(`Initial check failed: ${msg}`);
    }
  })();
}
