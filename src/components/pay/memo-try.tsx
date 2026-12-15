"use client";

import { useState } from "react";
import { loadSdk, sendWithMemo, type MemoOutcome } from "@/lib/test-wallet-client";

// Why the invoice lives in the address: send a 1-stroop payment to this invoice the old way,
// with a memo, and show what the network answers.
export function MemoTry({ number, address }: { number: string; address: string }) {
  const [state, setState] = useState<{ busy: boolean; outcome?: MemoOutcome; error?: string }>({ busy: false });
  const memo = `INV ${number}`;
  return (
    <details className="group rounded-lg border border-divider bg-surface-raised p-4 sm:p-6">
      <summary className="cursor-pointer list-none font-display text-h3 font-bold [font-stretch:72%] [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="mr-2 inline-block transition-transform group-open:rotate-90">›</span>
        What happens with a memo?
      </summary>
      <p className="mt-2 text-small text-text-muted">
        Before Protocol 30, a payment named its invoice in a memo, and a forgotten memo left the money unmatched. Try it: this sends a
        1-stroop test payment to invoice {number} with the memo &ldquo;{memo}&rdquo;, from the same test wallet.
      </p>
      <button
        type="button"
        disabled={state.busy}
        onClick={async () => {
          setState({ busy: true });
          try {
            const S = await loadSdk();
            setState({ busy: false, outcome: await sendWithMemo(S, address, memo) });
          } catch (e) {
            setState({ busy: false, error: e instanceof Error ? e.message : "Something went wrong. Try again." });
          }
        }}
        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-surface-raised px-4 font-semibold hover:border-text disabled:opacity-70 active:scale-[0.97] transition-transform"
      >
        {state.busy ? "Sending with a memo…" : "Send it with a memo"}
      </button>
      <div aria-live="polite">
        {state.outcome?.refused ? (
          <div className="mt-4 rounded-md border-2 border-refused p-3">
            <p className="font-semibold text-refused">
              Refused by the network: {state.outcome.codeName} ({state.outcome.code}). It never reached the ledger; nothing moved.
            </p>
            <p className="mt-1 text-small text-text-muted">
              A payment to a contract can&apos;t carry a memo, so on Stellar today the invoice has to travel in the address. Its hash, if
              you want to look:{" "}
              <a
                href={`https://stellar.expert/explorer/testnet/tx/${state.outcome.hash}`}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-accent underline underline-offset-4"
              >
                {state.outcome.hash.slice(0, 8)}…{state.outcome.hash.slice(-8)} ↗
                <span className="sr-only"> (the explorer finds no such transaction; opens in a new tab)</span>
              </a>{" "}
              (not found on the ledger).
            </p>
          </div>
        ) : null}
        {state.outcome && !state.outcome.refused ? (
          <p className="mt-4 font-semibold">The network answered {state.outcome.status} for {state.outcome.hash.slice(0, 8)}….</p>
        ) : null}
        {state.error ? <p className="mt-4 font-semibold text-refused">{state.error}</p> : null}
      </div>
    </details>
  );
}
