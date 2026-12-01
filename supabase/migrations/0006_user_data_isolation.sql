-- Cô lập dữ liệu theo tài khoản đăng nhập.
-- Mỗi tài khoản chỉ đọc/ghi được dữ liệu do chính tài khoản đó tạo.

-- ---------------------------------------------------------------- materials
drop policy if exists "authenticated_all_materials" on public.materials;
create policy "authenticated_all_materials"
  on public.materials
  for all to authenticated
  using ("userId" = auth.uid())
  with check ("userId" = auth.uid());

-- ---------------------------------------------------------------- invoices
drop policy if exists "authenticated_all_invoices" on public.invoices;
create policy "authenticated_all_invoices"
  on public.invoices
  for all to authenticated
  using ("createdBy" = auth.uid())
  with check ("createdBy" = auth.uid());

-- ---------------------------------------------------------------- stock_in
drop policy if exists "authenticated_all_stock_in" on public.stock_in;
create policy "authenticated_all_stock_in"
  on public.stock_in
  for all to authenticated
  using (coalesce("userId", "createdBy") = auth.uid())
  with check (coalesce("userId", "createdBy") = auth.uid());

-- ---------------------------------------------------------------- delivery_records
drop policy if exists "authenticated_all_delivery_records" on public.delivery_records;
create policy "authenticated_all_delivery_records"
  on public.delivery_records
  for all to authenticated
  using (
    exists (
      select 1
      from public.invoices i
      where i."_id" = delivery_records."invoiceId"
        and i."createdBy" = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.invoices i
      where i."_id" = delivery_records."invoiceId"
        and i."createdBy" = auth.uid()
    )
  );

-- ---------------------------------------------------------------- payment_records
drop policy if exists "authenticated_all_payment_records" on public.payment_records;
create policy "authenticated_all_payment_records"
  on public.payment_records
  for all to authenticated
  using (
    (
      "invoiceId" is not null
      and exists (
        select 1
        from public.invoices i
        where i."_id" = payment_records."invoiceId"
          and i."createdBy" = auth.uid()
      )
    )
    or
    (
      "stockInId" is not null
      and exists (
        select 1
        from public.stock_in s
        where s."_id" = payment_records."stockInId"
          and coalesce(s."userId", s."createdBy") = auth.uid()
      )
    )
  )
  with check (
    (
      "invoiceId" is not null
      and exists (
        select 1
        from public.invoices i
        where i."_id" = payment_records."invoiceId"
          and i."createdBy" = auth.uid()
      )
    )
    or
    (
      "stockInId" is not null
      and exists (
        select 1
        from public.stock_in s
        where s."_id" = payment_records."stockInId"
          and coalesce(s."userId", s."createdBy") = auth.uid()
      )
    )
  );

-- ---------------------------------------------------------------- notifications
-- Thông báo riêng của từng user; thông báo hệ thống (userId null) vẫn hiện cho mọi người.
drop policy if exists "authenticated_all_notifications" on public.notifications;
create policy "authenticated_all_notifications"
  on public.notifications
  for all to authenticated
  using (
    "userId" is null
    or "userId"::text like '%' || auth.uid()::text || '%'
  )
  with check (
    "userId" is null
    or "userId"::text like '%' || auth.uid()::text || '%'
  );

notify pgrst, 'reload schema';
