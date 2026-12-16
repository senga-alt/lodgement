"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type Cap = { cap: string; refundedToday: string; left: string };
type Outcome =
  | { status: "sent"; tx: string; explorer: string; amount: string; to: string; leftAfter: string | null }
  | { status: "cap_used"; message: string; outstanding: string }
  | { status: "refused"; code: string; message: string; capLeft?: string }
  | { status: "not_allowed" | "in_progress" | "failed"; message: string };

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const toStroops = (s: string) => {
  const [w, f = ""] = s.replace(/,/g, "").split(".");
  return BigInt(w) * 10_000_000n + BigInt(f.padEnd(7, "0").slice(0, 7));
};
const fmt = (n: bigint) => {
  const w = n / 10_000_000n;
  let f = (n % 10_000_000n).toString().padStart(7, "0").replace(/0+$/, "");
  if (f.length < 2) f = f.padEnd(2, "0");
  return `${w}.${f}`;
};

/** Refund an invoice's outstanding excess, after a confirm step that states what will happen. */
export function RefundButton({ number, amount, asset }: { number: string; amount: string; asset: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [payer, setPayer] = useState<string | null>(null);
  const [cap, setCap] = useState<Cap | null>(null);
  const [readFailed, setReadFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  async function open() {
    setOutcome(null);
    setPayer(null);
    setCap(null);
    setReadFailed(false);
    setLoaded(false);
    dialog.current?.showModal();
    try {
      const [inv, c] = await Promise.all([
        fetch(`/api/invoices/${number}`, { cache: "no-store" }).then((r) => r.json()),
        fetch(`/api/refund-cap?asset=${asset}`, { cache: "no-store" }).then((r) => r.json()),
      ]);
      setPayer(inv.refundTo ?? null);
      if (c.error) throw new Error(c.error);
      setCap(c);
    } catch {
      setReadFailed(true);
    } finally {
      setLoaded(true);
    }
  }

  async function send() {
    setBusy(true);
    try {
      const res = await fetch(`/api/invoices/${number}/refund`, { method: "POST" });
      // The books are re-read when the dialog closes, not now: a refund that clears the excess removes
      // this button from the table, and the confirmation (with its transaction link) would go with it.
      setOutcome((await res.json()) as Outcome);
    } catch {
      setOutcome({ status: "failed", message: "Couldn't reach Lodgement. Nothing was refunded; try again." });
    } finally {
      setBusy(false);
    }
  }

  // What goes now: the excess, or what today's cap still allows if that's less.
  const excess = toStroops(amount);
  const capLeft = cap ? toStroops(cap.left) : null;
  const now = capLeft === null ? excess : excess < capLeft ? excess : capLeft;
  const later = excess - now;

  const btn = "min-h-11 rounded-md px-4 font-semibold active:scale-[0.97] transition-transform disabled:opacity-70";
  return (
    <>
      <button type="button" onClick={open} className={`${btn} mt-2 border border-refund bg-surface-raised text-small text-refund hover:bg-surface`}>
        Refund excess ({amount} {asset})
      </button>
      <dialog
        ref={dialog}
        onClose={() => {
          if (outcome) router.refresh();
        }}
        aria-labelledby={`refund-${number}`}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg border border-divider bg-surface-raised p-0 text-left text-text shadow-2xl backdrop:bg-text/40"
      >
        <div className="space-y-4 p-5 sm:p-6">
          <h2 id={`refund-${number}`} className="font-display text-h3 font-black [font-stretch:72%]">
            {capLeft === 0n ? `Refund for invoice ${number}` : `Refund ${fmt(now)} ${asset} now for invoice ${number}?`}
          </h2>
          {!outcome && (
            <>
              {capLeft !== 0n && (
              <p className="font-normal">
                Sends {fmt(now)} {asset} back to{" "}
                {payer ? (
                  <>
                    <span className="font-mono font-semibold">{short(payer)}</span>, whose payment to invoice {number} made the excess
                  </>
                ) : (
                  <>the address whose payment to invoice {number} made the excess</>
                )}
                . It&apos;s a real transaction on Stellar testnet and can&apos;t be undone.
              </p>
              )}
              <p className="text-small font-normal text-text-muted" aria-live="polite">
                {cap
                  ? capLeft === 0n
                    ? `Today's refund cap of ${cap.cap} ${asset} is used up. The ${amount} ${asset} excess stays on the invoice; refund it after 00:00 UTC.`
                    : `Today's refund cap: ${cap.cap} ${asset} · ${cap.refundedToday} used · ${cap.left} left.${later > 0n ? ` The other ${fmt(later)} ${asset} of the excess stays on the invoice for a later day.` : ""} The treasury contract enforces the cap.`
                  : readFailed
                    ? "Couldn't read today's refund cap. The treasury contract still enforces it."
                    : "Reading today's refund cap from the treasury…"}
              </p>
            </>
          )}
          {loaded && !payer && !outcome ? (
            <p className="font-semibold text-refused">
              This excess spans payments from more than one address, so Lodgement can&apos;t tell whose it is. Refund it by hand.
            </p>
          ) : null}
          <div aria-live="polite">
            {outcome?.status === "sent" && (
              <p className="font-semibold">
                Refunded {outcome.amount} {asset} to <span className="font-mono">{short(outcome.to)}</span>
                {outcome.leftAfter ? ` (${outcome.leftAfter} ${asset} of the excess left for a later day)` : ""}.{" "}
                <a href={outcome.explorer} target="_blank" rel="noreferrer" className="font-mono text-accent underline underline-offset-4">
                  {outcome.tx.slice(0, 8)}…{outcome.tx.slice(-8)} ↗<span className="sr-only"> (transaction, opens in a new tab)</span>
                </a>
              </p>
            )}
            {outcome?.status === "refused" && (
              <p className="font-semibold text-refused">
                {outcome.message}
                {outcome.capLeft ? ` ${outcome.capLeft} ${asset} left today.` : ""} Nothing was sent.
              </p>
            )}
            {outcome?.status === "cap_used" && <p className="rounded bg-await px-2 py-1 font-semibold text-on-await">{outcome.message}</p>}
            {outcome && outcome.status !== "sent" && outcome.status !== "refused" && outcome.status !== "cap_used" && (
              <p className="font-semibold text-refused">{outcome.message}</p>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => dialog.current?.close()} className={`${btn} border border-border bg-surface-raised text-text hover:border-text`}>
              {outcome || capLeft === 0n ? "Close" : "Cancel"}
            </button>
            {!outcome && capLeft !== 0n && (
              <button
                type="button"
                onClick={send}
                disabled={busy || !loaded || !payer}
                className={`${btn} bg-refund text-paper hover:brightness-90`}
              >
                {busy ? "Sending refund…" : !loaded ? "Reading the cap…" : `Send ${fmt(now)} ${asset} back`}
              </button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
