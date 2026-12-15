import type { MovementView } from "@/lib/books";
import { Section } from "./section";

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export function LiveBooks({ movements, unmatched, readAt }: { movements: MovementView[]; unmatched: number; readAt: string }) {
  return (
    <Section
      id="books"
      eyebrow="The books"
      title="Evidence, reconciled."
      lede="The treasury's latest money in and out, read from the chain. Every line links to the transaction that proves it."
    >
      <div className="rounded-md bg-paper px-4 shadow-[0_24px_48px_-36px_rgb(17_19_26/0.5)] sm:px-6">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Latest movements of the treasury, newest first</caption>
          <thead className="max-md:hidden">
            <tr className="border-b-2 border-text text-label font-semibold uppercase tracking-wider text-text-muted">
              <th scope="col" className="py-3 pr-4">Invoice</th>
              <th scope="col" className="py-3 pr-4">Entry</th>
              <th scope="col" className="py-3 pr-4">Counterparty</th>
              <th scope="col" className="py-3 pr-4 text-right">Amount</th>
              <th scope="col" className="py-3 text-right">Proof</th>
            </tr>
          </thead>
          <tbody>
            {movements.map((m) => (
              <tr key={m.tx + m.kind} className="grid grid-cols-[auto_1fr_auto] gap-x-3 gap-y-1 border-b border-divider py-3 md:table-row">
                <th scope="row" className="font-display text-h3 font-black [font-stretch:62%] md:py-3 md:pr-4">
                  {m.invoice ? `#${m.invoice}` : "—"}
                </th>
                <td className="md:py-3 md:pr-4">
                  <span className={`inline-flex items-center gap-2 text-small font-semibold ${m.kind === "payment" ? "text-accent" : m.kind === "refund" ? "text-refund" : "text-text"}`}>
                    <span aria-hidden="true">{m.kind === "payment" ? "■" : m.kind === "refund" ? "↩" : "→"}</span>
                    {m.kind === "payment" ? "Lodged" : m.kind === "refund" ? "Refund" : `Payout${m.toMuxedId ? ` to their invoice ${m.toMuxedId}` : ""}`}
                  </span>
                </td>
                <td className="col-span-3 row-start-2 text-small text-text-muted md:py-3 md:pr-4">
                  {m.kind === "payment" ? "from " : "to "}
                  <span className="font-mono">{short(m.counterparty)}</span>
                </td>
                <td className={`text-right font-semibold md:py-3 md:pr-4 ${m.kind !== "payment" ? "text-refund" : ""}`}>
                  {m.kind === "payment" ? "" : "−"}
                  {m.amount} {m.asset}
                </td>
                <td className="col-span-3 text-small md:py-3 md:text-right">
                  <a href={m.explorer} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-mono font-semibold text-accent underline underline-offset-4">
                    {m.tx.slice(0, 8)}…{m.tx.slice(-4)} ↗<span className="sr-only"> (transaction, opens in a new tab)</span>
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-5 flex flex-wrap items-baseline gap-x-6 gap-y-2 text-text-muted">
        <span>
          <b className="font-display text-h2 font-black text-accent [font-stretch:62%]">{unmatched}</b> unmatched credits
        </span>
        <span className="text-small">Read <time dateTime={readAt}>{readAt.slice(0, 16).replace("T", " ")} UTC</time> from Stellar testnet through Lodgement&apos;s books.</span>
      </p>
    </Section>
  );
}
