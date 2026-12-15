// The books: invoices, and the credits read from the chain that settle them.
// Every function takes a query function, so the same code runs on Neon in production
// and on PGlite (real Postgres in WebAssembly) in tests.
import type { Debit, RawEvent, Transfer } from "./stellar";

export type Query = <R extends Record<string, unknown>>(text: string, params?: unknown[]) => Promise<R[]>;

export type InvoiceState = "awaiting" | "part_paid" | "lodged" | "overpaid";

export type InvoiceBalance = {
  id: string;
  number: string;
  asset: string;
  amount_due: string;
  description: string;
  received: string;
  credit_count: string;
  state: InvoiceState;
  /** Refunded against this invoice, read from the treasury's refund events. */
  refunded: string;
};

export type Credit = {
  id: string;
  event_id: string;
  tx_hash: string;
  ledger: number;
  amount: string;
  muxed_id: string | null;
  invoice_id: string | null;
};

/** Find or create the treasury row for a deployed contract. Returns its id. */
export async function ensureTreasury(
  q: Query,
  t: { contractId: string; network: "testnet" | "mainnet"; name: string },
): Promise<string> {
  const rows = await q<{ id: string }>(
    `insert into treasuries (contract_id, network, name) values ($1, $2, $3)
     on conflict (contract_id) do update set name = treasuries.name
     returning id`,
    [t.contractId, t.network, t.name],
  );
  return String(rows[0].id);
}

export class InvoiceNumberTaken extends Error {
  constructor(readonly number: bigint) {
    super(`Invoice ${number} already exists`);
  }
}

const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "23505";

/**
 * Create an invoice, then lodge any credits that arrived for its number before it existed.
 * Without a number, the next one is issued (the highest so far + 1, from 1001). Returns the
 * persisted row with its balance.
 */
export async function createInvoice(
  q: Query,
  inv: { treasuryId: string; number?: bigint; asset: string; amountDue: bigint; description?: string },
): Promise<InvoiceBalance> {
  if (inv.amountDue <= 0n) throw new RangeError("amount due must be positive");
  let row: { id: string; number: string } | undefined;
  for (let attempt = 0; !row; attempt++) {
    try {
      [row] = await q<{ id: string; number: string }>(
        `insert into invoices (treasury_id, number, asset, amount_due, description)
         select $1, coalesce($2::bigint, (select coalesce(max(number), 1000) + 1 from invoices where treasury_id = $1)),
                $3, $4, $5
         returning id, number`,
        [inv.treasuryId, inv.number?.toString() ?? null, inv.asset, inv.amountDue.toString(), inv.description ?? ""],
      );
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
      if (inv.number !== undefined) throw new InvoiceNumberTaken(inv.number);
      if (attempt >= 4) throw e; // another request kept taking the next number
    }
  }
  await q(
    `update credits set invoice_id = $1
     where treasury_id = $2 and asset = $3 and muxed_id = $4::numeric and invoice_id is null`,
    [row.id, inv.treasuryId, inv.asset, String(row.number)],
  );
  await q(
    `update debits set invoice_id = $1
     where treasury_id = $2 and asset = $3 and refund_invoice_number = $4::numeric and invoice_id is null`,
    [row.id, inv.treasuryId, inv.asset, String(row.number)],
  );
  return getInvoice(q, String(row.id));
}

export async function getInvoice(q: Query, id: string): Promise<InvoiceBalance> {
  const rows = await q<InvoiceBalance>(`select * from invoice_balances where id = $1`, [id]);
  if (!rows[0]) throw new Error(`invoice ${id} not found`);
  return normalise(rows[0]);
}

/** The invoice with this number in this treasury, or null. */
export async function findInvoice(q: Query, treasuryId: string, number: bigint): Promise<InvoiceBalance | null> {
  const rows = await q<InvoiceBalance>(
    `select * from invoice_balances where treasury_id = $1 and number = $2`,
    [treasuryId, number.toString()],
  );
  return rows[0] ? normalise(rows[0]) : null;
}

export type LodgedCredit = { tx_hash: string; amount: string; ledger: number; closed_at: string; from_address: string };

