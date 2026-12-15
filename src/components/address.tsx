// A muxed contract address (W…). The invoice id lives in characters 53–65 and is marked in
// carbon; the last three characters are the checksum.
import { CopyButton } from "./copy-button";

export function AddressTail({ address }: { address: string }) {
  return (
    <span className="font-mono text-small whitespace-nowrap" title={address}>
      <span className="sr-only">{address}</span>
      <span aria-hidden="true">
        W…<b className="font-semibold text-accent underline decoration-accent underline-offset-4">{address.slice(53, 66)}</b>
        {address.slice(66)}
      </span>
    </span>
  );
}

export function AddressFull({ address, label, primary = false }: { address: string; label: string; primary?: boolean }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
      {/* Two chunks: the treasury's part, then the invoice id and checksum, never split. */}
      <code className="font-mono text-small leading-relaxed text-text-muted">
        <span className="block break-all">{address.slice(0, 53)}</span>
        <span className="block whitespace-nowrap">
          <b className="font-semibold text-accent underline decoration-accent underline-offset-4">{address.slice(53, 66)}</b>
          <span className="text-text">{address.slice(66)}</span>
        </span>
      </code>
      <CopyButton value={address} label={label} primary={primary} text={primary ? "Copy address" : "Copy"} />
    </div>
  );
}
