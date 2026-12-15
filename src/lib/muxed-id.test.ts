import { describe, expect, it } from "vitest";
import { muxedIdOf } from "./books";

describe("muxedIdOf on real addresses", () => {
  it("reads the invoice id out of a W address", () => {
    expect(muxedIdOf("WCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62AAAAAAAAAAQSL6PA")).toBe("4242");
    // The supplier's invoice 77, paid on testnet (E-012).
    expect(muxedIdOf("WDMTWPFIX3RYEX7UPYBUN5CHWFAQZWVO2KYCGPAVCGNZY4NVSQG5IAAAAAAAAAAAJVEAO")).toBe("77");
  });
  it("returns null for other addresses", () => {
    expect(muxedIdOf("GDV4RCCHLOIYQ5R2TMMNOV4ITUKBTSGDRCH2CZ2EN6KQHJPYPL2OR4ZG")).toBeNull();
    expect(muxedIdOf("Wnot-an-address")).toBeNull();
  });
});
