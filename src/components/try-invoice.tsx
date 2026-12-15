"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// The quickest way in: issue a fresh 1.00 test invoice (USDC by default) and open its pay page,
// where the test wallet can pay it with no wallet installed.
export function TryInvoice({ className, asset = "USDC", label = "Pay a test invoice" }: { className: string; asset?: "USDC" | "XLM"; label?: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  return (
    <>
      <button
        type="button"
        disabled={state === "busy"}
        className={className}
        onClick={async () => {
          setState("busy");
          try {
            const res = await fetch("/api/invoices", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ amount: "1.00", asset, description: "Test invoice" }),
            });
            const body = await res.json();
            if (!res.ok) throw new Error(body.error);
            router.push(`/pay/${body.invoice.number}#test-wallet`);
          } catch {
            setState("failed");
          }
        }}
      >
        {state === "busy" ? "Issuing an invoice…" : label} <span aria-hidden="true">&nbsp;→</span>
      </button>
      {state === "failed" ? (
        <p role="alert" className="font-semibold">
          Couldn&apos;t issue a test invoice just now. Try again.
        </p>
      ) : null}
    </>
  );
}
