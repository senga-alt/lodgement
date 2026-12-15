import { describe, expect, it } from "vitest";
import { contractErrorCode } from "./treasury-client";

describe("contractErrorCode", () => {
  it("reads the code from a simulation error, as testnet reports it", () => {
    expect(contractErrorCode("HostError: Error(Contract, #2)\n\nEvent log (newest first): ...")).toBe(2);
  });
  it("returns null for errors that aren't the contract's", () => {
    expect(contractErrorCode("HostError: Error(Auth, InvalidAction)")).toBeNull();
  });
});
