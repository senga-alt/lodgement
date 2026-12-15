"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type Cap = { cap: string; refundedToday: string; left: string };
type Outcome =
  | { status: "sent"; tx: string; explorer: string; amount: string; to: string }
  | { status: "refused"; code: string; message: string; capLeft?: string }
  | { status: "not_allowed" | "in_progress" | "failed"; message: string };

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

/** Refund an invoice's outstanding excess, after a confirm step that states what will happen. */
export function RefundButton({ number, amount, asset }: { number: string; amount: string; asset: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [payer, setPayer] = useState<string | null>(null);
  const [cap, setCap] = useState<Cap | null>(null);
  const [readFailed, setReadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  async function open() {
    setOutcome(null);
    setPayer(null);
    setCap(null);
    setReadFailed(false);
    dialog.current?.showModal();
    try {
      const [inv, c] = await Promise.all([
        fetch(`/api/invoices/${number}`, { cache: "no-store" }).then((r) => r.json()),
        fetch(`/api/refund-cap?asset=${asset}`, { cache: "no-store" }).then((r) => r.json()),
      ]);
      const payers = [...new Set((inv.credits ?? []).map((x: { from: string }) => x.from))] as string[];
      setPayer(payers.length === 1 ? payers[0] : null);
      if (c.error) throw new Error(c.error);
      setCap(c);
    } catch {
      setReadFailed(true);
    }
  }

  async function send() {
    setBusy(true);
    try {
      const res = await fetch(`/api/invoices/${number}/refund`, { method: "POST" });
      setOutcome((await res.json()) as Outcome);
      router.refresh();
    } catch {
      setOutcome({ status: "failed", message: "Couldn't reach Lodgement. Nothing was refunded; try again." });
    } finally {
      setBusy(false);
    }
  }

  const btn = "min-h-11 rounded-md px-4 font-semibold active:scale-[0.97] transition-transform disabled:opacity-70";
  return (
    <>
      <button type="button" onClick={open} className={`${btn} mt-2 border border-refund bg-surface-raised text-small text-refund hover:bg-surface`}>
        Refund {amount} {asset}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`refund-${number}`}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg border border-divider bg-surface-raised p-0 text-left text-text shadow-2xl backdrop:bg-text/40"
      >
        <div className="space-y-4 p-5 sm:p-6">
          <h2 id={`refund-${number}`} className="font-display text-h3 font-black [font-stretch:72%]">
            Refund {amount} {asset} for invoice {number}?
          </h2>
          {!outcome && (
            <>
              <p className="font-normal">
                Sends {amount} {asset} back to{" "}
                {payer ? <span className="font-mono font-semibold">{short(payer)}</span> : "the address that paid"}, the address that paid
                invoice {number}. It&apos;s a real transaction on Stellar testnet and can&apos;t be undone.
              </p>
              <p className="text-small font-normal text-text-muted" aria-live="polite">
                {cap
                  ? `Today's refund cap: ${cap.cap} ${asset} · ${cap.refundedToday} used · ${cap.left} left. The treasury contract enforces it.`
                  : readFailed
                    ? "Couldn't read today's refund cap. The treasury contract still enforces it."
                    : "Reading today's refund cap from the treasury…"}
              </p>
            </>
          )}
          <div aria-live="polite">
            {outcome?.status === "sent" && (
              <p className="font-semibold">
                Refunded {outcome.amount} {asset} to <span className="font-mono">{short(outcome.to)}</span>.{" "}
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
            {outcome && outcome.status !== "sent" && outcome.status !== "refused" && <p className="font-semibold text-refused">{outcome.message}</p>}
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => dialog.current?.close()} className={`${btn} border border-border bg-surface-raised text-text hover:border-text`}>
              {outcome ? "Close" : "Cancel"}
            </button>
            {!outcome && (
              <button type="button" onClick={send} disabled={busy} className={`${btn} bg-text text-surface hover:bg-accent-deep`}>
                {busy ? "Sending refund…" : `Send refund`}
              </button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
