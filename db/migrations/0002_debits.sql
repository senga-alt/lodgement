-- Money going out of the treasury, read from the treasury contract's own events:
-- `refund` (topics: refund, invoice_id, asset; data: amount, to) and
-- `payout` (topics: payout, asset; data: amount, to).

create table debits (
  id bigint generated always as identity primary key,
  treasury_id bigint not null references treasuries (id),
  event_id text not null unique,
  kind text not null check (kind in ('refund', 'payout')),
  tx_hash text not null check (tx_hash ~ '^[0-9a-f]{64}$'),
  ledger integer not null check (ledger > 0),
  closed_at timestamptz not null,
  asset text not null check (asset ~ '^C[A-Z2-7]{55}$'),
  -- A G, M, C or W address: refunds can go back to an exchange's muxed deposit address.
  to_address text not null,
  amount numeric(39, 0) not null check (amount > 0),
  -- The invoice a refund names in its event topic. Payouts name none.
  refund_invoice_number numeric(20, 0),
  -- The invoice that number resolves to in this treasury and asset; null until it exists.
  invoice_id bigint references invoices (id),
  raw jsonb not null,
  ingested_at timestamptz not null default now(),
  check ((kind = 'refund') = (refund_invoice_number is not null))
);
create index debits_invoice_id_idx on debits (invoice_id);
create index debits_treasury_ledger_idx on debits (treasury_id, ledger);

-- One cursor per stream: SAC transfers into the treasury ('credits') and the treasury's own
-- events ('treasury').
alter table indexer_cursors add column stream text not null default 'credits';
alter table indexer_cursors drop constraint indexer_cursors_pkey;
alter table indexer_cursors add primary key (treasury_id, stream);

-- Invoice balances gain what was refunded against each invoice.
create or replace view invoice_balances as
select
  i.id,
  i.treasury_id,
  i.number,
  i.asset,
  i.amount_due,
  i.description,
  i.created_at,
  coalesce(sum(c.amount), 0)::numeric(39, 0) as received,
  count(c.id) as credit_count,
  case
    when coalesce(sum(c.amount), 0) = 0 then 'awaiting'
    when sum(c.amount) < i.amount_due then 'part_paid'
    when sum(c.amount) = i.amount_due then 'lodged'
    else 'overpaid'
  end as state,
  (select coalesce(sum(d.amount), 0) from debits d where d.invoice_id = i.id and d.kind = 'refund')::numeric(39, 0) as refunded
from invoices i
left join credits c on c.invoice_id = i.id
group by i.id;
