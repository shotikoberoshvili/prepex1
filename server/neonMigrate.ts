import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';

const { Pool } = pg;

export interface TableColumnInfo {
  name: string;
  sqliteType: string;
  pgType: string;
  notNull: boolean;
  defaultValue: string | null;
  pkOrder: number;
}

export interface TableFkInfo {
  from: string;
  targetTable: string;
  to: string;
  onDelete: string;
}

export interface TableSchemaInfo {
  name: string;
  columns: TableColumnInfo[];
  pkColumns: string[];
  uniqueConstraints: string[][];
  foreignKeys: TableFkInfo[];
  rowCount: number;
}

export interface TableParityReport {
  table: string;
  sqliteCount: number;
  neonCount: number;
  pkMatch: boolean;
  missingIds: number;
  extraIds: number;
}

export interface MigrationReport {
  ok: boolean;
  startedAt: string;
  finishedAt: string;
  backupPath: string | null;
  sqliteTables: number;
  neonTables: number;
  totalSqliteRows: number;
  totalNeonRows: number;
  migratedRows: number;
  deletedRows: number;
  uniqueIndexesEnsured: number;
  matchedTables: number;
  mismatches: TableParityReport[];
  tables: TableParityReport[];
}

export interface LocalBackupInfo {
  name: string;
  kind: 'full-folder' | 'pre-migration' | 'pre-hardening' | 'other';
  sizeBytes: number;
  updatedAt: string;
}

export interface UniqueIndexCheckItem {
  table: string;
  columns: string[];
  indexName: string;
  status: 'already_exists' | 'created' | 'conflict_skipped' | 'table_missing' | 'error';
  existsInNeon: boolean;
  duplicateConflicts: number;
  neonRowsBefore: number;
  neonRowsAfter: number;
  indexDef: string | null;
  error?: string;
}

export interface UniqueIndexReport {
  ok: boolean;
  checkedAt: string;
  totalRequired: number;
  verifiedCount: number;
  createdCount: number;
  alreadyExistsCount: number;
  conflictCount: number;
  errorCount: number;
  items: UniqueIndexCheckItem[];
}

const IDENT_RE = /^[a-zA-Z0-9_]+$/;
const SAFE_DEFAULT_RE = /^('(?:''|[^'])*'|-?\d+(?:\.\d+)?|NULL)$/i;
const VALID_ON_DELETE = new Set(['CASCADE', 'SET NULL', 'RESTRICT', 'NO ACTION']);

function quoteIdent(name: string): string {
  if (!IDENT_RE.test(name)) {
    throw new Error(`Unsafe SQL identifier: ${name}`);
  }
  return `"${name}"`;
}

function mapSqliteTypeToPg(sqliteType: string): string {
  const t = (sqliteType || 'TEXT').toUpperCase();
  if (t.includes('INT')) return 'BIGINT';
  if (t.includes('REAL') || t.includes('FLOA') || t.includes('DOUB')) return 'DOUBLE PRECISION';
  if (t.includes('BLOB')) return 'BYTEA';
  return 'TEXT';
}

function sanitizeError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.replace(/postgres(ql)?:\/\/\S+/gi, '[postgres-url]').slice(0, 220);
}

