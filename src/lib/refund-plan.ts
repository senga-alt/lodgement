// What may be refunded for an invoice, decided from the books and today's cap. Pure.
// Only an invoice's outstanding excess, only back to the address that paid it, and no more
// than today's refund cap allows: a larger excess goes back in instalments, one per day.
//
// Whose excess is it? Whoever paid last: an invoice is settled oldest payment first, so the
// excess is the newest payments' money. Walk the payments from newest back until they cover
// the excess; if they all came from one address, that address gets it. If the excess spans
// payers with different addresses, Lodgement refuses to guess.

export type Payment = { from: string; amount: bigint };

/** The address the excess belongs to, or null if there is no excess or it spans several payers. */
export function excessPayer(payments: Payment[], amountDue: bigint): string | null {
  const total = payments.reduce((a, p) => a + p.amount, 0n);
  let left = total - amountDue;
  if (left <= 0n) return null;
  let payer: string | null = null;
  for (let i = payments.length - 1; i >= 0 && left > 0n; i--) {
    if (payer !== null && payments[i].from !== payer) return null;
    payer = payments[i].from;
    left -= payments[i].amount;
  }
  return payer;
}

export type RefundPlan =
  | { ok: true; amount: bigint; to: string; outstanding: bigint; leftAfter: bigint }
  | { ok: false; reason: "nothing_outstanding" | "several_payers" | "cap_used"; message: string; outstanding: bigint };

export function planRefund(inv: {
  amountDue: bigint;
  received: bigint;
  refunded: bigint;
  /** The invoice's payments, oldest first. */
  payments: Payment[];
  /** What today's refund cap still allows, as the contract counts it. */
  capLeft: bigint;
}): RefundPlan {
  const outstanding = inv.received - inv.amountDue - inv.refunded;
  if (outstanding <= 0n) {
    return { ok: false, reason: "nothing_outstanding", message: "Nothing to refund: this invoice has no excess left.", outstanding: 0n };
  }
  const to = excessPayer(inv.payments, inv.amountDue);
  if (to === null) {
    return {
      ok: false,
      reason: "several_payers",
      outstanding,
      message: "The excess spans payments from more than one address, so Lodgement can't tell whose it is. Refund it by hand.",
    };
  }
  if (inv.capLeft <= 0n) {
    return {
      ok: false,
      reason: "cap_used",
      outstanding,
      message: "Today's refund cap is used up. The excess stays on the invoice; refund it after 00:00 UTC, when the cap resets.",
    };
  }
  const amount = outstanding < inv.capLeft ? outstanding : inv.capLeft;
  return { ok: true, amount, to, outstanding, leftAfter: outstanding - amount };
}
