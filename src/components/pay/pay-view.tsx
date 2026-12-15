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

  // Unpaid. Phone order: invoice, amount, test wallet, address, status, QR, memo.
  const partPaid = invoice.state === "part_paid";
  return (
    <div className="grid items-start gap-8 [grid-template-areas:'head'_'wallet'_'address'_'status'_'qr'_'memo'] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:[grid-template-areas:'head_status'_'address_wallet'_'memo_qr']">
      {announce}
      <div className="[grid-area:head] space-y-5">
        {head}
        <p className="font-display text-h1 font-black [font-stretch:68%]">
          <span className="sr-only">{partPaid ? "Still to pay: " : "Amount due: "}</span>
          {partPaid ? (
            <>
              {formatAmount(due)} <span className="text-h2 font-bold text-text-muted">{invoice.asset} left</span>
            </>
          ) : (
            <>
              {invoice.amountDue} <span className="text-h2 font-bold text-text-muted">{invoice.asset}</span>
            </>
          )}
        </p>
        {partPaid ? (
          <p className="-mt-3 text-text-muted">
            of {invoice.amountDue} {invoice.asset} · {invoice.received} received
          </p>
        ) : null}
      </div>

      {(invoice.asset === "XLM" || invoice.asset === "USDC") && due > 0n ? (
        <div className="[grid-area:wallet]">
          <TestWallet number={invoice.number} address={invoice.address} stroops={invoice.remainingStroops} asset={invoice.asset} />
        </div>
      ) : null}

      <div className="[grid-area:address] space-y-3">
        <h2 className="font-semibold">
          {partPaid ? `Send ${formatAmount(due)} ${invoice.asset} to this address` : "Send exactly this amount to this address"}
        </h2>
        <AddressFull address={invoice.address} label={`for invoice ${invoice.number}`} />
        <p className="max-w-[62ch] text-small text-pretty text-text-muted">
          No memo needed: the invoice number is part of the address (the part in blue). Leave any memo field empty. Your wallet must
          support sending to W addresses (for example Varial 5.54 or later).
        </p>
      </div>

      <section aria-labelledby="status" className="[grid-area:status] rounded-lg border border-divider bg-surface-raised p-4 sm:p-6">
        <h2 id="status" className="text-label font-semibold uppercase tracking-wider text-text-muted">
          Status
        </h2>
        <div aria-live="polite" className="mt-3 space-y-3">
          <StateTag state={invoice.state} />
          <p className="text-lede font-semibold">
            {partPaid
              ? `${invoice.received} of ${invoice.amountDue} ${invoice.asset} received. Send the rest to the same address.`
              : "Nothing received yet."}
          </p>
        </div>
        {credits.length > 0 ? <div className="mt-4">{payments("h3")}</div> : null}
        <p className={`mt-4 text-small ${failed ? "font-semibold text-refused" : "text-text-muted"}`}>
          {failed
            ? "Couldn't reach Stellar just now; still trying."
            : checkedAt
              ? `Checking Stellar every few seconds. Last checked ${checkedAt.slice(11, 19)} UTC.`
              : "Checking Stellar for this payment…"}
        </p>
      </section>

      <figure className="[grid-area:qr] w-48 sm:w-56">
        <div
          role="img"
          aria-label={`QR code of the payment address for invoice ${invoice.number}`}
          className="overflow-hidden rounded-md border border-divider [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: qr }}
        />
        <figcaption className="mt-2 text-small text-pretty text-text-muted">Scan to copy the address into a wallet.</figcaption>
      </figure>

      <div className="[grid-area:memo]">
        <MemoTry number={invoice.number} address={invoice.address} />
      </div>
    </div>
  );
}
