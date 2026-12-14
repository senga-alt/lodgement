// One state vocabulary across the console, the pay page and the landing.
// Colour is never the only signal: each state has a word and a shape.
import type { InvoiceView } from "@/lib/books";

export function StateTag({ state }: { state: InvoiceView["state"] }) {
  if (state === "awaiting")
    return (
      <span className="inline-flex items-center gap-2 rounded px-2 py-1 text-small font-semibold bg-await text-on-await">
        <span aria-hidden="true" className="size-2.5 rounded-full border-[1.5px] border-current" />
        Awaiting payment
      </span>
    );
  if (state === "part_paid")
    return (
      <span className="inline-flex items-center gap-2 rounded px-2 py-1 text-small font-semibold bg-await text-on-await">
        <span aria-hidden="true" className="size-2.5 rounded-full border-[1.5px] border-current bg-[linear-gradient(90deg,currentColor_50%,transparent_50%)]" />
        Part-paid
      </span>
    );
  return (
    <span className="inline-flex items-center gap-2 rounded px-2 py-1 text-small font-semibold bg-accent-wash text-accent">
      <span aria-hidden="true" className="size-2.5 rounded-[2px] bg-current" />
      Lodged
    </span>
  );
}
