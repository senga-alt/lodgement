import { describe, expect, it } from "vitest";
import { excessPayer, planRefund } from "./refund-plan";

const PAYER = "GDV4RCCHLOIYQ5R2TMMNOV4ITUKBTSGDRCH2CZ2EN6KQHJPYPL2OR4ZG";
const XLM = 10_000_000n;
const OTHER = "GBF3DZQW2JBVNQ7FCA4ECRB66DE43HGLRDRI3ULQH3MVFMVGK4BVRAQ4";
const base = { amountDue: 30_000_000n, received: 34_000_000n, refunded: 0n, payments: [{ from: PAYER, amount: 34_000_000n }], capLeft: 10n * XLM };

describe("planRefund", () => {
  it("refunds exactly the outstanding excess to the payer when the cap allows it", () => {
    expect(planRefund(base)).toEqual({ ok: true, amount: 4_000_000n, to: PAYER, outstanding: 4_000_000n, leftAfter: 0n });
  });
  it("refunds only what is left after earlier refunds", () => {
    const p = planRefund({ ...base, refunded: 1_000_000n, payments: [{ from: PAYER, amount: 30_000_000n }, { from: PAYER, amount: 4_000_000n }] });
    expect(p.ok && p.amount).toBe(3_000_000n);
  });
  it("refunds a larger excess in instalments, no more than today's cap", () => {
    // Invoice 4254: 1.20 XLM over, 0.50 of today's cap left.
    const p = planRefund({
      amountDue: 2n * XLM,
      received: 32_000_000n,
      refunded: 0n,
      payments: [{ from: PAYER, amount: 12_000_000n }, { from: OTHER, amount: 20_000_000n }],
      capLeft: 5_000_000n,
    });
    expect(p).toEqual({ ok: true, amount: 5_000_000n, to: OTHER, outstanding: 12_000_000n, leftAfter: 7_000_000n });
  });
  it("refunds nothing, and says when, once today's cap is used", () => {
    expect(planRefund({ ...base, capLeft: 0n })).toMatchObject({ ok: false, reason: "cap_used", outstanding: 4_000_000n });
  });
  it("refuses when nothing is outstanding", () => {
    for (const r of [
      { received: 30_000_000n, refunded: 0n },
      { received: 34_000_000n, refunded: 4_000_000n },
      { received: 10_000_000n, refunded: 0n },
    ]) {
      expect(planRefund({ ...base, ...r })).toMatchObject({ ok: false, reason: "nothing_outstanding" });
    }
  });
  it("refuses to guess when the excess spans different payers", () => {
    // 3.00 due; paid 2.50 then 1.00: the 0.50 excess is all from the last payment, so OTHER.
    expect(excessPayer([{ from: PAYER, amount: 25_000_000n }, { from: OTHER, amount: 10_000_000n }], 30_000_000n)).toBe(OTHER);
    // 1.00 due; paid 1.00 then 1.00 then 0.50 by two people: the 1.50 excess spans both.
    const payments = [{ from: PAYER, amount: XLM }, { from: PAYER, amount: XLM }, { from: OTHER, amount: 5_000_000n }];
    expect(excessPayer(payments, XLM)).toBeNull();
    expect(planRefund({ ...base, amountDue: XLM, received: 25_000_000n, payments })).toMatchObject({ ok: false, reason: "several_payers" });
  });
});
