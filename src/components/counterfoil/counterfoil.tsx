// The counterfoil: the depositor's half of a lodgement slip, filled in from the chain.
// Every value on it is read from the books and links back to the Stellar transaction.
import type { CreditView, InvoiceView } from "@/lib/books";
import s from "./counterfoil.module.css";

export type CounterfoilData = { invoice: InvoiceView; credit: CreditView; treasury: string; readAt: string };
export type CounterfoilVariant = "stub" | "slip" | "receipt";

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

/**
 * The treasury part of a W address (53 characters), breakable only between four chunks:
 * "W" plus 13, then 13, 13, 13. Copies without spaces, and never leaves a lone character.
 */
function Chunked({ text }: { text: string }) {
  const parts = [text.slice(0, 14), ...(text.slice(14).match(/.{1,13}/g) ?? [])];
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 ? <wbr /> : null}
        </span>
      ))}
    </>
  );
}
const dateOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const timeOf = (iso: string) => iso.slice(11, 16);

export function Counterfoil({ data, variant = "stub" }: { data: CounterfoilData; variant?: CounterfoilVariant }) {
  const { invoice, credit, treasury } = data;
  const lodged = invoice.state === "lodged" || invoice.state === "overpaid";
  const summary = `Counterfoil for invoice ${invoice.number}: ${credit.amount} paid to its W address, ${lodged ? "lodged" : "part-paid"} at ledger ${credit.ledger.toLocaleString("en")}, ${dateOf(credit.closedAt)} ${timeOf(credit.closedAt)} UTC.`;

  const number = <div className={s.number}>#{invoice.number}</div>;
  const amount = (
    <div className={s.amount}>
      {credit.amount.replace(` ${invoice.asset}`, "")} <small>{invoice.asset}</small>
    </div>
  );
  const state = (
    <div className={s.state}>
      <span className="sr-only">Was awaiting payment, now {lodged ? "lodged" : "part-paid"}.</span>
      <span className={s.was} aria-hidden="true">Awaiting payment</span>
      <span className={s.to} aria-hidden="true">→</span>
      <span className={s.now} aria-hidden="true">{lodged ? "Lodged" : "Part-paid"}</span>
    </div>
  );
  const stamp = (
    <div className={s.stamp} aria-hidden="true">
      <b>{lodged ? "Lodged" : "Part"}</b>
      <small>
        {dateOf(credit.closedAt)}
        <span className={s.stampTime}> · {timeOf(credit.closedAt)}</span>
      </small>
      <small>Ledger {credit.ledger.toLocaleString("en")}</small>
    </div>
  );
  const fields = (
    <dl className={s.fields}>
      <div className={`${s.f} ${s.fill}`}>
        <dt>Paid to</dt>
        <dd className={s.addr}>
          <span className={s.shared}>
            <Chunked text={invoice.address.slice(0, 53)} />
          </span>
          <span className={s.id}>{invoice.address.slice(53, 66)}</span>
          {invoice.address.slice(66)}
        </dd>
      </div>
      <div className={`${s.f} ${s.fill}`}>
        <dt>From</dt>
        <dd className={s.mono}>{short(credit.from)}</dd>
      </div>
      <div className={`${s.f} ${s.fill}`}>
        <dt>Closed</dt>
        <dd>
          <time dateTime={credit.closedAt}>
            {dateOf(credit.closedAt)}, {timeOf(credit.closedAt)} UTC
          </time>
        </dd>
      </div>
    </dl>
  );
  const match = (
    <div className={`${s.match} ${s.fill}`}>
      <span>Matched by to_muxed_id</span>
      <b>{invoice.number}</b>
    </div>
  );
  const proof = (
    <div className={`${s.proof} ${s.fill}`}>
      <span className={s.mono}>{short(credit.tx)}</span>
      <a href={credit.explorer} target="_blank" rel="noreferrer">
        Verify on Stellar Expert ↗<span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );

  if (variant === "slip") {
    return (
      <article aria-label={summary} className={`${s.sheet} ${s.slip}`}>
        <div className={s.left}>
          <span className={s.label}>Counterfoil</span>
          {number}
          {amount}
          {state}
        </div>
        <div className={`${s.right} ${s.perfV}`}>
          <span className={s.label}>Treasury · {short(treasury)}</span>
          {fields}
          {match}
          {proof}
        </div>
        {stamp}
      </article>
    );
  }

  if (variant === "receipt") {
    return (
      <article aria-label={summary} className={`${s.sheet} ${s.receipt}`}>
        <span className={s.label}>Counterfoil · Treasury {short(treasury)}</span>
        {number}
        {amount}
        {state}
        <div className={s.perf} />
        {fields}
        {match}
        {proof}
        {stamp}
      </article>
    );
  }

  return (
    <article aria-label={summary} className={`${s.sheet} ${s.notched} ${s.stub}`}>
      <div className={s.head}>
        <span className={s.label}>Counterfoil</span>
        <span className={s.label}>Treasury · {short(treasury)}</span>
      </div>
      {number}
      {amount}
      {state}
      {stamp}
      <div className={s.perf} />
      {fields}
      {match}
      {proof}
    </article>
  );
}
