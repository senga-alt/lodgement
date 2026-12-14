// The production database: Neon over HTTP (one statement per call), shaped as the books'
// Query function.
import { neon } from "@neondatabase/serverless";
import type { Query } from "./ledger";

let cached: Query | null = null;

export function db(): Query {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const sql = neon(url);
  cached = (async (text: string, params?: unknown[]) => sql.query(text, params ?? [])) as Query;
  return cached;
}
