// The configured treasury's books, wired to the real database.
import { serverConfig, TESTNET_ASSETS } from "./config";
import { db } from "./db";
import { creditsFor, ensureTreasury, findInvoice, latestLodgement, refundsFor, type InvoiceBalance } from "./ledger";
import { formatAmount } from "./money";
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
export async function readInvoice(number: bigint): Promise<{ invoice: InvoiceView; credits: CreditView[]; refunds: RefundView[] } | null> {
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
  return { invoice, credits, refunds };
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
