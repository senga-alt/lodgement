// A real 404 for unknown invoices. With Cache Components the pay page streams its shell first,
// which fixes the status at 200 before the page can call notFound(), so the check happens here,
// before streaming starts (Next.js docs, loading.md, "Status codes"). Self-contained on purpose:
// Proxy should not rely on the app's shared modules.
import { neon } from "@neondatabase/serverless";
import { NextResponse, type NextRequest } from "next/server";

export const config = { matcher: "/pay/:number" };

export async function proxy(request: NextRequest) {
  const number = request.nextUrl.pathname.split("/")[2] ?? "";
  // A rewrite renders its target with the target's own status (checked: 200), so answer
  // directly: the not-found page's HTML with a 404.
  const notFound = async () => {
    const page = await fetch(new URL("/invoice-not-found", request.url));
    return new Response(page.body, { status: 404, headers: { "content-type": page.headers.get("content-type") ?? "text/html; charset=utf-8" } });
  };
  if (!/^\d{1,18}$/.test(number) || BigInt(number) < 1n) return notFound();

  const url = process.env.DATABASE_URL;
  const treasury = process.env.TREASURY_CONTRACT_ID;
  if (!url || !treasury) return NextResponse.next();
  try {
    const rows = await neon(url).query(
      `select 1 from invoices i join treasuries t on t.id = i.treasury_id
       where t.contract_id = $1 and i.number = $2 limit 1`,
      [treasury, number],
    );
    return rows.length ? NextResponse.next() : notFound();
  } catch {
    // If the books can't be read, let the page answer: it shows its own error, not a false 404.
    return NextResponse.next();
  }
}
