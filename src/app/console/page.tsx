import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { connection } from "next/server";
import { Suspense } from "react";
import { InvoiceForm } from "@/components/console/invoice-form";
import { InvoiceTable } from "@/components/console/invoice-table";
import { SyncStatus } from "@/components/console/sync-status";
import { MoneyOut } from "@/components/console/money-out";
import { currentBooks, invoiceView, readMoneyOut, refundCapFor, type MoneyOutView } from "@/lib/books";
import { TESTNET_ASSETS } from "@/lib/config";
import { creditTxsByInvoice, listInvoices, unmatchedCount } from "@/lib/ledger";
import { StateFilter } from "@/components/console/state-filter";
import { filterCounts, parseFilter } from "@/lib/invoice-filter";

export const metadata: Metadata = { title: "Invoices · Lodgement console" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function ConsolePage({ searchParams }: Props) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-divider">
        <div className="mx-auto flex max-w-page items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <Logo />
          <span className="text-right text-small font-semibold text-text-muted">
            <span className="whitespace-nowrap">Main treasury · Stellar testnet</span>{" "}
            <span className="whitespace-nowrap">· public demo</span>
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-page space-y-8 px-4 py-8 sm:px-8">
        <div>
          <h1 className="font-display text-h1 font-black [font-stretch:68%]">Invoices</h1>
          <p className="mt-2 text-text-muted">Each invoice is its own W address. A payment to it is matched by the address, with no memo.</p>
          <p className="mt-2 text-small text-text-muted">
            This is a public demo on Stellar testnet: anyone can issue invoices and send refunds here, so today&apos;s refund cap is shared.
          </p>
        </div>
        <InvoiceForm />
        <Suspense fallback={<p className="text-text-muted">Reading the books…</p>}>
          <Books searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

async function readBooks() {
  try {
    const { q, treasuryId, config } = await currentBooks();
    const [rows, unmatched, moneyOut, proofs] = await Promise.all([
      listInvoices(q, treasuryId),
      unmatchedCount(q, treasuryId),
      readMoneyOut(),
      creditTxsByInvoice(q, treasuryId),
    ]);
    // Today's refund cap per asset, as the contract counts it; unknown if the read fails.
    const capLeft: Record<string, string | null> = {};
    await Promise.all(
      Object.entries(TESTNET_ASSETS).map(async ([code, id]) => {
        capLeft[code] = await refundCapFor(id).then((c) => c.left).catch(() => null);
      }),
    );
    return { invoices: rows.map((r) => invoiceView(r, config.treasury)), unmatched, moneyOut: moneyOut as MoneyOutView[], proofs, capLeft };
  } catch (err) {
    console.error("console read failed", err);
    return null;
  }
}

async function Books({ searchParams }: Props) {
  await connection();
  const filter = parseFilter((await searchParams).state);
  const books = await readBooks();
  if (!books) return <p className="font-semibold text-refused">Couldn&apos;t read the books just now. Reload to try again.</p>;
  const { invoices, unmatched, moneyOut, proofs, capLeft } = books;
  const lodged = invoices.filter((i) => i.state === "lodged" || i.state === "overpaid").length;
  return (
    <section aria-labelledby="books" className="space-y-4">
      <h2 id="books" className="sr-only">The books</h2>
      <dl className="grid grid-cols-3 overflow-hidden rounded-lg border border-divider bg-surface-raised">
        <div className={`p-4 ${unmatched === 0 ? "bg-accent-wash text-accent" : "bg-await text-on-await"}`}>
          <dt className="text-label font-semibold uppercase tracking-wider">Unmatched credits</dt>
          <dd className="mt-1 font-display text-h1 font-black [font-stretch:62%]">{unmatched}</dd>
        </div>
        <div className="border-l border-divider p-4">
          <dt className="text-label font-semibold uppercase tracking-wider text-text-muted">Invoices</dt>
          <dd className="mt-1 font-display text-h1 font-black [font-stretch:62%]">{invoices.length}</dd>
        </div>
        <div className="border-l border-divider p-4">
          <dt className="text-label font-semibold uppercase tracking-wider text-text-muted">Lodged</dt>
          <dd className="mt-1 font-display text-h1 font-black [font-stretch:62%]">{lodged}</dd>
        </div>
      </dl>
      <SyncStatus readAt={new Date().toISOString()} />
      <StateFilter current={filter} counts={filterCounts(invoices)} />
      <InvoiceTable invoices={invoices} proofs={proofs} capLeft={capLeft} filter={filter} />
      <MoneyOut rows={moneyOut} />
    </section>
  );
}
