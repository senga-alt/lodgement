import Link from "next/link";
import type { InvoiceView } from "@/lib/books";
import { FILTERS, matchesFilter, type FilterKey } from "@/lib/invoice-filter";
import { AddressTail } from "../address";
import { StateTag } from "../state-tag";
import { RefundButton } from "./refund-button";

type Proof = { tx: string; amount: string };

/** Links to the transactions that lodged this invoice: the proof behind every credit. */
function Proofs({ proofs }: { proofs?: Proof[] }) {
  if (!proofs?.length) return null;
  return (
    <span className="relative z-10 flex flex-col items-end">
      {proofs.map((p) => (
        <a
          key={p.tx}
          href={`https://stellar.expert/explorer/testnet/tx/${p.tx}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-8 items-center font-mono text-small font-semibold text-accent underline underline-offset-4"
        >
          {p.tx.slice(0, 6)}…{p.tx.slice(-4)} ↗<span className="sr-only"> (transaction, opens in a new tab)</span>
        </a>
      ))}
    </span>
  );
}

/** The refund control: a button while today's cap allows it, otherwise when it can go. */
function RefundControl({ inv, capLeft }: { inv: InvoiceView; capLeft: string | null | undefined }) {
  if (!inv.excessOutstanding) return null;
  if (capLeft === "0.00") {
    return (
      <span className="mt-2 block text-small font-semibold text-refund">
        {inv.excessOutstanding} {inv.asset} to refund after 00:00 UTC
      </span>
    );
  }
  return (
    <span className="relative z-10 block">
      <RefundButton number={inv.number} amount={inv.excessOutstanding} asset={inv.asset} />
    </span>
  );
}

function Received({ inv }: { inv: InvoiceView }) {
  if (inv.state === "part_paid") {
    const pct = Math.min(100, Math.round((Number(inv.received.replace(/,/g, "")) / Number(inv.amountDue.replace(/,/g, ""))) * 100));
    return (
      <span className="inline-grid justify-items-end gap-1.5">
        <span>
          {inv.received} <span className="text-text-muted">of {inv.amountDue}</span> {inv.asset}
        </span>
        <span aria-hidden="true" className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-sunk">
          <span className="block h-full bg-on-await" style={{ width: `${pct}%` }} />
        </span>
      </span>
    );
  }
  if (inv.state === "awaiting") return <span className="text-text-muted">—</span>;
  return (
    <span className="inline-grid justify-items-end gap-0.5">
      <span>
        {inv.received} {inv.asset}
      </span>
      {inv.excess ? (
        <span className="text-small font-semibold text-refund">
          +{inv.excess} over
          {inv.refunded ? <> · <span aria-hidden="true">↩</span> {inv.refunded} refunded</> : null}
        </span>
      ) : null}

    </span>
  );
}

type Props = { invoices: InvoiceView[]; proofs: Record<string, Proof[]>; capLeft: Record<string, string | null>; filter: FilterKey };

// Invoices issued by the landing's "Pay a test invoice" button.
const isTest = (inv: InvoiceView) => inv.description === "Test invoice";

export function InvoiceTable({ invoices, proofs, capLeft, filter }: Props) {
  const shown = invoices.filter((i) => matchesFilter(i, filter));
  const own = shown.filter((i) => !isTest(i));
  const tests = shown.filter(isTest);
  const label = FILTERS.find((f) => f.key === filter)!.label;
  if (filter !== "all" && shown.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border p-6 text-center text-text-muted">
        No invoices are {label.toLowerCase()} right now.{" "}
        <Link href="/console" className="font-semibold text-accent underline underline-offset-4">
          Show all invoices
        </Link>
      </p>
    );
  }
  return (
    <>
      <Rows invoices={own} proofs={proofs} capLeft={capLeft} filter={filter} caption={filter === "all" ? "Invoices, newest number first" : `Invoices: ${label}, newest number first`} />
      {tests.length > 0 ? (
        <details className="rounded-lg border border-divider bg-surface-raised p-4">
          <summary className="cursor-pointer font-semibold">
            Test invoices issued from the landing page ({tests.length})
          </summary>
          <div className="mt-4">
            <Rows invoices={tests} proofs={proofs} capLeft={capLeft} filter={filter} caption="Test invoices issued from the landing page" />
          </div>
        </details>
      ) : null}
    </>
  );
}

function Rows({ invoices, proofs, capLeft, filter, caption }: Omit<Props, "invoices"> & { invoices: InvoiceView[]; caption: string }) {
  if (invoices.length === 0) {
    if (filter !== "all") return null;
    return (
      <p className="rounded-lg border border-dashed border-border p-6 text-center text-text-muted">
        No invoices yet. Create the first one above: it gets its own payment address straight away.
      </p>
    );
  }
  return (
    <>
      {/* Desktop: a real table */}
      <table className="hidden w-full border-collapse text-left md:table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-divider text-label font-semibold uppercase tracking-wider text-text-muted">
            <th scope="col" className="py-3 pr-4 pl-2">Invoice</th>
            <th scope="col" className="py-3 pr-4">State</th>
            <th scope="col" className="py-3 pr-4">Paid to</th>
            <th scope="col" className="py-3 pr-4 text-right">Due</th>
            <th scope="col" className="py-3 pr-2 text-right">Received</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((inv) => (
            <tr key={inv.number} className="group relative border-b border-divider align-top transition-colors hover:bg-surface-raised focus-within:bg-surface-raised">
              <th scope="row" className="py-4 pr-4 pl-2 text-left">
                <Link
                  href={`/pay/${inv.number}`}
                  className="font-display text-h3 font-black underline-offset-4 group-hover:underline after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-accent [font-stretch:62%]"
                  aria-label={`Invoice ${inv.number}: open its invoice page`}
                >
                  #{inv.number}
                  <span aria-hidden="true" className="ml-1 inline-block text-text-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none">›</span>
                </Link>
                {inv.description ? <span className="block text-small font-normal text-text-muted">{inv.description}</span> : null}
              </th>
              <td className="py-4 pr-4"><StateTag state={inv.state} /></td>
              <td className="py-4 pr-4"><AddressTail address={inv.address} /></td>
              <td className="py-4 pr-4 text-right font-semibold">{inv.amountDue} {inv.asset}</td>
              <td className="py-4 pr-2 text-right font-semibold">
                <Received inv={inv} />
                <Proofs proofs={proofs[inv.number]} />
                <RefundControl inv={inv} capLeft={capLeft[inv.asset]} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Phone: a stacked list */}
      <ul className="divide-y divide-divider border-y border-divider md:hidden">
        {invoices.map((inv) => (
          <li key={inv.number} className="relative grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 py-4">
            <Link
              href={`/pay/${inv.number}`}
              className="font-display text-h3 font-black underline-offset-4 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-accent [font-stretch:62%]"
              aria-label={`Invoice ${inv.number}: open its invoice page`}
            >
              #{inv.number}
              <span aria-hidden="true" className="ml-1 text-text-muted">›</span>
            </Link>
            <span className="text-right font-semibold">
              <span className="block text-label font-semibold uppercase tracking-wider text-text-muted">Due</span>
              {inv.amountDue} {inv.asset}
            </span>
            <span><StateTag state={inv.state} /></span>
            <span className="text-right font-semibold">
              {inv.state === "awaiting" ? null : (
                <>
                  <span className="block text-label font-semibold uppercase tracking-wider text-text-muted">Received</span>
                  <Received inv={inv} />
                  <Proofs proofs={proofs[inv.number]} />
                  <RefundControl inv={inv} capLeft={capLeft[inv.asset]} />
                </>
              )}
            </span>
            <span className="col-span-2"><AddressTail address={inv.address} /></span>
            {inv.description ? <span className="col-span-2 text-small text-text-muted">{inv.description}</span> : null}
          </li>
        ))}
      </ul>
    </>
  );
}
