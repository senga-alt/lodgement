import { Section } from "./section";

/** A contract address beside one of its invoice addresses, read character by character. */
export function Anatomy({ treasury, invoiceAddress, number }: { treasury: string; invoiceAddress: string; number: string }) {
  const row = "grid gap-2 border-b border-divider py-5 md:grid-cols-[11rem_minmax(0,1fr)] md:items-center md:gap-6";
  const big = "font-mono text-[clamp(0.8rem,0.45rem+0.95vw,1.35rem)] leading-relaxed tracking-wide break-all";
  return (
    <Section
      id="address"
      eyebrow="Read the address"
      title="The invoice number is written into the address."
      lede="Protocol 30 added W addresses: a contract's address plus a 64-bit number. Lodgement gives every invoice its own. A wallet pays it like any address, and the number arrives with the money."
    >
      <div className="rounded-md bg-paper px-4 py-2 shadow-[0_24px_48px_-36px_rgb(17_19_26/0.5)] sm:px-6">
        <div className={row}>
          <p className="text-text-muted">
            <b className="block font-display text-h2 font-black text-text [font-stretch:62%]">C</b>The treasury contract
          </p>
          <p className={big}>
            <span className="text-text-muted">{treasury.slice(0, 52)}</span>
            <span className="text-text">{treasury.slice(52)}</span>
          </p>
        </div>
        <div className={`${row} border-b-0`}>
          <p className="text-text-muted">
            <b className="block font-display text-h2 font-black text-text [font-stretch:62%]">W</b>Invoice {number}
          </p>
          <p className={big}>
            <span className="text-text-muted">{invoiceAddress.slice(0, 52)}</span>
            <span className="text-text">{invoiceAddress.slice(52, 53)}</span>
            <span className="font-semibold text-accent underline decoration-accent decoration-2 underline-offset-4">{invoiceAddress.slice(53, 66)}</span>
            <span className="text-text">{invoiceAddress.slice(66)}</span>
          </p>
        </div>
      </div>
      <dl className="mt-8 grid gap-6 md:grid-cols-3">
        <div className="border-t-[3px] border-border pt-3">
          <dt className="font-semibold">Same treasury</dt>
          <dd className="mt-1 text-text-muted">After the first letter, the next 51 characters match the treasury&apos;s own address: every invoice pays into one balance.</dd>
        </div>
        <div className="border-t-[3px] border-accent pt-3">
          <dt className="font-semibold">The invoice number</dt>
          <dd className="mt-1 text-text-muted">
            {number} as a 64-bit number. When the money arrives, the network reports it as <b className="font-semibold text-text">to_muxed_id</b>.
          </dd>
        </div>
        <div className="border-t-[3px] border-text pt-3">
          <dt className="font-semibold">A checksum</dt>
          <dd className="mt-1 text-text-muted">The last characters check the rest, so a mistyped address fails before any money moves.</dd>
        </div>
      </dl>
      <dl className="mt-12 grid border-t-2 border-text md:grid-cols-3">
        {[
          ["One balance", "Every invoice address pays into the same treasury contract. Nothing to sweep."],
          ["No transaction", "An invoice's address is worked out from the contract and the number, offline. Issuing an invoice costs nothing."],
          ["40 bytes", "The 32-byte contract id plus the invoice number's 8 bytes (CAP-84)."],
        ].map(([k, v], i) => (
          <div key={k} className={`pt-5 ${i > 0 ? "border-divider max-md:mt-5 max-md:border-t md:border-l md:pl-6" : ""} md:pr-6`}>
            <dt className="font-display text-[clamp(2.25rem,1.6rem+2.2vw,3.75rem)] leading-none font-black text-accent [font-stretch:62%]">{k}</dt>
            <dd className="mt-3 max-w-[30ch] text-text-muted">{v}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
