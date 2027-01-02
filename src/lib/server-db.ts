import postgres from "postgres";
import type { AuthUser, KiffSnapshot } from "./types";
import { mergeSnapshots } from "./merge";
import { normaliseSnapshot } from "./snapshot";

type Sql = ReturnType<typeof postgres>;

let sqlClient: Sql | null = null;
let schemaPromise: Promise<void> | null = null;

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getSql(): Sql | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!sqlClient) {
    const isLocal = /localhost|127\.0\.0\.1/.test(url);
    sqlClient = postgres(url, {
      max: 1,
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: isLocal ? false : "require",
      prepare: false,
    });
  }
  return sqlClient;
}

async function ensureSchema(sql: Sql): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS kiff_users (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          email text UNIQUE NOT NULL,
          name text NOT NULL DEFAULT '',
          password_hash text NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS kiff_snapshots (
          user_id uuid PRIMARY KEY REFERENCES kiff_users(id) ON DELETE CASCADE,
          data jsonb NOT NULL,
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `;
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

export async function db(): Promise<Sql | null> {
  const sql = getSql();
  if (!sql) return null;
  await ensureSchema(sql);
  return sql;
}

export class DuplicateEmailError extends Error {
  constructor() {
    super("duplicate email");
  }
}

export async function createUser(email: string, name: string, passwordHash: string): Promise<AuthUser> {
  const sql = await db();
  if (!sql) throw new Error("Database not configured");
  try {
    const rows = await sql<{ id: string; email: string; name: string }[]>`
      INSERT INTO kiff_users (email, name, password_hash)
      VALUES (${email}, ${name}, ${passwordHash})
      RETURNING id, email, name
    `;
    return rows[0];
  } catch (err: unknown) {
    const code = (err as { code?: string }).code;
    if (code === "23505") throw new DuplicateEmailError();
    throw err;
  }
}

export async function findUserByEmail(email: string): Promise<{ id: string; email: string; name: string; password_hash: string } | null> {
  const sql = await db();
  if (!sql) return null;
  const rows = await sql<{ id: string; email: string; name: string; password_hash: string }[]>`
    SELECT id, email, name, password_hash FROM kiff_users WHERE email = ${email} LIMIT 1
  `;
  return rows[0] || null;
}

export async function findUserById(id: string): Promise<AuthUser | null> {
  const sql = await db();
  if (!sql) return null;
  // Guard against malformed UUIDs coming from a tampered/old cookie.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const rows = await sql<{ id: string; email: string; name: string }[]>`
    SELECT id, email, name FROM kiff_users WHERE id = ${id} LIMIT 1
  `;
  return rows[0] || null;
}

export async function deleteUser(id: string): Promise<void> {
  const sql = await db();
  if (!sql) return;
  await sql`DELETE FROM kiff_users WHERE id = ${id}`;
}

export async function getSnapshot(userId: string): Promise<{ snapshot: KiffSnapshot | null; updatedAt: string | null }> {
  const sql = await db();
  if (!sql) return { snapshot: null, updatedAt: null };
  const rows = await sql<{ data: KiffSnapshot; updated_at: Date }[]>`
    SELECT data, updated_at FROM kiff_snapshots WHERE user_id = ${userId} LIMIT 1
  `;
  if (!rows[0]) return { snapshot: null, updatedAt: null };
  // Some drivers/endpoints (and PGlite over the wire) hand jsonb back as a string.
  let data: unknown = rows[0].data;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      data = null;
    }
  }
  return { snapshot: (data as KiffSnapshot) ?? null, updatedAt: rows[0].updated_at.toISOString() };
}

export async function saveSnapshot(userId: string, snapshot: KiffSnapshot): Promise<string> {
  const sql = await db();
  if (!sql) throw new Error("Database not configured");
  const rows = await sql<{ updated_at: Date }[]>`
    INSERT INTO kiff_snapshots (user_id, data, updated_at)
    VALUES (${userId}, ${JSON.stringify(snapshot)}::jsonb, now())
    ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()
    RETURNING updated_at
  `;
  return rows[0].updated_at.toISOString();
}

export class SnapshotTooLargeError extends Error {
  constructor() {
    super("Snapshot too large");
  }
}

/**
 * Atomically merge an incoming device snapshot with the stored one.
 *
 * The read-merge-write happens inside one transaction with a row lock (and an
 * insert-on-conflict for first sync), so two devices syncing at the same moment
 * can never overwrite each other's records. If the initial INSERT wins, the
 * incoming snapshot is stored as-is; otherwise the row is locked with SELECT
 * ... FOR UPDATE, merged, and updated before commit.
 */
export async function mergeAndSaveSnapshot(
  userId: string,
  incoming: KiffSnapshot,
  maxBytes: number,
): Promise<{ snapshot: KiffSnapshot; updatedAt: string }> {
  const sql = await db();
  if (!sql) throw new Error("Database not configured");
  const incomingJson = JSON.stringify(incoming);
  if (incomingJson.length > maxBytes) throw new SnapshotTooLargeError();

  return sql.begin(async (tx) => {
    const inserted = await tx<{ updated_at: Date }[]>`
      INSERT INTO kiff_snapshots (user_id, data, updated_at)
      VALUES (${userId}, ${incomingJson}::jsonb, now())
      ON CONFLICT (user_id) DO NOTHING
      RETURNING updated_at
    `;
    if (inserted[0]) {
      return { snapshot: incoming, updatedAt: inserted[0].updated_at.toISOString() };
    }

    const rows = await tx<{ data: unknown; updated_at: Date }[]>`
      SELECT data, updated_at FROM kiff_snapshots WHERE user_id = ${userId} FOR UPDATE
    `;
    if (!rows[0]) throw new Error("Snapshot row missing after conflict");

    let data: unknown = rows[0].data;
    if (typeof data === "string") {
      try {
        data = JSON.parse(data);
      } catch {
        data = null;
      }
    }
    const base = normaliseSnapshot((data as KiffSnapshot) ?? null);
    // Stored copy first, device copy second: on exact ties the device wins.
    const merged = normaliseSnapshot(mergeSnapshots(base, incoming));
    const mergedJson = JSON.stringify(merged);
    if (mergedJson.length > maxBytes) throw new SnapshotTooLargeError();

    const updated = await tx<{ updated_at: Date }[]>`
      UPDATE kiff_snapshots
      SET data = ${mergedJson}::jsonb, updated_at = now()
      WHERE user_id = ${userId}
      RETURNING updated_at
    `;
    return { snapshot: merged, updatedAt: updated[0].updated_at.toISOString() };
  });
}
