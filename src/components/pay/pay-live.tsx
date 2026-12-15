"use client";

import { useEffect, useRef, useState } from "react";
import type { CreditView, InvoiceView, RefundView } from "@/lib/books";
import { StateTag } from "../state-tag";

type Data = { invoice: InvoiceView; credits: CreditView[]; refunds: RefundView[] };
const POLL_MS = 5_000;
const settled = (s: InvoiceView["state"]) => s === "lodged" || s === "overpaid";

/** One round: ask the indexer for new payments, then read the invoice back. Pure. */
async function refresh(number: string): Promise<{ data?: Data; checkedAt: string; failed?: boolean }> {
  const checkedAt = new Date().toISOString();
  try {
    await fetch("/api/sync", { method: "POST" });
    const res = await fetch(`/api/invoices/${number}`, { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    return { data: (await res.json()) as Data, checkedAt };
  } catch {
    return { checkedAt, failed: true };
  }
}

export function PayLive({ initial }: { initial: Data }) {
  const [data, setData] = useState(initial);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const stateRef = useRef(initial.invoice.state);

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (!live) return;
      if (document.visibilityState === "visible" && !settled(stateRef.current)) {
        const r = await refresh(initial.invoice.number);
        if (!live) return;
        setCheckedAt(r.checkedAt);
        setFailed(!!r.failed);
        if (r.data) {
          stateRef.current = r.data.invoice.state;
          setData(r.data);
          // Other panels (the test wallet) follow the live invoice, never the first render.
          window.dispatchEvent(new CustomEvent("lodgement:invoice", { detail: r.data.invoice }));
        }
      }
      if (!settled(stateRef.current)) timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, 0);
    // A payment just confirmed from this page: check at once, then every 2 s for a while.
    let fast = 0;
    const onPaid = () => {
      fast = 10;
      clearTimeout(timer);
      const quick = async () => {
        if (!live || settled(stateRef.current)) return;
        await tick();
        if (--fast > 0 && !settled(stateRef.current)) {
          clearTimeout(timer);
          timer = setTimeout(quick, 2_000);
        }
      };
      quick();
    };
    window.addEventListener("lodgement:paid", onPaid);
    return () => {
      live = false;
      clearTimeout(timer);
      window.removeEventListener("lodgement:paid", onPaid);
    };
  }, [initial.invoice.number]);

  const { invoice, credits, refunds } = data;
  const done = settled(invoice.state);

  return (
    <section aria-labelledby="status" className="rounded-lg border border-divider bg-surface-raised p-4 sm:p-6">
      <h2 id="status" className="text-label font-semibold uppercase tracking-wider text-text-muted">
        Status
      </h2>
      <div aria-live="polite" className="mt-3 space-y-3">
        <StateTag state={invoice.state} />
        <p className="text-lede font-semibold">
          {invoice.state === "awaiting" && <>Nothing received yet.</>}
          {invoice.state === "part_paid" && (
            <>
              {invoice.received} of {invoice.amountDue} {invoice.asset} received. Send the rest to the same address.
            </>
          )}
          {invoice.state === "lodged" && (
            <>
              Paid in full: {invoice.received} {invoice.asset}, matched to invoice {invoice.number} by its address.
            </>
          )}
          {invoice.state === "overpaid" && (
            <>
              Paid: {invoice.received} {invoice.asset} received, {invoice.excess} more than due
              {invoice.excessOutstanding ? "." : invoice.refunded ? `; the ${invoice.refunded} was refunded.` : "."}
            </>
          )}
        </p>
      </div>

      {credits.length > 0 && (
        <ol className="mt-4 divide-y divide-divider border-y border-divider">
          {credits.map((c) => (
            <li key={c.tx} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
              <span className="font-semibold">{c.amount}</span>
              <span className="text-small text-text-muted">
                Ledger {c.ledger.toLocaleString("en")} · <time dateTime={c.closedAt}>{c.closedAt.slice(0, 16).replace("T", " ")} UTC</time>
              </span>
              <a
                href={c.explorer}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-small font-semibold text-accent underline underline-offset-4"
              >
                {c.tx.slice(0, 8)}…{c.tx.slice(-8)} ↗<span className="sr-only"> (transaction on Stellar Expert, opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ol>
      )}

      {refunds.length > 0 && (
        <>
          <h3 className="mt-4 text-label font-semibold uppercase tracking-wider text-text-muted">Refunded</h3>
          <ol className="mt-2 divide-y divide-divider border-y border-divider">
            {refunds.map((r) => (
              <li key={r.tx} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                <span className="font-semibold text-refund">
                  <span aria-hidden="true">↩ </span>−{r.amount}
                  <span className="sr-only"> refunded</span>
                </span>
                <span className="text-small text-text-muted">
                  to <span className="font-mono">{r.to.slice(0, 4)}…{r.to.slice(-4)}</span> · Ledger {r.ledger.toLocaleString("en")}
                </span>
                <a
                  href={r.explorer}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-small font-semibold text-accent underline underline-offset-4"
                >
                  {r.tx.slice(0, 8)}…{r.tx.slice(-8)} ↗<span className="sr-only"> (transaction on Stellar Expert, opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ol>
        </>
      )}

      <p className={`mt-4 text-small ${failed ? "font-semibold text-refused" : "text-text-muted"}`}>
        {failed
          ? "Couldn't reach Stellar just now; still trying."
          : done
            ? "Read from Stellar testnet."
            : checkedAt
              ? `Checking Stellar every few seconds. Last checked ${checkedAt.slice(11, 19)} UTC.`
              : "Checking Stellar for this payment…"}
      </p>
    </section>
  );
}
