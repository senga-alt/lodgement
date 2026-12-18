// The books' database, shaped as the Query function the ledger uses.
//
// With DATABASE_URL set (production): Neon over HTTP, one statement per call.
// Without it (a local run from a clean clone): PGlite, a real Postgres that runs inside this
// process and keeps its data in .lodgement/pgdata. Migrations are applied on first use, each once.
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";
import type { PGlite } from "@electric-sql/pglite";
import type { Query } from "./ledger";

let cached: Query | null = null;

export function db(): Query {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (url) {
    const sql = neon(url);
    cached = (async (text: string, params?: unknown[]) => sql.query(text, params ?? [])) as Query;
  } else {
    cached = (async (text: string, params?: unknown[]) => (await local()).query(text, params ?? []).then((r) => r.rows)) as Query;
  }
  return cached;
}

/** Where a local run keeps its database. */
export const LOCAL_DATA_DIR = join(process.cwd(), ".lodgement", "pgdata");

// One PGlite per process, even if the bundler loads this module more than once: two instances
// on the same data directory would corrupt it.
const shared = globalThis as unknown as { __lodgementPglite?: Promise<PGlite> };

function local(): Promise<PGlite> {
  shared.__lodgementPglite ??= openLocal();
  return shared.__lodgementPglite;
}

async function openLocal(): Promise<PGlite> {
  const { PGlite } = await import("@electric-sql/pglite");
  mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  const pg = await PGlite.create(LOCAL_DATA_DIR);
  await pg.exec("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
  const applied = new Set((await pg.query<{ name: string }>("select name from schema_migrations")).rows.map((r) => r.name));
  const dir = join(process.cwd(), "db/migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (applied.has(file)) continue;
    await pg.transaction(async (tx) => {
      await tx.exec(readFileSync(join(dir, file), "utf8"));
      await tx.query("insert into schema_migrations (name) values ($1)", [file]);
    });
  }
  return pg;
}