function isLocalPostgresUrl(connectionString: string): boolean {
  try {
    const parsed = new URL(connectionString);
    return ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function createNeonPool(): pg.Pool | null {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url || (!url.startsWith('postgres://') && !url.startsWith('postgresql://'))) {
    return null;
  }
  return new Pool({
    connectionString: url,
    ssl: isLocalPostgresUrl(url) ? false : { rejectUnauthorized: true },
    max: 3,
    connectionTimeoutMillis: 12000,
    idleTimeoutMillis: 15000,
  });
}

/**
 * Introspects all user tables, columns, primary keys, and foreign keys from SQLite
 * and returns them in topological parent-before-child order.
 */
export function introspectSqliteSchema(dbPath: string): TableSchemaInfo[] {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const rawTables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all() as Array<{ name: string }>;

    const tableMap = new Map<string, TableSchemaInfo>();
    for (const { name } of rawTables) {
      if (!IDENT_RE.test(name)) continue;

      const rawCols = db.prepare(`PRAGMA table_info(${quoteIdent(name)})`).all() as Array<{
        name: string;
        type: string;
        notnull: number;
        dflt_value: string | null;
        pk: number;
      }>;
      const rawFks = db.prepare(`PRAGMA foreign_key_list(${quoteIdent(name)})`).all() as Array<{
        table: string;
        from: string;
        to: string;
        on_delete: string;
      }>;
      const cntRow = db.prepare(`SELECT COUNT(*) as c FROM ${quoteIdent(name)}`).get() as { c: number };

      const columns: TableColumnInfo[] = rawCols.map((c) => ({
        name: c.name,
        sqliteType: c.type || 'TEXT',
        pgType: mapSqliteTypeToPg(c.type),
        notNull: Number(c.notnull) === 1,
        defaultValue: c.dflt_value !== null && SAFE_DEFAULT_RE.test(c.dflt_value.trim()) ? c.dflt_value.trim() : null,
        pkOrder: Number(c.pk) || 0,
      }));

      const pkColumns = columns
        .filter((c) => c.pkOrder > 0)
        .sort((a, b) => a.pkOrder - b.pkOrder)
        .map((c) => c.name);

      const foreignKeys: TableFkInfo[] = rawFks
        .filter((f) => IDENT_RE.test(f.table) && IDENT_RE.test(f.from) && IDENT_RE.test(f.to))
        .map((f) => ({
          from: f.from,
          targetTable: f.table,
          to: f.to,
          onDelete: VALID_ON_DELETE.has((f.on_delete || '').toUpperCase())
            ? f.on_delete.toUpperCase()
            : 'NO ACTION',
        }));

      const rawIndexes = db.prepare(`PRAGMA index_list(${quoteIdent(name)})`).all() as Array<{
        name: string;
        unique: number;
        origin: string;
      }>;
      const uniqueConstraints: string[][] = [];
      const seenUniqueKeys = new Set<string>();
      for (const idx of rawIndexes) {
        if (Number(idx.unique) !== 1 || idx.origin === 'pk') continue;
        if (!IDENT_RE.test(idx.name)) continue;
        const idxCols = db
          .prepare(`PRAGMA index_info(${quoteIdent(idx.name)})`)
          .all() as Array<{ seqno: number; name: string | null }>;
        const colList = idxCols
          .sort((a, b) => Number(a.seqno) - Number(b.seqno))
          .map((c) => c.name || '')
          .filter((c) => IDENT_RE.test(c));
        if (colList.length > 0) {
          const sig = colList.join(',');
          if (!seenUniqueKeys.has(sig)) {
            seenUniqueKeys.add(sig);
            uniqueConstraints.push(colList);
          }
        }
      }

      tableMap.set(name, {
        name,
        columns,
        pkColumns,
        uniqueConstraints,
        foreignKeys,
        rowCount: Number(cntRow.c || 0),
      });
    }

    // Topological sort so parent tables are always created & inserted before child tables
    const ordered: TableSchemaInfo[] = [];
    const visited = new Set<string>();
    const visiting = new Set<string>();

    function visit(tableName: string): void {
      if (visited.has(tableName) || visiting.has(tableName)) return;
      const info = tableMap.get(tableName);
      if (!info) return;
      visiting.add(tableName);
      for (const fk of info.foreignKeys) {
        if (fk.targetTable !== tableName && tableMap.has(fk.targetTable)) {
          visit(fk.targetTable);
        }
      }
      visiting.delete(tableName);
      visited.add(tableName);
      ordered.push(info);
    }

    for (const name of tableMap.keys()) {
      visit(name);
    }
    return ordered;
  } finally {
    db.close();
  }
}

export function buildCreateTableSql(table: TableSchemaInfo): string {
  const parts: string[] = [];

  for (const col of table.columns) {
    let def = `${quoteIdent(col.name)} ${col.pgType}`;
    if (col.notNull) def += ' NOT NULL';
    if (col.defaultValue !== null) {
      def += ` DEFAULT ${col.defaultValue}`;
    }
    parts.push(def);
  }

  if (table.pkColumns.length > 0) {
    parts.push(`PRIMARY KEY (${table.pkColumns.map(quoteIdent).join(', ')})`);
  }

  for (const uqCols of table.uniqueConstraints) {
    parts.push(`UNIQUE (${uqCols.map(quoteIdent).join(', ')})`);
  }

  for (const fk of table.foreignKeys) {
    parts.push(
      `FOREIGN KEY (${quoteIdent(fk.from)}) REFERENCES ${quoteIdent(fk.targetTable)} (${quoteIdent(fk.to)}) ON DELETE ${fk.onDelete}`
    );
  }

  return `CREATE TABLE IF NOT EXISTS ${quoteIdent(table.name)} (\n  ${parts.join(',\n  ')}\n);`;
}

