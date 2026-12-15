// POST /api/invoices/<number>/refund — refund the invoice's outstanding excess to the address
// that paid it, signed by Lodgement's operator key and capped by the treasury contract.
//   200 sent (up to today's cap; any rest stays for a later day) · 409 refused by the contract,
//   today's cap already used, or already in progress
//   422 nothing refundable · 502 failed
import { parseInvoiceNumber, requestRefund } from "@/lib/books";

export async function POST(_request: Request, { params }: { params: Promise<{ number: string }> }) {
  const number = parseInvoiceNumber((await params).number);
  if (number === null) return Response.json({ error: "Not an invoice number" }, { status: 400 });
  try {
    const r = await requestRefund(number);
    const status = r.status === "sent" ? 200 : r.status === "not_allowed" ? 422 : 409;
    return Response.json(r, { status });
  } catch (err) {
    console.error("refund failed", err);
    return Response.json({ status: "failed", message: "The refund couldn't be sent. Nothing was refunded; try again in a moment." }, { status: 502 });
  }
}
