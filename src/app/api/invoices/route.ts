// GET  /api/invoices — the treasury's invoices with their balances, newest number first.
// POST /api/invoices — create one: { amount: "3.00", asset?: "XLM" | "USDC", description?, number? }.
//                      201 with the persisted invoice; 400 with per-field errors; 409 if the number is taken.
import { connection } from "next/server";
import { currentBooks, invoiceView } from "@/lib/books";
import { validateInvoiceInput } from "@/lib/invoice-input";
import { createInvoice, InvoiceNumberTaken, listInvoices } from "@/lib/ledger";
import { TESTNET_ASSETS } from "@/lib/config";

export async function GET() {
  await connection();
  try {
    const { q, treasuryId, config } = await currentBooks();
    const rows = await listInvoices(q, treasuryId);
    return Response.json({ treasury: config.treasury, invoices: rows.map((r) => invoiceView(r, config.treasury)) });
  } catch (err) {
    console.error("list invoices failed", err);
    return Response.json({ error: "Couldn't read the invoices. Try again in a moment." }, { status: 502 });
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send the invoice as JSON" }, { status: 400 });
  }
  const input = validateInvoiceInput(body);
  if (!input.ok) return Response.json({ error: "Check the highlighted fields", fields: input.errors }, { status: 400 });

  try {
    const { q, treasuryId, config } = await currentBooks();
    const created = await createInvoice(q, {
      treasuryId,
      number: input.value.number,
      asset: TESTNET_ASSETS[input.value.asset],
      amountDue: input.value.amountDue,
      description: input.value.description,
    });
    return Response.json({ invoice: invoiceView(created, config.treasury) }, { status: 201 });
  } catch (err) {
    if (err instanceof InvoiceNumberTaken) {
      return Response.json({ error: err.message, fields: { number: "That number is taken; leave it blank for the next one" } }, { status: 409 });
    }
    console.error("create invoice failed", err);
    return Response.json({ error: "Couldn't create the invoice. Try again in a moment." }, { status: 502 });
  }
}
