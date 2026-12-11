-- Phiếu trả hàng liên kết hóa đơn gốc.
-- Hóa đơn gốc giữ nguyên lịch sử; phiếu trả hàng là chứng từ giảm trừ.

create table if not exists public.return_records (
  "_id" uuid primary key default gen_random_uuid(),
  "returnNumber" text not null unique,
  "invoiceId" uuid not null references public.invoices("_id") on delete cascade,
  "invoiceNumber" text not null,
  "customerName" text,
  "customerPhone" text,
  "returnDate" timestamptz not null default now(),
  items jsonb not null default '[]'::jsonb,
  subtotal numeric not null default 0,
  "discountAmount" numeric not null default 0,
  "totalAmount" numeric not null default 0,
  "costAmount" numeric not null default 0,
  "debtOffsetAmount" numeric not null default 0,
  "refundAmount" numeric not null default 0,
  "creditAmount" numeric not null default 0,
  settlement text not null default 'debt',
  notes text,
  "createdBy" uuid,
  "isDeleted" boolean not null default false,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create index if not exists return_records_invoice_idx
  on public.return_records ("invoiceId", "returnDate" desc);

create index if not exists return_records_created_idx
  on public.return_records ("createdAt" desc);

alter table public.return_records enable row level security;

drop policy if exists "authenticated_all_return_records" on public.return_records;
create policy "authenticated_all_return_records"
  on public.return_records
  for all to authenticated
  using (
    exists (
      select 1 from public.invoices i
      where i."_id" = return_records."invoiceId"
        and i."createdBy" = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.invoices i
      where i."_id" = return_records."invoiceId"
        and i."createdBy" = auth.uid()
    )
  );

grant select, insert, update, delete on public.return_records to authenticated;

-- Tổng đã trả hàng / giá vốn đã hoàn lại, dùng khi tính lại hóa đơn.
alter table public.invoices
  add column if not exists "returnedAmount" numeric not null default 0;
alter table public.invoices
  add column if not exists "returnedCost" numeric not null default 0;

notify pgrst, 'reload schema';
