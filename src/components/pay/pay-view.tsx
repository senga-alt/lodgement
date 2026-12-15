"use client";

import { useEffect, useRef, useState } from "react";
import type { CreditView, InvoiceView, RefundView } from "@/lib/books";
import { formatAmount } from "@/lib/money";
import { AddressFull } from "../address";
import { Counterfoil } from "../counterfoil/counterfoil";
import { StateTag } from "../state-tag";
import { MemoTry } from "./memo-try";
import { TestWallet } from "./test-wallet";

type Data = { invoice: InvoiceView; credits: CreditView[]; refunds: RefundView[] };
const POLL_MS = 5_000;
const settled = (s: InvoiceView["state"]) => s === "lodged" || s === "overpaid";
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const when = (iso: string) => `${iso.slice(0, 16).replace("T", " ")} UTC`;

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

/**
 * The pay page's body. Unpaid, it shows what to send and where, with the test wallet for anyone
 * without a wallet. The moment the invoice settles it becomes the payer's counterfoil: the stamp
 * lands, the address folds away, and nothing asks for money any more.
 */
export function PayView({ initial, qr, treasury, treasuryName }: { initial: Data; qr: string; treasury: string; treasuryName: string }) {
  const [data, setData] = useState(initial);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [justSettled, setJustSettled] = useState(false);
  const stateRef = useRef(initial.invoice.state);
  const receipt = useRef<HTMLDivElement>(null);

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
          const was = stateRef.current;
          stateRef.current = r.data.invoice.state;
          setData(r.data);
          if (!settled(was) && settled(r.data.invoice.state)) setJustSettled(true);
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

  // When the invoice settles while the page is open, bring its counterfoil into view.
  useEffect(() => {
    if (!justSettled || !receipt.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    receipt.current.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [justSettled]);

  const { invoice, credits, refunds } = data;
  const isSettled = settled(invoice.state);
  const due = BigInt(invoice.remainingStroops);
  const latest = credits.at(-1);
  const billedBy = (
    <p className="mt-2 text-small text-text-muted">
      Billed by {treasuryName} ·{" "}
      <a
        href={`https://stellar.expert/explorer/testnet/contract/${treasury}`}
        target="_blank"
        rel="noreferrer"
        className="font-mono text-accent underline underline-offset-4"
      >
        {short(treasury)} ↗<span className="sr-only"> (the treasury contract, opens in a new tab)</span>
      </a>
    </p>
  );
  const head = (
    <div>
      <h1 className="font-display text-display font-black [font-stretch:62%]">
        <span className="sr-only">Invoice </span>#{invoice.number}
      </h1>
      {invoice.description ? <p className="mt-1 text-lede text-text-muted">{invoice.description}</p> : null}
      {billedBy}
    </div>
  );
  // The refunds heading sits under the status card's h2 when unpaid, directly under the h1 when settled.
  const payments = (RefundsHeading: "h2" | "h3") => (
    <>
      {credits.length > 0 && (
        <ol className="divide-y divide-divider border-y border-divider" aria-label="Payments received">
          {credits.map((c) => (
            <li key={c.tx} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
              <span className="font-semibold">{c.amount}</span>
              <span className="text-small text-text-muted">
                <time dateTime={c.closedAt}>{when(c.closedAt)}</time>
              </span>
              <a href={c.explorer} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-mono text-small font-semibold text-accent underline underline-offset-4">
                {c.tx.slice(0, 8)}…{c.tx.slice(-8)} ↗<span className="sr-only"> (transaction on Stellar Expert, opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ol>
      )}
      {refunds.length > 0 && (
        <>
          <RefundsHeading className="mt-4 text-label font-semibold uppercase tracking-wider text-text-muted">Refunded</RefundsHeading>
          <ol className="mt-2 divide-y divide-divider border-y border-divider">
            {refunds.map((r) => (
              <li key={r.tx} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                <span className="font-semibold text-refund">
                  <span aria-hidden="true">↩ </span>−{r.amount}
                  <span className="sr-only"> refunded</span>
                </span>
                <span className="text-small text-text-muted">to <span className="font-mono">{short(r.to)}</span></span>
                <a href={r.explorer} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-mono text-small font-semibold text-accent underline underline-offset-4">
                  {r.tx.slice(0, 8)}…{r.tx.slice(-8)} ↗<span className="sr-only"> (transaction on Stellar Expert, opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );

  const announce = (
    <p aria-live="polite" className="sr-only">
      {justSettled ? `Invoice ${invoice.number} is paid: ${invoice.received} ${invoice.asset} received and lodged.` : ""}
    </p>
  );

  if (isSettled && latest) {
    return (
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        {announce}
        <div className="space-y-6">
          {head}
          <div>
            <StateTag state={invoice.state} />
            <p className="mt-3 text-lede font-semibold">
              {invoice.state === "overpaid"
                ? `Paid: ${invoice.received} ${invoice.asset} received, ${invoice.excess} more than due${
                    invoice.excessOutstanding ? "." : invoice.refunded ? `; the ${invoice.refunded} was refunded.` : "."
                  }`
                : `Paid in full: ${invoice.received} ${invoice.asset}, matched to invoice ${invoice.number} by its address.`}
            </p>
          </div>
          {payments("h2")}
          <details className="rounded-md border border-divider bg-surface-raised p-4">
            <summary className="cursor-pointer font-semibold">Payment address</summary>
            <div className="mt-3">
              <AddressFull address={invoice.address} label={`for invoice ${invoice.number}`} />
            </div>
          </details>
        </div>
        <div ref={receipt} className="scroll-mt-6">
          <Counterfoil data={{ invoice, credit: latest, treasury, readAt: checkedAt ?? latest.closedAt }} />
        </div>
      </div>
    );
  }

  // Unpaid: one checkout sheet. The summary (who bills, what's due, what's arrived) sits beside the
  // ways to pay; on a phone the summary comes first, then the test wallet, then the address.
  const partPaid = invoice.state === "part_paid";
  const dueStroops = BigInt(invoice.amountDueStroops);
  const receivedPct = dueStroops > 0n ? Number(((dueStroops - due) * 1000n) / dueStroops) / 10 : 0;
  const testAsset = invoice.asset === "XLM" || invoice.asset === "USDC" ? invoice.asset : null;
  const canTestPay = testAsset !== null && due > 0n;
  return (
    <div className="mx-auto max-w-[68rem]">
      {announce}
      <div className="grid overflow-hidden rounded-xl border border-divider bg-surface-raised shadow-[0_1px_2px_rgb(17_19_26/0.06),0_12px_32px_-12px_rgb(17_19_26/0.18)] lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <div className="space-y-6 border-b border-divider p-5 sm:p-8 lg:border-r lg:border-b-0 lg:p-10">
          {head}
          <div>
            <p className="text-label font-semibold uppercase tracking-wider text-text-muted">{partPaid ? "Still to pay" : "Amount due"}</p>
            <p className="mt-1 font-display text-h1 font-black tabular-nums [font-stretch:68%]">
              {partPaid ? formatAmount(due) : invoice.amountDue}{" "}
              <span className="text-h2 font-bold text-text-muted">{invoice.asset}</span>
            </p>
            {partPaid ? (
              <>
                <div
                  role="progressbar"
                  aria-label="Received so far"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={receivedPct}
                  className="mt-3 h-2 overflow-hidden rounded-full bg-surface-sunk"
                >
                  <div className="h-full rounded-full bg-on-await" style={{ width: `${receivedPct}%` }} />
                </div>
                <p className="mt-2 text-small text-text-muted">
                  {invoice.received} of {invoice.amountDue} {invoice.asset} received
                </p>
              </>
            ) : null}
          </div>

          <section aria-labelledby="status" className="border-t border-divider pt-6">
            <h2 id="status" className="text-label font-semibold uppercase tracking-wider text-text-muted">
              Status
            </h2>
            <div aria-live="polite" className="mt-3 space-y-3">
              <StateTag state={invoice.state} />
              <p className="font-semibold text-pretty">
                {partPaid
                  ? "Send the rest to the same address; it's added to this invoice."
                  : "Nothing received yet. This page updates the moment the payment lands."}
              </p>
            </div>
            {credits.length > 0 ? <div className="mt-4">{payments("h3")}</div> : null}
            <p className={`mt-4 flex items-center gap-2 text-small ${failed ? "font-semibold text-refused" : "text-text-muted"}`}>
              {failed ? null : <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-live motion-safe:animate-pulse" />}
              {failed
                ? "Couldn't reach Stellar just now; still trying."
                : checkedAt
                  ? `Watching Stellar for this payment. Last checked ${checkedAt.slice(11, 19)} UTC.`
                  : "Watching Stellar for this payment…"}
            </p>
          </section>
        </div>

        <div className="space-y-8 p-5 sm:p-8 lg:p-10">
          {canTestPay ? <TestWallet number={invoice.number} address={invoice.address} stroops={invoice.remainingStroops} asset={testAsset} bare /> : null}

          <section aria-labelledby="own-wallet" className={canTestPay ? "border-t border-divider pt-8" : ""}>
            <h2 id="own-wallet" className="font-display text-h3 font-bold [font-stretch:72%]">
              {canTestPay ? "Or pay from your own wallet" : "Pay from your wallet"}
            </h2>
            <p className="mt-1 text-small text-text-muted">
              Send {partPaid ? formatAmount(due) : invoice.amountDue} {invoice.asset} to this address.
            </p>
            <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start">
              <figure className="w-40 shrink-0">
                <div
                  role="img"
                  aria-label={`QR code of the payment address for invoice ${invoice.number}`}
                  className="overflow-hidden rounded-md border border-divider [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: qr }}
                />
                <figcaption className="sr-only">Scan to copy the address into a wallet.</figcaption>
              </figure>
              <div className="min-w-0 space-y-3">
                <AddressFull address={invoice.address} label={`for invoice ${invoice.number}`} stacked />
                <p className="text-small text-pretty text-text-muted">
                  No memo needed: the invoice number is part of the address (the part in blue). Leave any memo field empty. Your
                  wallet must support sending to W addresses (for example Varial 5.54 or later).
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>

      <div className="mt-6">
        <MemoTry number={invoice.number} address={invoice.address} />
      </div>
    </div>
  );
}
