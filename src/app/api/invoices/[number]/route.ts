// GET /api/invoices/<number> — one invoice, its derived state and the credits that settled it.
import { connection } from "next/server";
import { parseInvoiceNumber, readInvoice } from "@/lib/books";

export async function GET(_request: Request, { params }: { params: Promise<{ number: string }> }) {
  await connection();
  const number = parseInvoiceNumber((await params).number);
  if (number === null) return Response.json({ error: "Not an invoice number" }, { status: 400 });
  try {
    const found = await readInvoice(number);
    if (!found) return Response.json({ error: `No invoice ${number}` }, { status: 404 });
    return Response.json(found);
  } catch (err) {
    console.error("read invoice failed", err);
    return Response.json({ error: "Couldn't read the invoice. Try again in a moment." }, { status: 502 });
  }
}
