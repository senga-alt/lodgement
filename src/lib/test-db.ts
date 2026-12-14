// A fresh Postgres (PGlite) with every migration applied in order, as production has them.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import type { Query } from "./ledger";

export async function freshDb(): Promise<Query> {
  const db = new PGlite();
  const dir = join(process.cwd(), "db/migrations");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(dir, f), "utf8"));
  }
  return (async (text: string, params?: unknown[]) => (await db.query(text, params ?? [])).rows) as Query;
}
