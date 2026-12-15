import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import QRCode from "qrcode";
import { AddressFull } from "@/components/address";
import { PayLive } from "@/components/pay/pay-live";
import { MemoTry } from "@/components/pay/memo-try";
import { TestWallet } from "@/components/pay/test-wallet";
import { parseInvoiceNumber, readInvoice } from "@/lib/books";

type Props = { params: Promise<{ number: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { number } = await params;
  return { title: `Pay invoice ${number} · Lodgement` };
}

// The page is nothing without its invoice, so it renders per request and blocks on the read:
// an unknown invoice then answers with a real 404 instead of a streamed "not found" under a 200.
export const instant = false;

export default async function PayPage({ params }: Props) {
  await connection();
  const number = parseInvoiceNumber((await params).number);
  if (number === null) notFound();
  const r = await load(number);
  if (!("error" in r) && !r.found) notFound();
  return (
    <div className="min-h-dvh">
      <header className="border-b border-divider">
        <div className="mx-auto flex max-w-page items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <Link href="/" className="font-display text-h3 font-black uppercase tracking-wide [font-stretch:70%]">
            Lodgement
          </Link>
          <span className="text-small font-semibold text-text-muted">Stellar testnet</span>
        </div>
      </header>
      <main className="mx-auto max-w-page px-4 py-8 sm:px-8">
        {"error" in r ? (
          <p className="font-semibold text-refused">Couldn&apos;t read this invoice just now. Reload to try again.</p>
        ) : (
          <Invoice found={r.found!} />
        )}
      </main>
    </div>
  );
}

async function load(number: bigint) {
  try {
    return { found: await readInvoice(number) };
  } catch (err) {
    console.error("pay page read failed", err);
    return { error: true as const };
  }
}

async function Invoice({ found }: { found: NonNullable<Awaited<ReturnType<typeof readInvoice>>> }) {
  const { invoice } = found;
  const qr = await QRCode.toString(invoice.address, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#11131a", light: "#fbf9f4" },
  });

  return (
    // Phone: invoice → address → status → QR (you can't scan your own screen).
    // Desktop: the status gets its own column beside the invoice.
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start">
      <section aria-labelledby="pay" className="space-y-6">
        <div>
          <p className="text-label font-semibold uppercase tracking-wider text-text-muted">Invoice</p>
          <h1 id="pay" className="font-display text-display font-black [font-stretch:62%]">
            #{invoice.number}
          </h1>
          {invoice.description ? <p className="mt-1 text-lede text-text-muted">{invoice.description}</p> : null}
        </div>
        <p className="font-display text-h1 font-black [font-stretch:68%]">
          <span className="sr-only">Amount due: </span>
          {invoice.amountDue} <span className="text-h2 font-bold text-text-muted">{invoice.asset}</span>
        </p>
        <div className="space-y-3">
          <h2 className="font-semibold">Send exactly this amount to this address</h2>
          <AddressFull address={invoice.address} label={`for invoice ${invoice.number}`} primary />
          <p className="text-small text-text-muted">
            No memo needed: the invoice number is part of the address (the part in blue). Leave any memo field empty.
            Your wallet must support sending to W addresses (for example Varial 5.54 or later).
          </p>
        </div>
      </section>
      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <PayLive initial={found} />
      </div>
      {(invoice.asset === "XLM" || invoice.asset === "USDC") && invoice.remainingStroops !== "0" ? (
        <div className="lg:col-start-1">
          <TestWallet
            number={invoice.number}
            address={invoice.address}
            stroops={invoice.remainingStroops}
            asset={invoice.asset}
          />
        </div>
      ) : null}
      <div className="lg:col-start-1">
        <MemoTry number={invoice.number} address={invoice.address} />
      </div>
      <figure className="w-48 sm:w-56 lg:col-start-1">
        <div
          role="img"
          aria-label={`QR code of the payment address for invoice ${invoice.number}`}
          className="overflow-hidden rounded-md border border-divider [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: qr.replace("<svg ", '<svg aria-hidden="true" focusable="false" ') }}
        />
        <figcaption className="mt-2 text-small text-text-muted">Scan to copy the address into a wallet.</figcaption>
      </figure>
    </div>
  );
}
