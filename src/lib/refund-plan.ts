// What may be refunded for an invoice, decided from the books alone. Pure.
// Only an invoice's outstanding excess, and only back to the address that paid it.

export type RefundPlan =
  | { ok: true; amount: bigint; to: string }
  | { ok: false; reason: "nothing_outstanding" | "several_payers"; message: string };

export function planRefund(inv: {
  amountDue: bigint;
  received: bigint;
  refunded: bigint;
  /** The addresses the invoice's credits came from. */
  payers: string[];
}): RefundPlan {
  const outstanding = inv.received - inv.amountDue - inv.refunded;
  if (outstanding <= 0n) {
    return { ok: false, reason: "nothing_outstanding", message: "Nothing to refund: this invoice has no excess left." };
  }
  const payers = [...new Set(inv.payers)];
  if (payers.length !== 1) {
    return {
      ok: false,
      reason: "several_payers",
      message: "Payments came from more than one address, so Lodgement can't tell whose excess it is. Refund it by hand.",
    };
  }
  return { ok: true, amount: outstanding, to: payers[0] };
}