function buildUniqueIndexName(tableName: string, cols: string[]): string {
  // PostgreSQL identifiers max 63 chars; append short hash when needed to stay collision-free
  const base = `uq_${tableName}_${cols.join('_')}`;
  if (base.length <= 63) return base;
  const hash = crypto.createHash('sha256').update(base).digest('hex').slice(0, 8);
  return `${base.slice(0, 54)}_${hash}`;
}

function verifySqliteBackupFile(filePath: string): boolean {
  try {
    const verify = new DatabaseSync(filePath, { readOnly: true });
    try {
      const check = verify.prepare('PRAGMA integrity_check;').all() as Array<{ integrity_check?: string }>;
      return check[0]?.integrity_check === 'ok';
    } finally {
      verify.close();
    }
  } catch {
    return false;
  }
}

export function listLocalBackups(backupDir?: string): LocalBackupInfo[] {
  const dir = backupDir || path.resolve(process.cwd(), 'data', 'backups');
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: LocalBackupInfo[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name.startsWith('prepex-backup-')) {
      const dbFile = path.join(fullPath, 'prepex.db');
      const stat = fs.existsSync(dbFile) ? fs.statSync(dbFile) : fs.statSync(fullPath);
      results.push({
        name: entry.name,
        kind: 'full-folder',
        sizeBytes: stat.size,
        updatedAt: stat.mtime.toISOString(),
      });
    } else if (entry.isFile() && entry.name.endsWith('.db')) {
      const stat = fs.statSync(fullPath);
      const kind: LocalBackupInfo['kind'] = entry.name.startsWith('prepex-pre-migration-')
        ? 'pre-migration'
        : entry.name.startsWith('prepex-pre-hardening-') || entry.name.startsWith('prepex-pre-unique-idx-')
          ? 'pre-hardening'
          : 'other';
      results.push({
        name: entry.name,
        kind,
        sizeBytes: stat.size,
        updatedAt: stat.mtime.toISOString(),
      });
    }
  }

  return results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/**
 * Safely rotates old auto-generated backup files in data/backups/.
 * Never deletes full audit folders (prepex-backup-*), never deletes the sole backup,
 * and verifies that the newest kept backup passes PRAGMA integrity_check before removing anything.
 */
export function rotateLocalBackups(options?: {
  backupDir?: string;
  keepPreMigration?: number;
  keepPreHardening?: number;
}): { removed: string[]; kept: number; abortedReason?: string } {
  const dir = options?.backupDir || path.resolve(process.cwd(), 'data', 'backups');
  const keepPreMigration = Math.max(2, options?.keepPreMigration ?? 5);
  const keepPreHardening = Math.max(2, options?.keepPreHardening ?? 3);
  if (!fs.existsSync(dir)) return { removed: [], kept: 0 };

  const all = listLocalBackups(dir);
  const preMigration = all.filter((b) => b.kind === 'pre-migration');
  const preHardening = all.filter((b) => b.kind === 'pre-hardening');
  const removed: string[] = [];

  const pruneGroup = (items: LocalBackupInfo[], keepCount: number, label: string): string | undefined => {
    if (items.length <= keepCount) return undefined;
    const newestPath = path.join(dir, items[0].name);
    if (!verifySqliteBackupFile(newestPath)) {
      return `Aborted ${label} rotation: newest backup failed integrity check (${items[0].name})`;
    }
    for (const stale of items.slice(keepCount)) {
      const target = path.resolve(dir, path.basename(stale.name));
      if (!target.startsWith(dir + path.sep)) continue;
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
        removed.push(stale.name);
      }
    }
    return undefined;
  };

  const r1 = pruneGroup(preMigration, keepPreMigration, 'pre-migration');
  const r2 = pruneGroup(preHardening, keepPreHardening, 'pre-hardening');
  const abortedReason = r1 || r2;
  return {
    removed,
    kept: all.length - removed.length,
    ...(abortedReason ? { abortedReason } : {}),
  };
}

