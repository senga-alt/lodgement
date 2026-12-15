// The configured treasury's books, wired to the real database.
import { serverConfig, TESTNET_ASSETS } from "./config";
import { db } from "./db";
import { creditsFor, ensureTreasury, findInvoice, latestLodgement, listDebits, listMovements, refundsFor, unmatchedCount, type InvoiceBalance } from "./ledger";
import { formatAmount } from "./money";
import { excessPayer, planRefund } from "./refund-plan";
import { syncNow } from "./sync";
import { readRefundCap, sendRefund } from "./treasury-client";
import { StrKey } from "@stellar/stellar-sdk";
import { invoiceAddress } from "./stellar";

export async function currentBooks() {
  const config = serverConfig();
  const q = db();
  const treasuryId = await ensureTreasury(q, { contractId: config.treasury, network: config.network, name: config.treasuryName });
  return { q, treasuryId, config };
}

const CODE_BY_CONTRACT = Object.fromEntries(Object.entries(TESTNET_ASSETS).map(([code, id]) => [id, code]));

/** An invoice as the console, the pay page and the API show it. */
export type InvoiceView = {
  number: string;
  asset: string;
  assetContract: string;
  amountDue: string;
  received: string;
  /** received − due when positive. */
  excess: string | null;
  /** Refunded against this invoice (read from the treasury's refund events), or null if none. */
  refunded: string | null;
  /** The excess not yet refunded, or null if nothing is outstanding. */
  excessOutstanding: string | null;
  /** The amount due, in stroops. */
  amountDueStroops: string;
  /** What is still due, in stroops ("0" once paid in full). */
  remainingStroops: string;
  state: InvoiceBalance["state"];
  credits: number;
  address: string;
  description: string;
  createdAt: string;
};

export function invoiceView(b: InvoiceBalance & { created_at?: unknown }, treasury: string): InvoiceView {
  const due = BigInt(b.amount_due);
  const received = BigInt(b.received);
  const refunded = BigInt(b.refunded ?? "0");
  const outstanding = received - due - refunded;
  return {
    number: b.number,
    asset: CODE_BY_CONTRACT[b.asset] ?? b.asset,
    assetContract: b.asset,
    amountDue: formatAmount(due),
    received: formatAmount(received),
    excess: received > due ? formatAmount(received - due) : null,
    refunded: refunded > 0n ? formatAmount(refunded) : null,
    excessOutstanding: outstanding > 0n ? formatAmount(outstanding) : null,
    amountDueStroops: due.toString(),
    remainingStroops: (due > received ? due - received : 0n).toString(),
    state: b.state,
    credits: Number(b.credit_count),
    address: invoiceAddress(treasury, BigInt(b.number)),
    description: b.description,
    createdAt: new Date(String(b.created_at)).toISOString(),
  };
}

export type CreditView = { tx: string; explorer: string; amount: string; ledger: number; closedAt: string; from: string };
export type RefundView = { tx: string; explorer: string; amount: string; ledger: number; closedAt: string; to: string };

/** An invoice with the credits that settled it, for the pay page and its API. Null if no such invoice. */
export async function readInvoice(
  number: bigint,
): Promise<{ invoice: InvoiceView; credits: CreditView[]; refunds: RefundView[]; refundTo: string | null } | null> {
  const { q, treasuryId, config } = await currentBooks();
  const row = await findInvoice(q, treasuryId, number);
  if (!row) return null;
  const invoice = invoiceView(row, config.treasury);
  const credits = (await creditsFor(q, row.id)).map((c) => ({
    tx: c.tx_hash,
    explorer: `https://stellar.expert/explorer/testnet/tx/${c.tx_hash}`,
    amount: `${formatAmount(BigInt(c.amount))} ${invoice.asset}`,
    ledger: c.ledger,
    closedAt: c.closed_at,
    from: c.from_address,
  }));
  const refunds = (await refundsFor(q, row.id)).map((r) => ({
    tx: r.tx_hash,
    explorer: `https://stellar.expert/explorer/testnet/tx/${r.tx_hash}`,
    amount: `${formatAmount(BigInt(r.amount))} ${invoice.asset}`,
    ledger: r.ledger,
    closedAt: r.closed_at,
    to: r.to_address,
  }));
  const raw = await creditsFor(q, row.id);
  const refundTo = excessPayer(raw.map((c) => ({ from: c.from_address, amount: BigInt(c.amount) })), BigInt(row.amount_due));
  return { invoice, credits, refunds, refundTo };
}

