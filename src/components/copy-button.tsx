"use client";

import { useState } from "react";

export function CopyButton({ value, label, primary = false, text = "Copy" }: { value: string; label: string; primary?: boolean; text?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setState("copied");
        } catch {
          setState("failed");
        }
        setTimeout(() => setState("idle"), 2000);
      }}
      className={
        primary
          ? "inline-flex min-h-12 shrink-0 items-center justify-center rounded-md bg-text px-5 font-semibold text-surface-raised hover:bg-accent-deep active:scale-[0.97] transition-transform"
          : "inline-flex min-h-11 shrink-0 items-center rounded-md border border-border bg-surface-raised px-3 text-small font-semibold hover:border-text active:scale-[0.97] transition-transform"
      }
    >
      {/* The visible words are the accessible name; the context follows for screen readers. */}
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Copy failed: select the text" : text}</span>
      <span className="sr-only"> {label}</span>
    </button>
  );
}
