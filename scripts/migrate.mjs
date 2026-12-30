#!/usr/bin/env node
/**
 * Creates Kiff's two tiny tables (users + one snapshot per user).
 * The app also creates them lazily on first account request, so this is only
 * needed if you want to pre-provision or verify a database connection.
 *
 *   DATABASE_URL="postgres://..." node scripts/migrate.mjs
 */
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Add it to .env.local (or your Vercel project) and run again.");
  process.exit(1);
}

const isLocal = /localhost|127\.0\.0\.1/.test(url);
const sql = postgres(url, { max: 1, connect_timeout: 15, ssl: isLocal ? false : "require", prepare: false });

try {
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
  const [{ count }] = await sql`SELECT count(*)::int AS count FROM kiff_users`;
  console.log(`Kiff schema is ready. Accounts in this database: ${count}.`);
} catch (err) {
  console.error("Migration failed:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