/** A path segment as an invoice number, or null. */
export function parseInvoiceNumber(s: string): bigint | null {
  return /^\d{1,18}$/.test(s) && BigInt(s) > 0n ? BigInt(s) : null;
}

/** The counterfoil's data: the latest lodged payment and its invoice, read now. Null if nothing has lodged. */
export async function readLatestCounterfoil(): Promise<{ invoice: InvoiceView; credit: CreditView; treasury: string; readAt: string } | null> {
  const { q, treasuryId, config } = await currentBooks();
  const latest = await latestLodgement(q, treasuryId);
  if (!latest) return null;
  const found = await readInvoice(BigInt(latest.number));
  const credit = found?.credits.find((c) => c.tx === latest.credit.tx_hash);
  if (!found || !credit) return null;
  return { invoice: found.invoice, credit, treasury: config.treasury, readAt: new Date().toISOString() };
}

export type RefundOutcome =
  | { status: "sent"; tx: string; explorer: string; amount: string; to: string; leftAfter: string | null }
  | { status: "cap_used"; message: string; outstanding: string }
  | { status: "refused"; code: string; message: string; capLeft?: string }
  | { status: "not_allowed"; message: string }
  | { status: "in_progress"; message: string };

/**
 * Refund an invoice's outstanding excess to the address that paid it. The books are brought
 * up to date from the chain first, so a refund already made is never repeated; one request
 * per invoice runs at a time.
 */
export async function requestRefund(number: bigint): Promise<RefundOutcome> {
  const { q, treasuryId } = await currentBooks();
  await syncNow(0);

  const row = await findInvoice(q, treasuryId, number);
  if (!row) return { status: "not_allowed", message: `No invoice ${number}.` };
  const payments = (await creditsFor(q, row.id)).map((c) => ({ from: c.from_address, amount: BigInt(c.amount) }));
  const { cap, refundedToday } = await readRefundCap(row.asset);
  const plan = planRefund({
    amountDue: BigInt(row.amount_due),
    received: BigInt(row.received),
    refunded: BigInt(row.refunded ?? "0"),
    payments,
    capLeft: cap > refundedToday ? cap - refundedToday : 0n,
  });
  if (!plan.ok) {
    if (plan.reason === "cap_used") return { status: "cap_used", message: plan.message, outstanding: formatAmount(plan.outstanding) };
    return { status: "not_allowed", message: plan.message };
  }

  // A request stuck as pending (a crash mid-refund) stops blocking after two minutes; the
  // sync above has already booked anything it sent.
  await q(
    `update refund_requests set status = 'failed', detail = 'stale', finished_at = now()
     where invoice_id = $1 and status = 'pending' and created_at < now() - interval '2 minutes'`,
    [row.id],
  );
  let requestId: string;
  try {
    const [r] = await q<{ id: string }>(
      `insert into refund_requests (invoice_id, amount, to_address) values ($1, $2, $3) returning id`,
      [row.id, plan.amount.toString(), plan.to],
    );
    requestId = String(r.id);
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return { status: "in_progress", message: "A refund for this invoice is already being sent." };
    throw e;
  }

  const finish = (status: string, tx: string | null, detail: string | null) =>
    q(`update refund_requests set status = $2, tx_hash = $3, detail = $4, finished_at = now() where id = $1`, [requestId, status, tx, detail]);
  try {
    const result = await sendRefund({ invoiceNumber: number, asset: row.asset, to: plan.to, amount: plan.amount });
    if (result.status === "refused") {
      await finish("refused", null, result.code);
      let capLeft: string | undefined;
      try {
        const { cap, refundedToday } = await readRefundCap(row.asset);
        capLeft = formatAmount(cap > refundedToday ? cap - refundedToday : 0n);
      } catch {
        capLeft = undefined;
      }
      return { status: "refused", code: result.code, message: result.message, capLeft };
    }
    await syncNow(0); // book the refund from the chain before releasing the guard
    await finish("sent", result.tx, null);
    return {
      status: "sent",
      tx: result.tx,
      explorer: `https://stellar.expert/explorer/testnet/tx/${result.tx}`,
      amount: formatAmount(plan.amount),
      to: plan.to,
      leftAfter: plan.leftAfter > 0n ? formatAmount(plan.leftAfter) : null,
    };
  } catch (e) {
    await finish("failed", null, (e as Error).message.slice(0, 300));
    throw e;
  }
}

