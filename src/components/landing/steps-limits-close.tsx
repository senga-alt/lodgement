import Link from "next/link";
import { TryInvoice } from "../try-invoice";
import { Section } from "./section";

export function Steps() {
  const steps = [
    ["Issue an invoice", "Lodgement works out its W address from your treasury and the invoice number. No transaction, no fee."],
    ["The customer pays it", "From any wallet that sends to W addresses, or with the test wallet on the invoice's pay page."],
    ["It lodges itself", "The transfer arrives carrying to_muxed_id. Lodgement books it against the invoice and keeps the proof."],
  ];
  return (
    <Section id="how" eyebrow="How it works" title="Three steps, no reconciliation." tone="carbon">
      <ol className="grid gap-8 md:grid-cols-3">
        {steps.map(([h, p], i) => (
          <li key={h} className="border-t-2 border-on-accent pt-4">
            <span aria-hidden="true" className="font-display text-[4rem] leading-none font-black text-on-accent-muted [font-stretch:62%]">
              0{i + 1}
            </span>
            <h3 className="mt-3 text-h3 font-bold">{h}</h3>
            <p className="mt-2 text-on-accent-muted">{p}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function Limits() {
  const limits = [
    ["Testnet only", "Protocol 30 is live on Stellar mainnet; this treasury and its invoices run on testnet."],
    ["Not audited", "The treasury contract is open source and has not been audited."],
    ["Refunds are capped", "Lodgement's key can refund at most 1.00 XLM a day per asset, set by the owner. It can never pay out, raise its cap or replace itself."],
    ["Wallet support varies", "Not every wallet sends to W addresses yet. Each pay page has a test wallet that needs no install."],
    ["Seven days of chain memory", "Stellar RPC keeps events for about seven days, so Lodgement keeps its own copy of every one it reads."],
    ["USDC goes through an exchange", "A USDC test payment swaps testnet XLM on the testnet exchange. If that can't fill, the page offers an XLM invoice."],
  ];
  return (
    <Section id="limits" eyebrow="Limits, stated" title="What this is, and isn't yet.">
      <dl className="grid border-t-2 border-text sm:grid-cols-2 lg:grid-cols-3">
        {limits.map(([k, v]) => (
          <div key={k} className="border-b border-divider py-5 sm:pr-6">
            <dt className="font-semibold">{k}</dt>
            <dd className="mt-1 text-text-muted">{v}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

export function Close() {
  return (
    <section aria-labelledby="close-title" className="bg-accent text-on-accent">
      <div className="mx-auto max-w-page px-4 pt-20 pb-10 sm:px-8 sm:pt-28">
        <h2 id="close-title" className="font-display text-[clamp(2.75rem,1rem+5.5vw,6.5rem)] leading-[0.95] font-[760] text-balance [font-stretch:66%]">
          Match by address, <span className="text-on-accent-muted">not by memo.</span>
        </h2>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <TryInvoice className="inline-flex min-h-12 items-center justify-center rounded-md bg-paper px-6 font-semibold text-accent hover:bg-surface-raised disabled:opacity-80 active:scale-[0.97] transition-transform" />
          <Link
            href="/console"
            className="inline-flex min-h-12 items-center justify-center rounded-md px-6 font-semibold shadow-[inset_0_0_0_1.5px_var(--color-on-accent-muted)] hover:shadow-[inset_0_0_0_1.5px_var(--color-on-accent)]"
          >
            Open the console
          </Link>
        </div>
        <footer className="mt-20 flex flex-wrap justify-between gap-4 border-t border-on-accent-muted/30 pt-6 text-small text-on-accent-muted">
          <span>Lodgement · Stellar Protocol 30 (CAP-84) · testnet</span>
          <span>Live values on this page are read from Stellar testnet through Lodgement&apos;s books.</span>
        </footer>
      </div>
    </section>
  );
}
