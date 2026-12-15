import Link from "next/link";
import { FILTERS, type FilterKey } from "@/lib/invoice-filter";

/** Narrow the books to one state. Plain links (?state=), so it works before JavaScript and can be shared. */
export function StateFilter({ current, counts }: { current: FilterKey; counts: Record<FilterKey, number> }) {
  return (
    <nav aria-label="Filter invoices by state">
      {/* Wraps rather than scrolls on a phone, so the active filter is always in view. */}
      <ul className="flex flex-wrap gap-1 rounded-lg border border-divider bg-surface-sunk p-1 sm:w-max">
        {FILTERS.map((f) => {
          const on = f.key === current;
          return (
            <li key={f.key}>
              <Link
                href={f.key === "all" ? "/console" : `/console?state=${f.key}`}
                scroll={false}
                aria-current={on ? "page" : undefined}
                className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-md px-3 text-small font-semibold transition-colors ${
                  on ? "bg-surface-raised text-text shadow-[0_1px_2px_rgb(17_19_26/0.12)]" : "text-text-muted hover:bg-surface-raised/60 hover:text-text"
                }`}
              >
                {f.label}
                <span className={`rounded px-1.5 text-label tabular-nums ${on ? "bg-accent-wash text-accent" : "bg-surface text-text-muted"}`}>{counts[f.key]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
