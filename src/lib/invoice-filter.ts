import type { InvoiceView } from "./books";

// The console's state filters. One vocabulary with the state tags: Awaiting payment, Part-paid,
// Lodged; "To refund" is a lodged invoice whose excess hasn't been sent back yet.
export const FILTERS = [
  { key: "all", label: "All" },
  { key: "awaiting", label: "Awaiting payment" },
  { key: "part_paid", label: "Part-paid" },
  { key: "lodged", label: "Lodged" },
  { key: "to_refund", label: "To refund" },
] as const;
export type FilterKey = (typeof FILTERS)[number]["key"];

/** Reads ?state= from the URL; anything unknown or missing means all. */
export function parseFilter(raw: string | string[] | undefined): FilterKey {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return FILTERS.some((f) => f.key === v) ? (v as FilterKey) : "all";
}

export function matchesFilter(inv: Pick<InvoiceView, "state" | "excessOutstanding">, key: FilterKey): boolean {
  switch (key) {
    case "all":
      return true;
    case "awaiting":
      return inv.state === "awaiting";
    case "part_paid":
      return inv.state === "part_paid";
    case "lodged":
      return inv.state === "lodged" || inv.state === "overpaid";
    case "to_refund":
      return inv.excessOutstanding !== null;
  }
}

export function filterCounts(invoices: Pick<InvoiceView, "state" | "excessOutstanding">[]): Record<FilterKey, number> {
  return Object.fromEntries(FILTERS.map((f) => [f.key, invoices.filter((i) => matchesFilter(i, f.key)).length])) as Record<FilterKey, number>;
}
