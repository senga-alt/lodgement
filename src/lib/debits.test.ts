import { beforeEach, describe, expect, it } from "vitest";
import { REREAD_LEDGERS, syncTreasuryEvents, type FetchEvents } from "./indexer";
import { createInvoice, ensureTreasury, getInvoice, listMovements, recordCredit, recordDebit, refundsFor, type Query } from "./ledger";
import { parseTransfer, parseTreasuryEvent, type RawEvent } from "./stellar";
import { freshDb } from "./test-db";
import transfers from "./__fixtures__/testnet-transfers.json";
import treasuryEvents from "./__fixtures__/testnet-treasury-events.json";

// Real events captured from Stellar testnet (see each fixture's capturedFrom).
const TREASURY = "CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG";
const XLM = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const PAYER = "GDV4RCCHLOIYQ5R2TMMNOV4ITUKBTSGDRCH2CZ2EN6KQHJPYPL2OR4ZG";
const evs = treasuryEvents.events as RawEvent[];
const REFUND = evs.find((e) => e.txHash.startsWith("499a713c"))!;
const PAY_4244 = (transfers.events as RawEvent[]).find((e) => e.txHash.startsWith("a746ba69"))!;

describe("parseTreasuryEvent on real testnet events", () => {
  it("reads the refund for invoice 4244", () => {
    expect(parseTreasuryEvent(REFUND)).toMatchObject({
      kind: "refund",
      invoiceNumber: 4244n,
      asset: XLM,
      to: PAYER,
      amount: 4_000_000n,
      txHash: REFUND.txHash,
    });
  });
  it("ignores the treasury's setup events", () => {
    const setup = evs.filter((e) => e !== REFUND);
    expect(setup.length).toBe(2);
    for (const e of setup) expect(parseTreasuryEvent(e)).toBeNull();
  });
});

describe("refunds in the books", () => {
  let q: Query;
  let treasuryId: string;

  beforeEach(async () => {
    q = await freshDb();
    treasuryId = await ensureTreasury(q, { contractId: TREASURY, network: "testnet", name: "Main treasury" });
  });

  it("links a refund to the invoice it names, once", async () => {
    const inv = await createInvoice(q, { treasuryId, number: 4244n, asset: XLM, amountDue: 30_000_000n });
    await recordCredit(q, treasuryId, parseTransfer(PAY_4244)!, PAY_4244);
    const d = parseTreasuryEvent(REFUND)!;

    expect((await recordDebit(q, treasuryId, d, REFUND))?.invoice_id).toBe(inv.id);
    expect(await recordDebit(q, treasuryId, d, REFUND)).toBeNull();

    const after = await getInvoice(q, inv.id);
    expect(after.state).toBe("overpaid");
    expect(after.refunded).toBe("4000000");
    expect(BigInt(after.received) - BigInt(after.amount_due) - BigInt(after.refunded)).toBe(0n);
    expect(await refundsFor(q, inv.id)).toEqual([
      expect.objectContaining({ tx_hash: REFUND.txHash, amount: "4000000", to_address: PAYER }),
    ]);
  });

  it("lists money in and out together, newest first", async () => {
    await createInvoice(q, { treasuryId, number: 4244n, asset: XLM, amountDue: 30_000_000n });
    await recordCredit(q, treasuryId, parseTransfer(PAY_4244)!, PAY_4244);
    await recordDebit(q, treasuryId, parseTreasuryEvent(REFUND)!, REFUND);
    const m = await listMovements(q, treasuryId);
    expect(m.map((x) => [x.kind, x.invoice_number, x.amount])).toEqual([
      ["refund", "4244", "4000000"],
      ["payment", "4244", "34000000"],
    ]);
  });

  it("links a refund recorded before its invoice existed, when the invoice is created", async () => {
    await recordDebit(q, treasuryId, parseTreasuryEvent(REFUND)!, REFUND);
    const inv = await createInvoice(q, { treasuryId, number: 4244n, asset: XLM, amountDue: 30_000_000n });
    expect(inv.refunded).toBe("4000000");
  });

  it("reads the treasury's own events from its own cursor, from the deploy ledger", async () => {
    await createInvoice(q, { treasuryId, number: 4244n, asset: XLM, amountDue: 30_000_000n });
    const latest = 6_253_668;
    const fetchEvents: FetchEvents = async (req) => {
      if ("cursor" in req) throw new Error("no further pages in this fixture");
      return { events: evs.filter((e) => e.ledger >= req.startLedger && e.ledger < req.endLedger), cursor: "", latestLedger: latest, oldestLedger: 6_131_990 };
    };
    const opts = { q, treasuryId, startLedger: 6_252_600, fetchEvents, latestLedger: async () => ({ latest, oldest: 6_131_990 }) };

    const first = await syncTreasuryEvents(opts);
    expect(first).toMatchObject({ read: 3, recorded: 1, gap: null });
    const again = await syncTreasuryEvents(opts);
    expect(again).toMatchObject({ fromLedger: latest + 1 - REREAD_LEDGERS, recorded: 0 });
    const [{ n }] = await q<{ n: number }>("select count(*)::int as n from indexer_cursors where stream = 'treasury'");
    expect(n).toBe(1);
  });
});
