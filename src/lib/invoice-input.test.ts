import { describe, expect, it } from "vitest";
import { validateInvoiceInput } from "./invoice-input";

describe("validateInvoiceInput", () => {
  it("accepts a plain invoice and defaults to XLM", () => {
    const r = validateInvoiceInput({ amount: "3.00", description: "Website, December" });
    expect(r).toEqual({ ok: true, value: { asset: "XLM", amountDue: 30_000_000n, description: "Website, December", number: undefined } });
  });
  it("accepts an explicit number and USDC", () => {
    const r = validateInvoiceInput({ amount: "3", asset: "USDC", number: "4242" });
    expect(r.ok && r.value.number).toBe(4242n);
  });
  it("says what's wrong, per field", () => {
    const r = validateInvoiceInput({ amount: "abc", asset: "BTC", number: "0", description: "x".repeat(501) });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["amount", "asset", "description", "number"]);
  });
  it("refuses an empty body", () => {
    const r = validateInvoiceInput(null);
    expect(r.ok === false && r.errors.amount).toBe("Enter an amount like 3.00");
  });
});