/** The credits lodged against an invoice, oldest first: each one links to its transaction. */
export async function creditsFor(q: Query, invoiceId: string): Promise<LodgedCredit[]> {
  const rows = await q<LodgedCredit>(
    `select tx_hash, amount, ledger, closed_at, from_address from credits where invoice_id = $1 order by ledger, id`,
    [invoiceId],
  );
  return rows.map((r) => ({ ...r, amount: String(r.amount), ledger: Number(r.ledger), closed_at: new Date(String(r.closed_at)).toISOString() }));
}

/** The most recent credit on a settled invoice (paid in full or over), with its number. Null if none. */
export async function latestLodgement(q: Query, treasuryId: string): Promise<{ number: string; credit: LodgedCredit } | null> {
  const rows = await q<LodgedCredit & { number: string }>(
    `select i.number, c.tx_hash, c.amount, c.ledger, c.closed_at, c.from_address
     from credits c join invoices i on i.id = c.invoice_id
     join invoice_balances b on b.id = i.id
     where c.treasury_id = $1 and b.state in ('lodged', 'overpaid')
     order by c.ledger desc, c.id desc limit 1`,
    [treasuryId],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    number: String(r.number),
    credit: { tx_hash: r.tx_hash, amount: String(r.amount), ledger: Number(r.ledger), closed_at: new Date(String(r.closed_at)).toISOString(), from_address: r.from_address },
  };
}

export async function listInvoices(q: Query, treasuryId: string): Promise<InvoiceBalance[]> {
  const rows = await q<InvoiceBalance>(
    `select * from invoice_balances where treasury_id = $1 order by number desc`,
    [treasuryId],
  );
  return rows.map(normalise);
}

/**
 * Record a transfer into the treasury. Idempotent on the RPC event id: reading the same
 * event twice inserts it once. Lodges it against the invoice with the same number and
 * asset, if there is one. Returns the new credit, or null if it was already recorded.
 */
export async function recordCredit(
  q: Query,
  treasuryId: string,
  t: Transfer,
  raw: RawEvent,
): Promise<Credit | null> {
  if (t.amount <= 0n) return null;
  const muxed = t.muxedId === null ? null : t.muxedId.toString();
  const rows = await q<Credit>(
    `insert into credits
       (treasury_id, event_id, tx_hash, ledger, closed_at, asset, from_address, amount, muxed_id, invoice_id, raw)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9,
       (select id from invoices where treasury_id = $1 and asset = $6 and number::numeric = $9::numeric),
       $10)
     on conflict (event_id) do nothing
     returning id, event_id, tx_hash, ledger, amount, muxed_id, invoice_id`,
    [treasuryId, t.eventId, t.txHash, t.ledger, t.closedAt, t.asset, t.from, t.amount.toString(), muxed, JSON.stringify(raw)],
  );
  return rows[0] ? normaliseCredit(rows[0]) : null;
}

/**
 * Record a refund or payout read from the treasury contract. Idempotent on the RPC event id.
 * A refund is linked to the invoice its event names, in the same asset. Returns the new row,
 * or null if it was already recorded.
 */
export async function recordDebit(q: Query, treasuryId: string, d: Debit, raw: RawEvent): Promise<{ id: string; invoice_id: string | null } | null> {
  if (d.amount <= 0n) return null;
  const num = d.invoiceNumber === null ? null : d.invoiceNumber.toString();
  const rows = await q<{ id: string; invoice_id: string | null }>(
    `insert into debits
       (treasury_id, event_id, kind, tx_hash, ledger, closed_at, asset, to_address, amount, refund_invoice_number, invoice_id, raw)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
       (select id from invoices where treasury_id = $1 and asset = $7 and number::numeric = $10::numeric),
       $11)
     on conflict (event_id) do nothing
     returning id, invoice_id`,
    [treasuryId, d.eventId, d.kind, d.txHash, d.ledger, d.closedAt, d.asset, d.to, d.amount.toString(), num, JSON.stringify(raw)],
  );
  const r = rows[0];
  return r ? { id: String(r.id), invoice_id: r.invoice_id === null ? null : String(r.invoice_id) } : null;
}

export type Refund = { tx_hash: string; amount: string; ledger: number; closed_at: string; to_address: string };

/** Refunds made against an invoice, oldest first. */
export async function refundsFor(q: Query, invoiceId: string): Promise<Refund[]> {
  const rows = await q<Refund>(
    `select tx_hash, amount, ledger, closed_at, to_address from debits
     where invoice_id = $1 and kind = 'refund' order by ledger, id`,
    [invoiceId],
  );
  return rows.map((r) => ({ ...r, amount: String(r.amount), ledger: Number(r.ledger), closed_at: new Date(String(r.closed_at)).toISOString() }));
}

