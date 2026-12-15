import { describe, expect, it } from "vitest";
import { planRefund } from "./refund-plan";

const PAYER = "GDV4RCCHLOIYQ5R2TMMNOV4ITUKBTSGDRCH2CZ2EN6KQHJPYPL2OR4ZG";

describe("planRefund", () => {
  it("refunds exactly the outstanding excess to the payer", () => {
    expect(planRefund({ amountDue: 30_000_000n, received: 34_000_000n, refunded: 0n, payers: [PAYER] })).toEqual({
      ok: true,
      amount: 4_000_000n,
      to: PAYER,
    });
  });
  it("refunds only what is left after earlier refunds", () => {
    const p = planRefund({ amountDue: 30_000_000n, received: 34_000_000n, refunded: 1_000_000n, payers: [PAYER, PAYER] });
    expect(p.ok && p.amount).toBe(3_000_000n);
  });
  it("refuses when nothing is outstanding", () => {
    for (const r of [
      { received: 30_000_000n, refunded: 0n },
      { received: 34_000_000n, refunded: 4_000_000n },
      { received: 10_000_000n, refunded: 0n },
    ]) {
      expect(planRefund({ amountDue: 30_000_000n, payers: [PAYER], ...r })).toMatchObject({ ok: false, reason: "nothing_outstanding" });
    }
  });
  it("refuses to guess between several payers", () => {
    expect(
      planRefund({ amountDue: 30_000_000n, received: 34_000_000n, refunded: 0n, payers: [PAYER, "GBF3DZQW2JBVNQ7FCA4ECRB66DE43HGLRDRI3ULQH3MVFMVGK4BVRAQ4"] }),
    ).toMatchObject({ ok: false, reason: "several_payers" });
  });
});
