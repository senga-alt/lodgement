import Link from "next/link";

// The mark: a counterfoil stub, notched where it tears, with the L of Lodgement.
// One outline shared by the favicon, the app icon and the link preview (src/app/icon.svg,
// scripts/brand.mjs), so every surface draws the same object.
export const TICKET_PATH =
  "M9 4H55A5 5 0 0 1 60 9V39.5A5.5 5.5 0 0 0 60 50.5V55A5 5 0 0 1 55 60H9A5 5 0 0 1 4 55V50.5A5.5 5.5 0 0 0 4 39.5V9A5 5 0 0 1 9 4Z";
export const L_PATH = "M19 9h12v24h15v8H19z";

const TONES = {
  // carbon stub on light grounds; paper stub on the carbon hero
  carbon: { stub: "var(--color-accent)", letter: "var(--color-paper)" },
  paper: { stub: "var(--color-paper)", letter: "var(--color-accent)" },
} as const;

export function Mark({ tone = "carbon", className }: { tone?: keyof typeof TONES; className?: string }) {
  const t = TONES[tone];
  return (
    <svg viewBox="4 4 56 56" className={className} aria-hidden="true" focusable="false">
      <path d={TICKET_PATH} fill={t.stub} />
      <path d={L_PATH} fill={t.letter} />
    </svg>
  );
}

/** The lockup in every page header: the mark and the wordmark, linking home (not on home). */
export function Logo({ tone = "carbon", home = false }: { tone?: keyof typeof TONES; home?: boolean }) {
  const cls = "inline-flex min-h-11 items-center gap-2.5 font-display text-h3 font-black uppercase tracking-wide [font-stretch:70%]";
  const body = (
    <>
      <Mark tone={tone} className="size-[1.6em] shrink-0" />
      Lodgement
    </>
  );
  return home ? <span className={cls}>{body}</span> : <Link href="/" className={cls}>{body}</Link>;
}