/** Today's refund cap for an invoice's asset, as the contract counts it. */
export async function refundCapFor(asset: string) {
  const { cap, refundedToday } = await readRefundCap(asset);
  return { cap: formatAmount(cap), refundedToday: formatAmount(refundedToday), left: formatAmount(cap > refundedToday ? cap - refundedToday : 0n) };
}

export type MoneyOutView = {
  kind: "refund" | "payout";
  tx: string;
  explorer: string;
  amount: string;
  to: string;
  ledger: number;
  closedAt: string;
  /** For a refund, the invoice it went back for. */
  invoice: string | null;
  /** For a payout to a W address, the id it carried (the supplier's invoice). */
  toMuxedId: string | null;
};

export async function readMoneyOut(): Promise<MoneyOutView[]> {
  const { q, treasuryId } = await currentBooks();
  return (await listDebits(q, treasuryId)).map((d) => ({
    kind: d.kind,
    tx: d.tx_hash,
    explorer: `https://stellar.expert/explorer/testnet/tx/${d.tx_hash}`,
    amount: `${formatAmount(BigInt(d.amount))} ${CODE_BY_CONTRACT[d.asset] ?? "units"}`,
    to: d.to_address,
    ledger: d.ledger,
    closedAt: d.closed_at,
    invoice: d.invoice_number,
    toMuxedId: muxedIdOf(d.to_address),
  }));
}

/** The u64 id inside a W address (its last 8 bytes, big-endian), or null for any other address. */
export function muxedIdOf(address: string): string | null {
  if (!address.startsWith("W")) return null;
  try {
    const b = StrKey.decodeMuxedContract(address);
    return new DataView(b.buffer, b.byteOffset, b.byteLength).getBigUint64(32).toString();
  } catch {
    return null;
  }
}

export type MovementView = {
  kind: "payment" | "refund" | "payout";
  tx: string;
  explorer: string;
  amount: string;
  asset: string;
  counterparty: string;
  ledger: number;
  closedAt: string;
  invoice: string | null;
  toMuxedId: string | null;
};

/** The landing's live books: the latest movements and the unmatched-credit count. */
export async function readLandingBooks(): Promise<{ movements: MovementView[]; unmatched: number; treasury: string }> {
  const { q, treasuryId, config } = await currentBooks();
  const [rows, unmatched] = await Promise.all([listMovements(q, treasuryId, 8), unmatchedCount(q, treasuryId)]);
  return {
    treasury: config.treasury,
    unmatched,
    movements: rows.map((m) => ({
      kind: m.kind,
      tx: m.tx_hash,
      explorer: `https://stellar.expert/explorer/testnet/tx/${m.tx_hash}`,
      amount: formatAmount(BigInt(m.amount)),
      asset: CODE_BY_CONTRACT[m.asset] ?? "units",
      counterparty: m.counterparty,
      ledger: m.ledger,
      closedAt: m.closed_at,
      invoice: m.invoice_number,
      toMuxedId: m.kind === "payout" ? muxedIdOf(m.counterparty) : null,
    })),
  };
}
