import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import {
  createInvoice,
  creditsFor,
  ensureTreasury,
  findInvoice,
  InvoiceNumberTaken,
  getInvoice,
  listInvoices,
  recordCredit,
  unmatchedCount,
  type Query,
} from "./ledger";
import { invoiceAddress, parseTransfer, type RawEvent } from "./stellar";
import fixtures from "./__fixtures__/testnet-transfers.json";

// Real events captured from Stellar testnet (see the fixture's capturedFrom).
const TREASURY = "CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG";
const XLM = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const OTHER_ASSET = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const events = fixtures.events as RawEvent[];
const byTx = (prefix: string) => events.find((e) => e.txHash.startsWith(prefix))!;
const PAY_4242 = byTx("7acfca19");
const PAY_4244 = byTx("a746ba69");
const REFUND = byTx("499a713c");

describe("invoice addresses", () => {
  it("matches the W address the chain credited for invoice 4242", () => {
    expect(invoiceAddress(TREASURY, 4242n)).toBe(
      "WCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62AAAAAAAAAAQSL6PA",
    );
  });
  it("rejects numbers outside u64", () => {
    expect(() => invoiceAddress(TREASURY, -1n)).toThrow(RangeError);
    expect(() => invoiceAddress(TREASURY, 2n ** 64n)).toThrow(RangeError);
  });
});

describe("parseTransfer on real testnet events", () => {
  it("reads the invoice id from a payment to a W address", () => {
    const t = parseTransfer(PAY_4242)!;
    expect(t.to).toBe(TREASURY);
    expect(t.asset).toBe(XLM);
    expect(t.amount).toBe(30_000_000n);
    expect(t.muxedId).toBe(4242n);
  });
  it("reads a bare i128 value (no mux id) from the treasury's refund", () => {
    const t = parseTransfer(REFUND)!;
    expect(t.from).toBe(TREASURY);
    expect(t.amount).toBe(4_000_000n);
    expect(t.muxedId).toBeNull();
  });
});

describe("the books (real Postgres via PGlite)", () => {
  let q: Query;
  let treasuryId: string;

  beforeEach(async () => {
    const db = new PGlite();
    await db.exec(readFileSync(join(process.cwd(), "db/migrations/0001_init.sql"), "utf8"));
    q = async (text, params) => (await db.query(text, params ?? [])).rows as never;
    treasuryId = await ensureTreasury(q, { contractId: TREASURY, network: "testnet", name: "Main treasury" });
  });

  it("lodges a payment against its invoice by the id in the address", async () => {
    const inv = await createInvoice(q, { treasuryId, number: 4242n, asset: XLM, amountDue: 30_000_000n });
    expect(inv.state).toBe("awaiting");

    const credit = await recordCredit(q, treasuryId, parseTransfer(PAY_4242)!, PAY_4242);
    expect(credit?.invoice_id).toBe(inv.id);
    expect(credit?.tx_hash).toBe(PAY_4242.txHash);

    const after = await getInvoice(q, inv.id);
    expect(after.state).toBe("lodged");
    expect(after.received).toBe("30000000");
    expect(await unmatchedCount(q, treasuryId)).toBe(0);
  });

  it("records the same event once, however often it is read", async () => {
    await createInvoice(q, { treasuryId, number: 4242n, asset: XLM, amountDue: 30_000_000n });
    const t = parseTransfer(PAY_4242)!;
    expect(await recordCredit(q, treasuryId, t, PAY_4242)).not.toBeNull();
    expect(await recordCredit(q, treasuryId, t, PAY_4242)).toBeNull();
    const [inv] = await listInvoices(q, treasuryId);
    expect(inv.received).toBe("30000000");
    expect(inv.credit_count).toBe("1");
  });

  it("shows an overpayment as overpaid, with the full amount received", async () => {
    const inv = await createInvoice(q, { treasuryId, number: 4244n, asset: XLM, amountDue: 30_000_000n });
    await recordCredit(q, treasuryId, parseTransfer(PAY_4244)!, PAY_4244);
    const after = await getInvoice(q, inv.id);
    expect(after.state).toBe("overpaid");
    expect(BigInt(after.received) - BigInt(after.amount_due)).toBe(4_000_000n);
  });

  it("shows less than due as part-paid", async () => {
    const inv = await createInvoice(q, { treasuryId, number: 4242n, asset: XLM, amountDue: 50_000_000n });
    await recordCredit(q, treasuryId, parseTransfer(PAY_4242)!, PAY_4242);
    expect((await getInvoice(q, inv.id)).state).toBe("part_paid");
  });

  it("keeps a credit unmatched until its invoice exists, then lodges it", async () => {
    await recordCredit(q, treasuryId, parseTransfer(PAY_4242)!, PAY_4242);
    expect(await unmatchedCount(q, treasuryId)).toBe(1);

    const inv = await createInvoice(q, { treasuryId, number: 4242n, asset: XLM, amountDue: 30_000_000n });
    expect(inv.state).toBe("lodged");
    expect(await unmatchedCount(q, treasuryId)).toBe(0);
  });

  it("does not lodge a payment in a different asset than the invoice", async () => {
    const inv = await createInvoice(q, { treasuryId, number: 4242n, asset: OTHER_ASSET, amountDue: 30_000_000n });
    const credit = await recordCredit(q, treasuryId, parseTransfer(PAY_4242)!, PAY_4242);
    expect(credit?.invoice_id).toBeNull();
    expect((await getInvoice(q, inv.id)).state).toBe("awaiting");
    expect(await unmatchedCount(q, treasuryId)).toBe(1);
  });

  it("issues the next number when none is given, from 1001", async () => {
    const a = await createInvoice(q, { treasuryId, asset: XLM, amountDue: 1n });
    const b = await createInvoice(q, { treasuryId, asset: XLM, amountDue: 1n });
    expect([a.number, b.number]).toEqual(["1001", "1002"]);
    await createInvoice(q, { treasuryId, number: 4242n, asset: XLM, amountDue: 1n });
    expect((await createInvoice(q, { treasuryId, asset: XLM, amountDue: 1n })).number).toBe("4243");
  });

  it("finds an invoice by number with the credits that settled it", async () => {
    const inv = await createInvoice(q, { treasuryId, number: 4242n, asset: XLM, amountDue: 30_000_000n });
    await recordCredit(q, treasuryId, parseTransfer(PAY_4242)!, PAY_4242);
    expect((await findInvoice(q, treasuryId, 4242n))?.state).toBe("lodged");
    expect(await findInvoice(q, treasuryId, 9999n)).toBeNull();
    const credits = await creditsFor(q, inv.id);
    expect(credits).toEqual([
      expect.objectContaining({ tx_hash: PAY_4242.txHash, amount: "30000000", ledger: PAY_4242.ledger }),
    ]);
  });

  it("refuses a number that is already taken", async () => {
    await createInvoice(q, { treasuryId, number: 4242n, asset: XLM, amountDue: 1n });
    await expect(
      createInvoice(q, { treasuryId, number: 4242n, asset: XLM, amountDue: 1n }),
    ).rejects.toBeInstanceOf(InvoiceNumberTaken);
  });

  it("refuses an invoice with no amount due", async () => {
    await expect(
      createInvoice(q, { treasuryId, number: 1n, asset: XLM, amountDue: 0n }),
    ).rejects.toThrow(RangeError);
  });
});
