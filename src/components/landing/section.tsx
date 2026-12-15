// Landing section scaffold: a heading in the display face and an optional lede. No eyebrow:
// the heading carries the section.
export function Section({
  id,
  title,
  lede,
  tone = "counter",
  children,
}: {
  id: string;
  title: string;
  lede?: string;
  tone?: "counter" | "carbon";
  children: React.ReactNode;
}) {
  const carbon = tone === "carbon";
  return (
    <section aria-labelledby={`${id}-title`} className={carbon ? "bg-accent text-on-accent" : "bg-surface text-text"}>
      <div className="mx-auto max-w-page px-4 py-16 sm:px-8 sm:py-24">
        <h2 id={`${id}-title`} className="max-w-[18ch] font-display text-[clamp(2rem,1.2rem+2.6vw,3.5rem)] leading-[1.02] font-[740] text-balance [font-stretch:66%]">
          {title}
        </h2>
        {lede ? <p className={`mt-5 max-w-[52ch] text-lede text-pretty ${carbon ? "text-on-accent-muted" : "text-text-muted"}`}>{lede}</p> : null}
        <div className="mt-10 sm:mt-12">{children}</div>
      </div>
    </section>
  );
}
