import type { MoneyOutView } from "@/lib/books";
import { AddressTail } from "../address";

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

/** Money that left the treasury: refunds and payouts, each read from the chain. */
export function MoneyOut({ rows }: { rows: MoneyOutView[] }) {
  return (
    <section aria-labelledby="money-out" className="space-y-3">
      <h2 id="money-out" className="font-display text-h3 font-bold [font-stretch:72%]">
        Money out
      </h2>
      {rows.length === 0 ? (
        <p className="text-text-muted">Nothing has left the treasury yet. Refunds and payouts appear here, each with its transaction.</p>
      ) : (
        <ul className="divide-y divide-divider border-y border-divider">
          {rows.map((r) => (
            <li key={r.tx} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[8rem_minmax(0,1fr)_auto_auto] sm:items-baseline">
              <span className={`text-small font-semibold ${r.kind === "refund" ? "text-refund" : "text-text"}`}>
                <span aria-hidden="true">{r.kind === "refund" ? "↩ " : "→ "}</span>
                {r.kind === "refund" ? "Refund" : "Payout"}
              </span>
              <span className="text-small text-text-muted">
                {r.kind === "refund" ? (
                  <>
                    to <span className="font-mono">{short(r.to)}</span>
                    {r.invoice ? <> for invoice {r.invoice}</> : null}
                  </>
                ) : r.toMuxedId ? (
                  <>
                    to <AddressTail address={r.to} />, their invoice {r.toMuxedId}
                  </>
                ) : (
                  <>
                    to <span className="font-mono">{short(r.to)}</span>
                  </>
                )}
              </span>
              <span className={`font-semibold sm:text-right ${r.kind === "refund" ? "text-refund" : ""}`}>−{r.amount}</span>
              <a href={r.explorer} target="_blank" rel="noreferrer" className="font-mono text-small font-semibold text-accent underline underline-offset-4 sm:text-right">
                {r.tx.slice(0, 8)}…{r.tx.slice(-8)} ↗<span className="sr-only"> (transaction, opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
