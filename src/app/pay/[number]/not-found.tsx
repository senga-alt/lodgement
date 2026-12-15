import Link from "next/link";

export default function InvoiceNotFound() {
  return (
    <main className="mx-auto max-w-page px-4 py-16 sm:px-8 sm:py-24">
      <h1 className="max-w-[20ch] font-display text-h1 font-black text-balance [font-stretch:68%]">No such invoice in these books.</h1>
      <p className="mt-4 max-w-[52ch] text-text-muted">
        Check the invoice number in the link. Every invoice Lodgement issues has its own pay page at /pay/ followed by its number.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/console" className="inline-flex min-h-11 items-center rounded-md bg-text px-5 font-semibold text-surface-raised hover:bg-accent-deep">
          See all invoices
        </Link>
        <Link href="/" className="inline-flex min-h-11 items-center rounded-md border border-border px-5 font-semibold hover:border-text">
          Go to Lodgement
        </Link>
      </div>
    </main>
  );
}
