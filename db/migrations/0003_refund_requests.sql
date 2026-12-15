-- Refunds the console asked for. At most one in flight per invoice, so two clicks can't send
-- the same excess twice. The refund itself is booked from the chain as a debit (0002).
create table refund_requests (
  id bigint generated always as identity primary key,
  invoice_id bigint not null references invoices (id),
  amount numeric(39, 0) not null check (amount > 0),
  to_address text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'refused', 'failed')),
  tx_hash text check (tx_hash ~ '^[0-9a-f]{64}$'),
  detail text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index refund_requests_invoice_id_idx on refund_requests (invoice_id);
create unique index refund_requests_one_pending on refund_requests (invoice_id) where status = 'pending';
