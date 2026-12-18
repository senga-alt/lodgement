import Link from "next/link";
import { readLastState } from "@/lib/last-read";
import { Counterfoil } from "./counterfoil/counterfoil";

// The signature component: the latest lodged payment's counterfoil, read on the server.
export async function Signature() {
  const last = await readLastState();
  const time = new Date(last.readAt).toISOString().slice(0, 16).replace("T", " ");
  return (
    <section aria-label="Signature component">
      {last.value ? (
        <Counterfoil data={last.value} />
      ) : (
        <p className="rounded-lg border border-dashed border-on-accent-muted p-6">
          No payment has lodged yet. <Link href="/console" className="font-semibold underline">Create an invoice</Link> and pay it to see its counterfoil here.
        </p>
      )}
      <p className="mt-4 text-small text-on-accent-muted">
        {last.value ? "Latest settled invoice, read" : "Books read"} <time dateTime={last.readAt}>{time} UTC</time> from Stellar testnet, via
        Lodgement&apos;s books{last.value ? "" : ": nothing has lodged yet"}.
      </p>
    </section>
  );
}