export type DebitRow = {
  kind: "refund" | "payout";
  tx_hash: string;
  amount: string;
  asset: string;
  to_address: string;
  ledger: number;
  closed_at: string;
  invoice_number: string | null;
};

/** Money out of the treasury (refunds and payouts), newest first. */
export async function listDebits(q: Query, treasuryId: string, limit = 50): Promise<DebitRow[]> {
  const rows = await q<DebitRow>(
    `select d.kind, d.tx_hash, d.amount, d.asset, d.to_address, d.ledger, d.closed_at, i.number as invoice_number
     from debits d left join invoices i on i.id = d.invoice_id
     where d.treasury_id = $1 order by d.ledger desc, d.id desc limit $2`,
    [treasuryId, limit],
  );
  return rows.map((r) => ({
    ...r,
    amount: String(r.amount),
    ledger: Number(r.ledger),
    closed_at: new Date(String(r.closed_at)).toISOString(),
    invoice_number: r.invoice_number === null ? null : String(r.invoice_number),
  }));
}

/** Every lodged credit's transaction, by invoice number, oldest first. */
export async function creditTxsByInvoice(q: Query, treasuryId: string): Promise<Record<string, { tx: string; amount: string }[]>> {
  const rows = await q<{ number: string; tx_hash: string; amount: string }>(
    `select i.number::text as number, c.tx_hash, c.amount from credits c join invoices i on i.id = c.invoice_id
     where c.treasury_id = $1 order by c.ledger, c.id`,
    [treasuryId],
  );
  const out: Record<string, { tx: string; amount: string }[]> = {};
  for (const r of rows) (out[String(r.number)] ??= []).push({ tx: r.tx_hash, amount: String(r.amount) });
  return out;
}

export type Movement = {
  kind: "payment" | "refund" | "payout";
  tx_hash: string;
  amount: string;
  asset: string;
  counterparty: string;
  ledger: number;
  closed_at: string;
  invoice_number: string | null;
  muxed_id: string | null;
};

/** The treasury's latest money in and out, newest first: payments, refunds and payouts. */
export async function listMovements(q: Query, treasuryId: string, limit = 8): Promise<Movement[]> {
  const rows = await q<Movement>(
    `select * from (
       select 'payment' as kind, c.tx_hash, c.amount, c.asset, c.from_address as counterparty, c.ledger, c.closed_at,
              i.number::text as invoice_number, c.muxed_id::text as muxed_id, c.id as sort_id
       from credits c left join invoices i on i.id = c.invoice_id where c.treasury_id = $1
       union all
       select d.kind, d.tx_hash, d.amount, d.asset, d.to_address, d.ledger, d.closed_at,
              i.number::text, null, d.id
       from debits d left join invoices i on i.id = d.invoice_id where d.treasury_id = $1
     ) m order by ledger desc, sort_id desc limit $2`,
    [treasuryId, limit],
  );
  return rows.map((r) => ({
    ...r,
    amount: String(r.amount),
    ledger: Number(r.ledger),
    closed_at: new Date(String(r.closed_at)).toISOString(),
  }));
}

/** Credits that arrived for no invoice. With W addresses this should stay at zero. */
export async function unmatchedCount(q: Query, treasuryId: string): Promise<number> {
  const rows = await q<{ n: string }>(
    `select count(*) as n from credits where treasury_id = $1 and invoice_id is null`,
    [treasuryId],
  );
  return Number(rows[0].n);
}

// Postgres numerics and bigints come back as strings or numbers depending on the driver;
// normalise to strings so callers convert with BigInt() explicitly.
function normalise(r: InvoiceBalance): InvoiceBalance {
  return {
    ...r,
    id: String(r.id),
    number: String(r.number),
    amount_due: String(r.amount_due),
    received: String(r.received),
    credit_count: String(r.credit_count),
    refunded: String(r.refunded ?? "0"),
  };
}

function normaliseCredit(r: Credit): Credit {
  return {
    ...r,
    id: String(r.id),
    amount: String(r.amount),
    muxed_id: r.muxed_id === null ? null : String(r.muxed_id),
    invoice_id: r.invoice_id === null ? null : String(r.invoice_id),
  };
}
