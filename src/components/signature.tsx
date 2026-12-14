import Link from "next/link";
import { readLastState } from "@/lib/last-read";
import { Counterfoil } from "./counterfoil/counterfoil";

// The signature component: the latest lodged payment's counterfoil, read on the server.
export async function Signature() {
  const last = await readLastState();
  const time = new Date(last.readAt).toISOString().slice(0, 16).replace("T", " ");
  return (
    <section aria-label="Signature component" className="mt-10">
      {last.value ? (
        <Counterfoil data={last.value} />
      ) : (
        <p className="rounded-lg border border-dashed border-border p-6 text-text-muted">
          No payment has lodged yet. <Link href="/console" className="font-semibold text-accent underline">Create an invoice</Link> and pay it to see its counterfoil here.
        </p>
      )}
      <p className="mt-4 text-small text-text-muted">
        Latest lodgement, read <time dateTime={last.readAt}>{time} UTC</time> from {last.source}.
      </p>
    </section>
  );
}
