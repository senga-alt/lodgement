import { describe, expect, it } from "vitest";
import { filterCounts, matchesFilter, parseFilter } from "./invoice-filter";

const awaiting = { state: "awaiting" as const, excessOutstanding: null };
const part = { state: "part_paid" as const, excessOutstanding: null };
const lodged = { state: "lodged" as const, excessOutstanding: null };
const overRefunded = { state: "overpaid" as const, excessOutstanding: null };
const overOwed = { state: "overpaid" as const, excessOutstanding: "0.70" };

describe("console state filters", () => {
  it("reads ?state= and falls back to all for anything unknown", () => {
    expect(parseFilter("part_paid")).toBe("part_paid");
    expect(parseFilter(["to_refund", "lodged"])).toBe("to_refund");
    expect(parseFilter(undefined)).toBe("all");
    expect(parseFilter("paid")).toBe("all");
    expect(parseFilter("<script>")).toBe("all");
  });

  it("counts an overpaid invoice as lodged, and as to refund only while excess is owed", () => {
    expect(matchesFilter(overRefunded, "lodged")).toBe(true);
    expect(matchesFilter(overRefunded, "to_refund")).toBe(false);
    expect(matchesFilter(overOwed, "to_refund")).toBe(true);
    expect(matchesFilter(part, "lodged")).toBe(false);
  });

  it("counts every filter over the same books", () => {
    expect(filterCounts([awaiting, part, lodged, overRefunded, overOwed])).toEqual({
      all: 5,
      awaiting: 1,
      part_paid: 1,
      lodged: 3,
      to_refund: 1,
    });
  });
});
