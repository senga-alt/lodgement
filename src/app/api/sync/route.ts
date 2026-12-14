// Read new payments into the books.
//   POST /api/sync — on demand (the pay page and the console); skipped if a sync ran in the
//                    last 3 seconds, so it is safe to call often.
//   GET  /api/sync — the daily cron (Vercel sends `Authorization: Bearer $CRON_SECRET`).
//                    A backstop: RPC keeps events for about 7 days.
import { syncNow } from "@/lib/sync";

export async function POST() {
  return run(3_000);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return run(0);
}

async function run(throttleMs: number) {
  try {
    const result = await syncNow(throttleMs);
    return Response.json(result);
  } catch (err) {
    console.error("sync failed", err);
    return Response.json({ error: "sync failed" }, { status: 502 });
  }
}
