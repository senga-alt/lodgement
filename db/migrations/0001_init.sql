-- Lodgement: invoices, and the credits read from the chain that settle them.
--
-- Money is stored in stroops as numeric(39,0): exact, and wide enough for any i128.
-- Invoice state is never stored; it is derived from the credits lodged against the invoice
-- (see the invoice_balances view), so it can't drift from the chain.

create table treasuries (
  id bigint generated always as identity primary key,
  contract_id text not null unique check (contract_id ~ '^C[A-Z2-7]{55}$'),
  network text not null check (network in ('testnet', 'mainnet')),
  name text not null check (length(name) between 1 and 120),
  created_at timestamptz not null default now()
);

create table invoices (
  id bigint generated always as identity primary key,
  treasury_id bigint not null references treasuries (id),
  -- The muxed id of the invoice's W address. Issued by us, so it fits a positive bigint.
  number bigint not null check (number > 0),
  -- The Stellar Asset Contract the invoice is payable in.
  asset text not null check (asset ~ '^C[A-Z2-7]{55}$'),
  amount_due numeric(39, 0) not null check (amount_due > 0),
  description text not null default '' check (length(description) <= 500),
  created_at timestamptz not null default now(),
  unique (treasury_id, number)
);

-- One row per Stellar Asset Contract `transfer` event that credited a treasury.
create table credits (
  id bigint generated always as identity primary key,
  treasury_id bigint not null references treasuries (id),
  -- RPC's event id is unique per event: ingesting the same event twice is a no-op.
  event_id text not null unique,
  tx_hash text not null check (tx_hash ~ '^[0-9a-f]{64}$'),
  ledger integer not null check (ledger > 0),
  closed_at timestamptz not null,
  asset text not null check (asset ~ '^C[A-Z2-7]{55}$'),
  from_address text not null,
  amount numeric(39, 0) not null check (amount > 0),
  -- `to_muxed_id` from the event: any u64, so numeric. Null when the payment had no mux id.
  muxed_id numeric(20, 0) check (muxed_id between 0 and 18446744073709551615),
  -- The invoice this credit was lodged against; null means unmatched.
  invoice_id bigint references invoices (id),
  -- The event as RPC returned it (topics and value as base64 XDR), kept because RPC
  -- forgets events after about 7 days.
  raw jsonb not null,
  ingested_at timestamptz not null default now()
);
create index credits_invoice_id_idx on credits (invoice_id);
create index credits_treasury_ledger_idx on credits (treasury_id, ledger);

-- How far the indexer has read, per treasury.
create table indexer_cursors (
  treasury_id bigint primary key references treasuries (id),
  last_ledger integer not null check (last_ledger >= 0),
  updated_at timestamptz not null default now()
);

-- Each invoice with the total lodged against it and its derived state.
create view invoice_balances as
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
  end as state
from invoices i
left join credits c on c.invoice_id = i.id
group by i.id;
