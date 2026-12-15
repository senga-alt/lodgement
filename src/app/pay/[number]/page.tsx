import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import QRCode from "qrcode";
import { PayView } from "@/components/pay/pay-view";
import { parseInvoiceNumber, readInvoice } from "@/lib/books";
import { serverConfig } from "@/lib/config";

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
  const { treasury, treasuryName } = serverConfig();
  const qr = await QRCode.toString(found.invoice.address, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#11131a", light: "#fbf9f4" },
  });
  return (
    <PayView
      initial={found}
      qr={qr.replace("<svg ", '<svg aria-hidden="true" focusable="false" ')}
      treasury={treasury}
      treasuryName={treasuryName}
    />
  );
}
