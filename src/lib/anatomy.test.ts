import { describe, expect, it } from "vitest";
import { invoiceAddress } from "./stellar";

// The landing's anatomy claims, checked on real treasuries. Character 53 mixes the contract's
// last bits with the invoice number's first, so only characters 2 to 52 are always shared.
const TREASURY = "CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG";

describe("the W address anatomy", () => {
  it("shares characters 2 to 52 with the treasury's own address, for any invoice number", () => {
    for (const n of [1n, 4242n, 4261n, 2n ** 63n]) {
      const w = invoiceAddress(TREASURY, n);
      expect(w[0]).toBe("W");
      expect(w.slice(1, 52)).toBe(TREASURY.slice(1, 52));
      expect(w).toHaveLength(69);
    }
    // The supplier's treasury differs from its W addresses already at character 53.
    const supplier = "CDMTWPFIX3RYEX7UPYBUN5CHWFAQZWVO2KYCGPAVCGNZY4NVSQG5JROE";
    const w = invoiceAddress(supplier, 77n);
    expect(w.slice(1, 52)).toBe(supplier.slice(1, 52));
    expect(w[52]).not.toBe(supplier[52]);
  });
});
