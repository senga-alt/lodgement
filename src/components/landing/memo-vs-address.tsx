import type { CounterfoilData } from "../counterfoil/counterfoil";
import { Section } from "./section";

// Two real transactions: the memo payment the network refused (evidence E-014, recorded) and
// the latest payment lodged by its address (live).
const REFUSED = "5e02c12089206d408c41af3eff9cf631d67080417c68c643882b02b8754d323c";

export function MemoVsAddress({ latest }: { latest: CounterfoilData }) {
  const { invoice, credit } = latest;
  const card = "rounded-md p-5 sm:p-6";
  const rows = "mt-4 grid gap-2 border-y border-dashed py-4 text-small";
  const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
  return (
    <Section
      id="memo"
      tone="carbon"
      title="A memo can be forgotten. An address can't."
      lede="Before Protocol 30, a payment to a shared address named its invoice in a memo, and a forgotten memo left the money unmatched. On a payment to a contract, the network won't take a memo at all."
    >
      <div className="grid gap-5 md:grid-cols-2">
        <article aria-labelledby="memo-way" className={`${card} relative bg-paper text-text`}>
          <p className="text-small font-semibold text-text-muted">The memo way, tested 15 Dec 2026</p>
          <h3 id="memo-way" className="mt-2 font-display text-h2 font-black text-refused [font-stretch:68%]">
            Refused by the network
          </h3>
          <span
            aria-hidden="true"
            className="absolute top-5 right-5 -rotate-6 rounded-md border-[3px] border-refused px-2 py-0.5 font-display text-h3 font-black tracking-[0.08em] text-refused uppercase mix-blend-multiply [font-stretch:72%]"
          >
            Refused
          </span>
          <dl className={`${rows} border-divider`}>
            <div className="flex justify-between gap-4"><dt className="text-text-muted">To</dt><dd>Invoice 4250&apos;s address</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-text-muted">Memo</dt><dd className="font-semibold">INV 4250</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-text-muted">Answer</dt><dd className="font-semibold text-refused">txSorobanInvalid (−17)</dd></div>
          </dl>
          <p className="mt-4 text-small">
            It never reached the ledger. The transaction{" "}
            <a href={`https://stellar.expert/explorer/testnet/tx/${REFUSED}`} target="_blank" rel="noreferrer" className="font-mono font-semibold text-accent underline underline-offset-4">
              {short(REFUSED)} ↗<span className="sr-only"> (the explorer finds no such transaction; opens in a new tab)</span>
            </a>{" "}
            isn&apos;t on it. Try it yourself on the pay page of any unpaid invoice.
          </p>
        </article>
        <article aria-labelledby="address-way" className={`${card} bg-paper text-text`}>
          <p className="text-small font-semibold text-text-muted">The address way, live</p>
          <h3 id="address-way" className="mt-2 font-display text-h2 font-black [font-stretch:68%]">
            Invoice {invoice.number} lodged
          </h3>
          <dl className={`${rows} border-divider`}>
            <div className="flex justify-between gap-4"><dt className="text-text-muted">To</dt><dd className="font-mono">W…{invoice.address.slice(53)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-text-muted">Memo</dt><dd>None needed</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-text-muted">Matched by</dt><dd className="font-semibold">to_muxed_id {invoice.number}</dd></div>
          </dl>
          <p className="mt-4 text-small">
            {credit.amount}, booked on arrival. The transaction{" "}
            <a href={credit.explorer} target="_blank" rel="noreferrer" className="font-mono font-semibold text-accent underline underline-offset-4">
              {short(credit.tx)} ↗<span className="sr-only"> (opens in a new tab)</span>
            </a>{" "}
            proves it.
          </p>
        </article>
      </div>
    </Section>
  );
}
