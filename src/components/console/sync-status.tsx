"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type SyncState = { kind: "checking" | "done" | "failed"; text?: string; recorded?: number };

/** Ask the indexer for new payments. Pure: returns what happened, sets nothing. */
async function checkForPayments(): Promise<SyncState> {
  try {
    const res = await fetch("/api/sync", { method: "POST" });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error);
    const n = body.recorded as number;
    return {
      kind: "done",
      recorded: n,
      text: body.skipped
        ? "Checked moments ago"
        : n
          ? `${n} new payment${n === 1 ? "" : "s"} recorded`
          : `No new payments up to ledger ${Number(body.toLedger).toLocaleString("en")}`,
    };
  } catch {
    return { kind: "failed", text: "Couldn't reach Stellar just now. The books show what was recorded before." };
  }
}

// Asks the indexer for new payments when the console opens, and on demand.
export function SyncStatus({ readAt }: { readAt: string }) {
  const router = useRouter();
  const [state, setState] = useState<SyncState>({ kind: "checking" });

  const apply = (s: SyncState) => {
    setState(s);
    if (s.recorded) router.refresh();
  };

  useEffect(() => {
    let live = true;
    checkForPayments().then((s) => {
      if (!live) return;
      setState(s);
      if (s.recorded) router.refresh();
    });
    return () => {
      live = false;
    };
  }, [router]);

  const time = new Date(readAt).toISOString().slice(11, 19);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-small text-text-muted">
      <span>
        Books read at <time dateTime={readAt}>{time} UTC</time>
      </span>
      <span aria-live="polite" className={state.kind === "failed" ? "font-semibold text-refused" : ""}>
        {state.kind === "checking" ? "Checking Stellar for payments…" : state.text}
      </span>
      <button
        type="button"
        onClick={() => {
          setState({ kind: "checking" });
          checkForPayments().then(apply);
        }}
        disabled={state.kind === "checking"}
        className="min-h-11 rounded-md border border-border bg-surface-raised px-3 font-semibold text-text hover:border-text disabled:opacity-70"
      >
        Check for payments
      </button>
    </div>
  );
}
