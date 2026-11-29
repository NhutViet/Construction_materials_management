-- Lịch sử từng lần thanh toán của hóa đơn và phiếu nhập.
-- Chạy trong Supabase SQL Editor sau các file migration trước.

create table if not exists public.payment_records (
  "_id" uuid primary key default gen_random_uuid(),
  "invoiceId" uuid references public.invoices("_id") on delete cascade,
  "stockInId" uuid references public.stock_in("_id") on delete cascade,
  "documentNumber" text not null,
  "counterpartyName" text,
  amount numeric not null check (amount > 0),
  method text not null default 'cash',
  notes text,
  "totalAmount" numeric not null default 0,
  "paidAmountAfter" numeric not null default 0,
  "remainingAfter" numeric not null default 0,
  "paymentStatusAfter" text not null default 'unpaid',
  "paidBy" uuid,
  "paidByName" text,
  "paidAt" timestamptz not null default now(),
  "createdAt" timestamptz not null default now(),
  constraint payment_records_one_document
    check ((("invoiceId" is not null)::int + ("stockInId" is not null)::int) = 1)
);

create index if not exists payment_records_paid_idx
  on public.payment_records ("paidAt" desc);

create index if not exists payment_records_invoice_idx
  on public.payment_records ("invoiceId");

create index if not exists payment_records_stock_in_idx
  on public.payment_records ("stockInId");

alter table public.payment_records enable row level security;

drop policy if exists "authenticated_all_payment_records" on public.payment_records;
create policy "authenticated_all_payment_records"
  on public.payment_records
  for all to authenticated
  using (true)
  with check (true);

grant select, insert, update, delete on public.payment_records to authenticated;

-- Làm mới schema cache của PostgREST để API nhận bảng mới ngay.
notify pgrst, 'reload schema';
