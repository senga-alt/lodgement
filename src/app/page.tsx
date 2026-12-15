import Link from "next/link";
import { Signature } from "@/components/signature";
import { readLastState } from "@/lib/last-read";
import site from "@/lib/site.json";

// The first screen: the thesis, one sentence on how, the way in, and the latest real
// counterfoil beside it. Carbon field; the paper counterfoil is the thing to look at.
export default async function Home() {
  const last = await readLastState();
  const paid = last.value?.invoice.number;
  return (
    <div className="min-h-dvh bg-accent text-on-accent">
      <header className="mx-auto flex max-w-page items-center justify-between gap-4 px-4 py-5 sm:px-8">
        <span className="font-display text-h3 font-black uppercase tracking-wide [font-stretch:70%]">Lodgement</span>
        <Link
          href="/console"
          className="hidden min-h-11 items-center rounded-md px-4 font-semibold shadow-[inset_0_0_0_1.5px_var(--color-on-accent-muted)] hover:shadow-[inset_0_0_0_1.5px_var(--color-on-accent)] sm:inline-flex"
        >
          Open the console
        </Link>
      </header>
      <main className="mx-auto grid max-w-page gap-12 px-4 pt-6 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-16 lg:pt-12">
        <div>
          <p className="text-label font-bold uppercase tracking-[0.14em] text-on-accent-muted">Stellar Protocol 30 · testnet</p>
          <h1 className="mt-5 font-display text-[clamp(1.85rem,1.2rem+2.6vw,3.6rem)] leading-[1.02] font-[760] tracking-[-0.01em] text-balance [font-stretch:66%]">
            {site.thesis}
          </h1>
          <p className="mt-6 max-w-[38ch] text-lede text-pretty text-on-accent-muted">{site.lede}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/console"
              className="inline-flex min-h-12 items-center justify-center rounded-md bg-paper px-6 font-semibold text-accent hover:bg-surface-raised active:scale-[0.97] transition-transform"
            >
              Open the console <span aria-hidden="true">&nbsp;→</span>
            </Link>
            {paid ? (
              <Link
                href={`/pay/${paid}`}
                className="inline-flex min-h-12 items-center justify-center rounded-md px-6 font-semibold shadow-[inset_0_0_0_1.5px_var(--color-on-accent-muted)] hover:shadow-[inset_0_0_0_1.5px_var(--color-on-accent)]"
              >
                See invoice {paid} paid
              </Link>
            ) : null}
          </div>
        </div>
        <Signature />
      </main>
    </div>
  );
}