function createPreMigrationBackup(dbPath: string): string | null {
  try {
    const backupDir = path.resolve(process.cwd(), 'data', 'backups');
    fs.mkdirSync(backupDir, { recursive: true });
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    const destPath = path.join(backupDir, `prepex-pre-migration-${ts}.db`);
    const src = new DatabaseSync(dbPath);
    try {
      src.exec('PRAGMA busy_timeout = 5000;');
      src.exec(`VACUUM INTO '${destPath.replace(/'/g, "''")}'`);
    } finally {
      src.close();
    }
    if (!verifySqliteBackupFile(destPath)) {
      fs.unlinkSync(destPath);
      throw new Error('Pre-migration backup failed integrity check');
    }
    rotateLocalBackups({ backupDir });
    return path.relative(process.cwd(), destPath);
  } catch (err) {
    console.warn(`[neon-migrate] Pre-migration backup warning: ${sanitizeError(err)}`);
    return null;
  }
}

function makePkKey(row: Record<string, unknown>, pkColumns: string[]): string {
  return pkColumns.map((col) => String(row[col] ?? '')).join('\u0000');
}

/**
 * Verifies table counts and primary-key IDs between local SQLite and Neon PostgreSQL.
 */
export async function verifyNeonParity(
  dbPath: string,
  existingPool?: pg.Pool
): Promise<{
  ok: boolean;
  sqliteTables: number;
  neonTables: number;
  totalSqliteRows: number;
  totalNeonRows: number;
  matchedTables: number;
  mismatches: TableParityReport[];
  tables: TableParityReport[];
}> {
  const pool = existingPool || createNeonPool();
  if (!pool) {
    throw new Error('DATABASE_URL is not configured');
  }
  const ownPool = !existingPool;

  try {
    const schema = introspectSqliteSchema(dbPath);
    const sqlite = new DatabaseSync(dbPath, { readOnly: true });
    const neonTablesRes = await pool.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
    );
    const neonTableSet = new Set(neonTablesRes.rows.map((r) => r.table_name));

    const tables: TableParityReport[] = [];
    const mismatches: TableParityReport[] = [];
    let totalSqliteRows = 0;
    let totalNeonRows = 0;
    let matchedTables = 0;

    try {
      for (const tbl of schema) {
        const sqliteCount = tbl.rowCount;
        totalSqliteRows += sqliteCount;

        if (!neonTableSet.has(tbl.name)) {
          const entry: TableParityReport = {
            table: tbl.name,
            sqliteCount,
            neonCount: -1,
            pkMatch: false,
            missingIds: sqliteCount,
            extraIds: 0,
          };
          tables.push(entry);
          mismatches.push(entry);
          continue;
        }

        const neonCntRes = await pool.query<{ c: string }>(
          `SELECT COUNT(*)::text as c FROM ${quoteIdent(tbl.name)}`
        );
        const neonCount = Number(neonCntRes.rows[0]?.c || 0);
        totalNeonRows += neonCount;

        let missingIds = 0;
        let extraIds = 0;
        let pkMatch = sqliteCount === neonCount;

        if (tbl.pkColumns.length > 0 && sqliteCount <= 5000 && neonCount <= 5000) {
          const pkSelect = tbl.pkColumns.map(quoteIdent).join(', ');
          const sqliteRows = sqlite
            .prepare(`SELECT ${pkSelect} FROM ${quoteIdent(tbl.name)}`)
            .all() as Array<Record<string, unknown>>;
          const neonRows = (await pool.query(`SELECT ${pkSelect} FROM ${quoteIdent(tbl.name)}`))
            .rows as Array<Record<string, unknown>>;

          const sSet = new Set(sqliteRows.map((r) => makePkKey(r, tbl.pkColumns)));
          const nSet = new Set(neonRows.map((r) => makePkKey(r, tbl.pkColumns)));

          for (const k of sSet) if (!nSet.has(k)) missingIds += 1;
          for (const k of nSet) if (!sSet.has(k)) extraIds += 1;
          pkMatch = missingIds === 0 && extraIds === 0;
        }

        const entry: TableParityReport = {
          table: tbl.name,
          sqliteCount,
          neonCount,
          pkMatch,
          missingIds,
          extraIds,
        };
        tables.push(entry);
        if (sqliteCount === neonCount && pkMatch) {
          matchedTables += 1;
        } else {
          mismatches.push(entry);
        }
      }
    } finally {
      sqlite.close();
    }

    return {
      ok: mismatches.length === 0,
      sqliteTables: schema.length,
      neonTables: tables.filter((t) => t.neonCount >= 0).length,
      totalSqliteRows,
      totalNeonRows,
      matchedTables,
      mismatches,
      tables,
    };
  } finally {
    if (ownPool) await pool.end();
  }
}

