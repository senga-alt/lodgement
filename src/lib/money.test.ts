import { describe, expect, it } from "vitest";
import { formatAmount, parseAmount } from "./money";

describe("parseAmount", () => {
  it("reads amounts exactly, in stroops", () => {
    expect(parseAmount("3")).toBe(30_000_000n);
    expect(parseAmount("3.40")).toBe(34_000_000n);
    expect(parseAmount(" 1,250.5 ")).toBe(12_505_000_000n);
    expect(parseAmount("0.0000001")).toBe(1n);
  });
  it("refuses what isn't an amount", () => {
    for (const bad of ["", "abc", "-1", "1e3", "3.", ".5", "0", "0.00", "1.12345678"]) {
      expect(() => parseAmount(bad), bad).toThrow(RangeError);
    }
  });
});

describe("formatAmount", () => {
  it("shows two decimals at least, more only when they carry value", () => {
    expect(formatAmount(30_000_000n)).toBe("3.00");
    expect(formatAmount(34_000_000n)).toBe("3.40");
    expect(formatAmount(12_505_000_000n)).toBe("1,250.50");
    expect(formatAmount(1n)).toBe("0.0000001");
    expect(formatAmount(-4_000_000n)).toBe("−0.40");
  });
  it("round-trips", () => {
    for (const s of ["3.00", "0.0000001", "1,250.50"]) expect(formatAmount(parseAmount(s))).toBe(s);
  });
});
