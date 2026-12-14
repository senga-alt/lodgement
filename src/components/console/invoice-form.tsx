"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AddressFull } from "../address";

type Fields = Partial<Record<"asset" | "amount" | "description" | "number", string>>;
type Created = { number: string; amountDue: string; asset: string; address: string };

export function InvoiceForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Fields>({});
  const [created, setCreated] = useState<Created | null>(null);

  async function submit(form: HTMLFormElement) {
    setBusy(true);
    setError(null);
    setFields({});
    const data = Object.fromEntries(new FormData(form));
    if (!String(data.amount ?? "").trim()) {
      setFields({ amount: "Enter an amount like 3.00" });
      setBusy(false);
      return;
    }
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? "Couldn't create the invoice.");
        setFields(body.fields ?? {});
        return;
      }
      setCreated(body.invoice);
      form.reset();
      router.refresh();
    } catch {
      setError("Couldn't reach Lodgement. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const fieldError = (name: keyof Fields) =>
    fields[name] ? (
      <p id={`${name}-error`} className="mt-1 text-small font-semibold text-refused">
        {fields[name]}
      </p>
    ) : null;
  const input =
    "mt-1 block w-full min-h-11 rounded-md border border-border bg-surface-raised px-3 text-body focus:border-accent aria-invalid:border-refused";

  return (
    <section aria-labelledby="new-invoice" className="rounded-lg border border-divider bg-surface-raised p-4 sm:p-6">
      <h2 id="new-invoice" className="font-display text-h3 font-bold [font-stretch:72%]">
        New invoice
      </h2>
      <form
        className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,10rem)_minmax(0,7rem)_minmax(0,1fr)_auto] sm:items-start"
        onSubmit={(e) => {
          e.preventDefault();
          submit(e.currentTarget);
        }}
        noValidate
      >
        <label className="block text-small font-semibold">
          Amount due
          <input
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="3.00"
            required
            aria-invalid={!!fields.amount}
            aria-describedby={fields.amount ? "amount-error" : undefined}
            className={input}
          />
          {fieldError("amount")}
        </label>
        <label className="block text-small font-semibold">
          Asset
          <select name="asset" defaultValue="XLM" aria-invalid={!!fields.asset} className={input}>
            <option value="XLM">XLM</option>
            <option value="USDC">USDC</option>
          </select>
          {fieldError("asset")}
        </label>
        <label className="block text-small font-semibold">
          Description <span className="font-normal text-text-muted">(optional)</span>
          <input
            name="description"
            maxLength={500}
            placeholder="Website build, December"
            aria-invalid={!!fields.description}
            aria-describedby={fields.description ? "description-error" : undefined}
            className={input}
          />
          {fieldError("description")}
        </label>
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 self-end rounded-md bg-text px-5 font-semibold text-surface hover:bg-accent-deep disabled:opacity-70 active:scale-[0.97] transition-transform sm:mt-6"
        >
          {busy ? "Creating…" : "Create invoice"}
        </button>
        <details className="sm:col-span-4" open={!!fields.number}>
          <summary className="cursor-pointer text-small font-semibold text-text-muted">Use a specific invoice number</summary>
          <label className="mt-2 block max-w-xs text-small font-semibold">
            Invoice number
            <input
              name="number"
              inputMode="numeric"
              placeholder="Next number"
              aria-invalid={!!fields.number}
              aria-describedby={fields.number ? "number-error" : undefined}
              className={input}
            />
            {fieldError("number")}
          </label>
        </details>
      </form>

      <div aria-live="polite">
        {error ? <p className="mt-4 font-semibold text-refused">{error}</p> : null}
        {created ? (
          <div className="mt-5 border-t border-divider pt-4">
            <p className="font-semibold">
              Invoice {created.number} created: {created.amountDue} {created.asset} due. Its payment address:
            </p>
            <div className="mt-2">
              <AddressFull address={created.address} label={`Copy the payment address for invoice ${created.number}`} />
            </div>
            <p className="mt-3">
              <Link href={`/pay/${created.number}`} className="font-semibold text-accent underline underline-offset-4">
                Open the pay page for invoice {created.number} →
              </Link>{" "}
              <span className="text-small text-text-muted">Share this link with the payer.</span>
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
