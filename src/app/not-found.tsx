import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-page px-4 py-16 sm:px-8 sm:py-24">
      <h1 className="max-w-[20ch] font-display text-h1 font-black text-balance [font-stretch:68%]">This page isn&rsquo;t in Lodgement&rsquo;s books.</h1>
      <p className="mt-4 max-w-[52ch] text-text-muted">The link may be mistyped, or the page may have moved.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/" className="inline-flex min-h-11 items-center rounded-md bg-text px-5 font-semibold text-surface-raised hover:bg-accent-deep">
          Go to Lodgement
        </Link>
        <Link href="/console" className="inline-flex min-h-11 items-center rounded-md border border-border px-5 font-semibold hover:border-text">
          Open the console
        </Link>
      </div>
    </main>
  );
}