/**
 * Safely creates/updates all 45 normalized tables in Neon PostgreSQL (idempotent, preserves PKs, UNIQUEs, FKs and IDs),
 * upserts every row from SQLite, optionally prunes rows deleted in SQLite in safe reverse-topological order,
 * and verifies full row-count + PK parity.
 */
export async function runFullNeonMigration(options?: {
  dbPath?: string;
  createBackup?: boolean;
  pruneDeleted?: boolean;
  existingPool?: pg.Pool;
}): Promise<MigrationReport> {
  const dbPath = options?.dbPath || path.resolve(process.cwd(), 'data', 'prepex.db');
  const pool = options?.existingPool || createNeonPool();
  if (!pool) {
    throw new Error('DATABASE_URL is not configured');
  }
  const ownPool = !options?.existingPool;
  const shouldPrune = options?.pruneDeleted === true;
  const startedAt = new Date().toISOString();
  const backupPath = options?.createBackup !== false ? createPreMigrationBackup(dbPath) : null;

  try {
    const schema = introspectSqliteSchema(dbPath);
    const totalSqliteCheck = schema.reduce((acc, t) => acc + t.rowCount, 0);
    const client = await pool.connect();
    let migratedRows = 0;
    let deletedRows = 0;
    let uniqueIndexesEnsured = 0;

    try {
      await client.query('BEGIN');

      await client.query(`
        CREATE TABLE IF NOT EXISTS prepex_migration_log (
          id TEXT PRIMARY KEY,
          started_at TIMESTAMPTZ NOT NULL,
          finished_at TIMESTAMPTZ NOT NULL,
          sqlite_tables INTEGER NOT NULL,
          total_rows INTEGER NOT NULL,
          matched_tables INTEGER NOT NULL,
          status TEXT NOT NULL,
          report_json JSONB NOT NULL DEFAULT '{}'::jsonb
        );
      `);

      // 1. Create tables in parent-before-child topological order + additive column & UNIQUE index sync
      for (const tbl of schema) {
        await client.query(buildCreateTableSql(tbl));
        const existingColsRes = await client.query<{ column_name: string }>(
          `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`,
          [tbl.name]
        );
        const existingCols = new Set(existingColsRes.rows.map((r) => r.column_name));
        for (const col of tbl.columns) {
          if (!existingCols.has(col.name)) {
            let alter = `ALTER TABLE ${quoteIdent(tbl.name)} ADD COLUMN IF NOT EXISTS ${quoteIdent(col.name)} ${col.pgType}`;
            if (col.defaultValue !== null) alter += ` DEFAULT ${col.defaultValue}`;
            await client.query(alter);
          }
        }

        // Ensure all SQLite UNIQUE constraints exist as UNIQUE indexes on already-existing Neon tables too
        for (const uqCols of tbl.uniqueConstraints) {
          const idxName = buildUniqueIndexName(tbl.name, uqCols);
          const sp = `sp_uq_${crypto.randomBytes(4).toString('hex')}`;
          await client.query(`SAVEPOINT ${sp}`);
          try {
            await client.query(
              `CREATE UNIQUE INDEX IF NOT EXISTS ${quoteIdent(idxName)} ON ${quoteIdent(tbl.name)} (${uqCols
                .map(quoteIdent)
                .join(', ')})`
            );
            await client.query(`RELEASE SAVEPOINT ${sp}`);
            uniqueIndexesEnsured += 1;
          } catch (uqErr) {
            await client.query(`ROLLBACK TO SAVEPOINT ${sp}`);
            await client.query(`RELEASE SAVEPOINT ${sp}`);
            console.warn(
              `[neon-migrate] UNIQUE index warning on ${tbl.name}(${uqCols.join(',')}): ${sanitizeError(uqErr)}`
            );
          }
        }
      }

      // 2. Migrate rows idempotently in parent-before-child order preserving every ID
      const sqlite = new DatabaseSync(dbPath, { readOnly: true });
      try {
        // Track SQLite PK sets for safe child-before-parent DELETE reconciliation
        const sqlitePkSets = new Map<string, Set<string>>();

        for (const tbl of schema) {
          if (shouldPrune && tbl.pkColumns.length > 0 && tbl.rowCount <= 50000) {
            const pkSelect = tbl.pkColumns.map(quoteIdent).join(', ');
            const pkRows = sqlite
              .prepare(`SELECT ${pkSelect} FROM ${quoteIdent(tbl.name)}`)
              .all() as Array<Record<string, unknown>>;
            sqlitePkSets.set(tbl.name, new Set(pkRows.map((r) => makePkKey(r, tbl.pkColumns))));
          }

          if (tbl.rowCount === 0) continue;
          const colNames = tbl.columns.map((c) => c.name);
          const colSelect = colNames.map(quoteIdent).join(', ');
          const rows = sqlite
            .prepare(`SELECT ${colSelect} FROM ${quoteIdent(tbl.name)}`)
            .all() as Array<Record<string, unknown>>;

          if (rows.length === 0) continue;

          const placeholders = colNames.map((_, idx) => `$${idx + 1}`).join(', ');
          const nonPkCols = colNames.filter((c) => !tbl.pkColumns.includes(c));
          const conflictClause =
            tbl.pkColumns.length > 0
              ? nonPkCols.length > 0
                ? `ON CONFLICT (${tbl.pkColumns.map(quoteIdent).join(', ')}) DO UPDATE SET ${nonPkCols
                    .map((c) => `${quoteIdent(c)} = EXCLUDED.${quoteIdent(c)}`)
                    .join(', ')}`
                : `ON CONFLICT (${tbl.pkColumns.map(quoteIdent).join(', ')}) DO NOTHING`
              : '';

          const insertSql = `INSERT INTO ${quoteIdent(tbl.name)} (${colSelect}) VALUES (${placeholders}) ${conflictClause}`;

          for (const row of rows) {
            const values = colNames.map((c) => {
              const v = row[c];
              return v === undefined ? null : v;
            });
            await client.query(insertSql, values);
            migratedRows += 1;
          }
        }

        // 3. Reconcile deletions safely in reverse topological (child-before-parent) order
        // Safety guard: refuse to prune anything if the entire SQLite database appears unexpectedly empty
        if (shouldPrune && totalSqliteCheck > 0) {
          for (const tbl of [...schema].reverse()) {
            const sSet = sqlitePkSets.get(tbl.name);
            if (!sSet || tbl.pkColumns.length === 0) continue;

            const pkSelect = tbl.pkColumns.map(quoteIdent).join(', ');
            const neonRows = (
              await client.query(`SELECT ${pkSelect} FROM ${quoteIdent(tbl.name)}`)
            ).rows as Array<Record<string, unknown>>;

            const extraRows = neonRows.filter((r) => !sSet.has(makePkKey(r, tbl.pkColumns)));
            if (extraRows.length === 0) continue;

            if (tbl.pkColumns.length === 1) {
              const pkCol = tbl.pkColumns[0];
              const pkMeta = tbl.columns.find((c) => c.name === pkCol);
              const arrayCast =
                pkMeta?.pgType === 'BIGINT'
                  ? 'bigint[]'
                  : pkMeta?.pgType === 'DOUBLE PRECISION'
                    ? 'double precision[]'
                    : 'text[]';
              const ids = extraRows.map((r) => r[pkCol]);
              const delRes = await client.query(
                `DELETE FROM ${quoteIdent(tbl.name)} WHERE ${quoteIdent(pkCol)} = ANY($1::${arrayCast})`,
                [ids]
              );
              deletedRows += Number(delRes.rowCount || 0);
            } else {
              const whereClause = tbl.pkColumns
                .map((c, idx) => `${quoteIdent(c)} = $${idx + 1}`)
                .join(' AND ');
              const delSql = `DELETE FROM ${quoteIdent(tbl.name)} WHERE ${whereClause}`;
              for (const row of extraRows) {
                const values = tbl.pkColumns.map((c) => row[c]);
                const delRes = await client.query(delSql, values);
                deletedRows += Number(delRes.rowCount || 0);
              }
            }
          }
        }
      } finally {
        sqlite.close();
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    // 4. Verify complete parity after commit
    const parity = await verifyNeonParity(dbPath, pool);
    const finishedAt = new Date().toISOString();

    const report: MigrationReport = {
      ok: parity.ok,
      startedAt,
      finishedAt,
      backupPath,
      sqliteTables: parity.sqliteTables,
      neonTables: parity.neonTables,
      totalSqliteRows: parity.totalSqliteRows,
      totalNeonRows: parity.totalNeonRows,
      migratedRows,
      deletedRows,
      uniqueIndexesEnsured,
      matchedTables: parity.matchedTables,
      mismatches: parity.mismatches,
      tables: parity.tables,
    };

    await pool.query(
      `INSERT INTO prepex_migration_log (id, started_at, finished_at, sqlite_tables, total_rows, matched_tables, status, report_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
      [
        crypto.randomUUID(),
        startedAt,
        finishedAt,
        report.sqliteTables,
        report.totalNeonRows,
        report.matchedTables,
        report.ok ? 'verified' : 'mismatch',
        JSON.stringify({
          backupPath: report.backupPath,
          mismatches: report.mismatches,
          migratedRows: report.migratedRows,
          deletedRows: report.deletedRows,
          uniqueIndexesEnsured: report.uniqueIndexesEnsured,
        }),
      ]
    );

    return report;
  } finally {
    if (ownPool) await pool.end();
  }
}

/**
 * Narrow, strictly non-destructive procedure that ONLY checks duplicate conflicts,
 * creates missing UNIQUE indexes via CREATE UNIQUE INDEX IF NOT EXISTS, and verifies
 * exact existence in PostgreSQL pg_index catalog. Never executes INSERT, UPDATE, or DELETE
 * on any Prepex user/data table.
 */
export async function ensureNeonUniqueIndexesOnly(
  dbPath?: string,
  existingPool?: pg.Pool
): Promise<UniqueIndexReport> {
  const targetDbPath = dbPath || path.resolve(process.cwd(), 'data', 'prepex.db');
  const pool = existingPool || createNeonPool();
  if (!pool) {
    throw new Error('DATABASE_URL is not configured');
  }
  const ownPool = !existingPool;
  const checkedAt = new Date().toISOString();

  try {
    const schema = introspectSqliteSchema(targetDbPath);
    const tablesWithUnique = schema.filter((t) => t.uniqueConstraints.length > 0);
    const client = await pool.connect();
    const items: UniqueIndexCheckItem[] = [];

    const fetchExistingUniqueIndexes = async (tableName: string) => {
      const res = await client.query<{
        index_name: string;
        index_def: string;
        cols: string[];
      }>(
        `SELECT
           i.relname AS index_name,
           pg_get_indexdef(i.oid) AS index_def,
           array_agg(a.attname::text ORDER BY k.ord) AS cols
         FROM pg_index ix
         JOIN pg_class t ON t.oid = ix.indrelid
         JOIN pg_namespace n ON n.oid = t.relnamespace
         JOIN pg_class i ON i.oid = ix.indexrelid
         CROSS JOIN LATERAL unnest(ix.indkey) WITH ORDINALITY AS k(attnum, ord)
         JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = k.attnum
         WHERE n.nspname = 'public'
           AND t.relname = $1
           AND ix.indisunique = true
           AND ix.indisprimary = false
         GROUP BY i.relname, i.oid`,
        [tableName]
      );
      return res.rows;
    };

    try {
      const neonTablesRes = await client.query<{ table_name: string }>(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
      );
      const neonTableSet = new Set(neonTablesRes.rows.map((r) => r.table_name));

      for (const tbl of tablesWithUnique) {
        if (!neonTableSet.has(tbl.name)) {
          for (const uqCols of tbl.uniqueConstraints) {
            items.push({
              table: tbl.name,
              columns: uqCols,
              indexName: buildUniqueIndexName(tbl.name, uqCols),
              status: 'table_missing',
              existsInNeon: false,
              duplicateConflicts: 0,
              neonRowsBefore: -1,
              neonRowsAfter: -1,
              indexDef: null,
            });
          }
          continue;
        }

        const existingBefore = await fetchExistingUniqueIndexes(tbl.name);
        const beforeCountRes = await client.query<{ c: string }>(
          `SELECT COUNT(*)::text AS c FROM ${quoteIdent(tbl.name)}`
        );
        const neonRowsBefore = Number(beforeCountRes.rows[0]?.c || 0);

        for (const uqCols of tbl.uniqueConstraints) {
          const desiredName = buildUniqueIndexName(tbl.name, uqCols);
          const colSig = uqCols.join(',');
          const colGroup = uqCols.map(quoteIdent).join(', ');

          // Always check actual duplicate conflicts on live Neon data
          const dupRes = await client.query<{ conflict_groups: number }>(
            `SELECT COUNT(*)::int AS conflict_groups
             FROM (
               SELECT 1
               FROM ${quoteIdent(tbl.name)}
               GROUP BY ${colGroup}
               HAVING COUNT(*) > 1
             ) dup`
          );
          const duplicateConflicts = Number(dupRes.rows[0]?.conflict_groups || 0);

          const matchedBefore = existingBefore.find(
            (idx) => Array.isArray(idx.cols) && idx.cols.join(',') === colSig
          );

          if (matchedBefore) {
            items.push({
              table: tbl.name,
              columns: uqCols,
              indexName: matchedBefore.index_name,
              status: 'already_exists',
              existsInNeon: true,
              duplicateConflicts,
              neonRowsBefore,
              neonRowsAfter: neonRowsBefore,
              indexDef: matchedBefore.index_def,
            });
            continue;
          }

          if (duplicateConflicts > 0) {
            items.push({
              table: tbl.name,
              columns: uqCols,
              indexName: desiredName,
              status: 'conflict_skipped',
              existsInNeon: false,
              duplicateConflicts,
              neonRowsBefore,
              neonRowsAfter: neonRowsBefore,
              indexDef: null,
            });
            continue;
          }

          try {
            await client.query(
              `CREATE UNIQUE INDEX IF NOT EXISTS ${quoteIdent(desiredName)} ON ${quoteIdent(tbl.name)} (${colGroup})`
            );
            const existingAfter = await fetchExistingUniqueIndexes(tbl.name);
            const matchedAfter = existingAfter.find(
              (idx) => Array.isArray(idx.cols) && idx.cols.join(',') === colSig
            );
            const afterCountRes = await client.query<{ c: string }>(
              `SELECT COUNT(*)::text AS c FROM ${quoteIdent(tbl.name)}`
            );
            const neonRowsAfter = Number(afterCountRes.rows[0]?.c || 0);

            items.push({
              table: tbl.name,
              columns: uqCols,
              indexName: matchedAfter?.index_name || desiredName,
              status: matchedAfter ? 'created' : 'error',
              existsInNeon: Boolean(matchedAfter),
              duplicateConflicts: 0,
              neonRowsBefore,
              neonRowsAfter,
              indexDef: matchedAfter?.index_def || null,
              ...(matchedAfter ? {} : { error: 'Index not visible in pg_index after creation' }),
            });
          } catch (err) {
            items.push({
              table: tbl.name,
              columns: uqCols,
              indexName: desiredName,
              status: 'error',
              existsInNeon: false,
              duplicateConflicts,
              neonRowsBefore,
              neonRowsAfter: neonRowsBefore,
              indexDef: null,
              error: sanitizeError(err),
            });
          }
        }
      }
    } finally {
      client.release();
    }

    const verifiedCount = items.filter((i) => i.existsInNeon).length;
    const createdCount = items.filter((i) => i.status === 'created').length;
    const alreadyExistsCount = items.filter((i) => i.status === 'already_exists').length;
    const conflictCount = items.filter((i) => i.duplicateConflicts > 0 || i.status === 'conflict_skipped').length;
    const errorCount = items.filter((i) => i.status === 'error' || i.status === 'table_missing').length;
    const ok =
      verifiedCount === items.length &&
      conflictCount === 0 &&
      errorCount === 0 &&
      items.every((i) => i.neonRowsBefore === i.neonRowsAfter);

    const report: UniqueIndexReport = {
      ok,
      checkedAt,
      totalRequired: items.length,
      verifiedCount,
      createdCount,
      alreadyExistsCount,
      conflictCount,
      errorCount,
      items,
    };

    try {
      await pool.query(
        `CREATE TABLE IF NOT EXISTS prepex_migration_log (
           id TEXT PRIMARY KEY,
           started_at TIMESTAMPTZ NOT NULL,
           finished_at TIMESTAMPTZ NOT NULL,
           sqlite_tables INTEGER NOT NULL,
           total_rows INTEGER NOT NULL,
           matched_tables INTEGER NOT NULL,
           status TEXT NOT NULL,
           report_json JSONB NOT NULL DEFAULT '{}'::jsonb
         );`
      );
      await pool.query(
        `INSERT INTO prepex_migration_log (id, started_at, finished_at, sqlite_tables, total_rows, matched_tables, status, report_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
        [
          crypto.randomUUID(),
          checkedAt,
          new Date().toISOString(),
          0,
          0,
          verifiedCount,
          ok ? 'unique_indexes_verified' : conflictCount > 0 ? 'unique_indexes_conflict' : 'unique_indexes_error',
          JSON.stringify(report),
        ]
      );
    } catch {
      // Logging failure should not hide verification results
    }

    return report;
  } finally {
    if (ownPool) await pool.end();
  }
}
