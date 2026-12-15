"use client";

import { useState } from "react";
import { ensureWallet, loadSdk, preparedTransfer } from "@/lib/test-wallet-client";

// Pays an invoice from a wallet made in this browser, for anyone without a Stellar wallet.
// Testnet only: the key lives in this tab's session storage, funded by Friendbot.

type Step = "create" | "fund" | "send" | "confirm";
const STEPS: Record<Step, string> = {
  create: "Create a test wallet in this browser",
  fund: "Fund it from Stellar's testnet faucet (Friendbot)",
  send: "Send the payment to this invoice's address",
  confirm: "Wait for the ledger to close",
};
type Status = { at: Step | "done"; failed?: string; tx?: string; wallet?: string };

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function TestWallet({ number, address, amount, stroops }: { number: string; address: string; amount: string; stroops: string }) {
  const [status, setStatus] = useState<Status | null>(null);

  async function pay() {
    let at: Step = "create";
    let wallet: string | undefined;
    const step = (s: Step) => {
      at = s;
      setStatus({ at: s, wallet });
    };
    try {
      step("create");
      const S = await loadSdk();
      const w = await ensureWallet(S, () => step("fund"));
      wallet = w.kp.publicKey();
      if (at === "create") step("fund"); // already funded in this tab

      step("send");
      const ready = await preparedTransfer(S, w, address, BigInt(stroops));
      ready.sign(w.kp);
      const sent = await w.server.sendTransaction(ready);
      if (sent.status === "ERROR") throw new Error("The network didn't accept the payment. Try again.");
      const server = w.server;

      step("confirm");
      for (let i = 0; i < 60; i++) {
        const got = await server.getTransaction(sent.hash);
        if (got.status === "SUCCESS") {
          setStatus({ at: "done", tx: sent.hash, wallet });
          // Tell the status panel to read the books now rather than at its next check.
          window.dispatchEvent(new CustomEvent("lodgement:paid"));
          return;
        }
        if (got.status === "FAILED") throw new Error("The payment failed on the network.");
        await pause(1000);
      }
      throw new Error("The payment wasn't confirmed in time. It may still land; this page will show it if it does.");
    } catch (e) {
      setStatus({ at, wallet, failed: e instanceof Error ? e.message : "Something went wrong. Try again." });
    }
  }

  const order: Step[] = ["create", "fund", "send", "confirm"];
  const reached = (s: Step) => status !== null && (status.at === "done" || order.indexOf(s) <= order.indexOf(status.at as Step));

  return (
    <section aria-labelledby="test-wallet" className="rounded-lg border border-divider bg-surface-raised p-4 sm:p-6">
      <h2 id="test-wallet" className="font-display text-h3 font-bold [font-stretch:72%]">
        No wallet? Pay with a test wallet
      </h2>
      <p className="mt-2 text-small text-text-muted">
        Lodgement makes a wallet in this browser, funds it from Stellar&apos;s testnet faucet and sends {amount} XLM to invoice {number}&apos;s
        address. It&apos;s a real testnet transfer; testnet XLM has no value.
      </p>
      {status === null || status.failed ? (
        <button
          type="button"
          onClick={pay}
          className="mt-4 inline-flex min-h-12 items-center justify-center rounded-md bg-accent px-5 font-semibold text-on-accent hover:bg-accent-deep active:scale-[0.97] transition-transform"
        >
          {status?.failed ? "Try again" : `Pay ${amount} XLM with a test wallet`}
        </button>
      ) : null}
      {status && (
        <ol className="mt-4 space-y-2 text-small" aria-live="polite">
          {order.map((s) => {
            const current = status.at === s;
            const failedHere = current && !!status.failed;
            const done = status.at === "done" || order.indexOf(s) < order.indexOf(status.at as Step);
            return (
              <li key={s} className={`flex gap-2 ${reached(s) ? "" : "text-text-muted"}`}>
                <span aria-hidden="true" className="w-4 shrink-0 font-semibold">
                  {failedHere ? "✕" : done ? "✓" : current ? "…" : "·"}
                </span>
                <span className={failedHere ? "font-semibold text-refused" : ""}>
                  {STEPS[s]}
                  {s === "create" && status.wallet ? <span className="font-mono"> ({short(status.wallet)})</span> : null}
                  {failedHere ? `: ${status.failed}` : ""}
                  <span className="sr-only">{failedHere ? " (failed)" : done ? " (done)" : current ? " (in progress)" : ""}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {status?.at === "done" && status.tx ? (
        <p className="mt-3 font-semibold" aria-live="polite">
          Sent.{" "}
          <a
            href={`https://stellar.expert/explorer/testnet/tx/${status.tx}`}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-accent underline underline-offset-4"
          >
            {status.tx.slice(0, 8)}…{status.tx.slice(-8)} ↗<span className="sr-only"> (transaction, opens in a new tab)</span>
          </a>{" "}
          The status above turns to Lodged once Lodgement reads it.
        </p>
      ) : null}
    </section>
  );
}
