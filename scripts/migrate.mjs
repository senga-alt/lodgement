// Apply db/migrations/*.sql in order, each once, each in its own transaction.
//
//   node --env-file=.env.local scripts/migrate.mjs
//
// Uses the direct (unpooled) connection when available. Applied files are recorded in
// schema_migrations, so running this again is a no-op.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Pool } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set (run with --env-file=.env.local, or `vercel env pull`)");
  process.exit(2);
}

const dir = join(process.cwd(), "db/migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

const pool = new Pool({ connectionString: url });
const client = await pool.connect();
try {
  await client.query(
    `create table if not exists schema_migrations (
       name text primary key,
       applied_at timestamptz not null default now()
     )`,
  );
  const { rows } = await client.query("select name from schema_migrations");
  const applied = new Set(rows.map((r) => r.name));

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`skip    ${file}`);
      continue;
    }
    await client.query("begin");
    try {
      await client.query(readFileSync(join(dir, file), "utf8"));
      await client.query("insert into schema_migrations (name) values ($1)", [file]);
      await client.query("commit");
      console.log(`applied ${file}`);
    } catch (err) {
      await client.query("rollback");
      throw new Error(`${file}: ${err.message}`);
    }
  }
} finally {
  client.release();
  await pool.end();
}
