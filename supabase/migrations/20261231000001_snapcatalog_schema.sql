-- ============================================================================
-- SnapCatalog — Supabase PostgreSQL Schema, RLS Policies & Realtime
-- Run via: supabase db push  (or paste into Supabase SQL Editor)
-- ============================================================================

-- Extensions
create extension if not exists "pgcrypto";

-- Custom enums
do $$
begin
  if not exists (select 1 from pg_type where typname = 'payment_status_enum') then
    create type public.payment_status_enum as enum ('PAID', 'PENDING', 'PARTIAL');
  end if;
  if not exists (select 1 from pg_type where typname = 'payment_mode_enum') then
    create type public.payment_mode_enum as enum ('UPI', 'CASH', 'BANK_TRANSFER', 'CREDIT');
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 1. shops
-- ----------------------------------------------------------------------------
create table if not exists public.shops (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null unique references auth.users(id) on delete cascade,
  shop_name           text not null check (char_length(trim(shop_name)) >= 2),
  owner_name          text not null check (char_length(trim(owner_name)) >= 2),
  shop_category       text not null default 'Kirana / General Store',
  phone               text not null check (phone ~ '^\+91[6-9][0-9]{9}$'),
  address             text not null,
  city                text not null,
  pincode             text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  gst_number          text check (gst_number is null or gst_number ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$'),
  -- Direct-to-Owner UPI & Bank details (owner-only RLS; keep account_number encrypted at app/edge layer or Vault)
  upi_id              text check (upi_id is null or upi_id ~ '^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$'),
  bank_account_name   text,
  bank_account_number text, -- Store ciphertext from Edge Function / Supabase Vault in high-compliance deployments
  bank_account_last4  text check (bank_account_last4 is null or bank_account_last4 ~ '^[0-9]{4}$'),
  bank_ifsc           text check (bank_ifsc is null or bank_ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  bank_name           text,
  razorpay_enabled    boolean not null default false,
  next_invoice_number integer not null default 1001 check (next_invoice_number >= 1),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. inventory_items
-- ----------------------------------------------------------------------------
create table if not exists public.inventory_items (
  id                  uuid primary key default gen_random_uuid(),
  shop_id             uuid not null references public.shops(id) on delete cascade,
  name                text not null check (char_length(trim(name)) >= 1),
  hindi_alias         text,
  sku                 text,
  category            text not null default 'Staples',
  unit                text not null default 'pkt' check (unit in ('pcs', 'kg', 'g', 'pkt', 'packet', 'litre', 'btl', 'bag', 'box', 'jar')),
  price               numeric(12,2) not null check (price >= 0),
  cost_price          numeric(12,2) check (cost_price is null or cost_price >= 0),
  stock_qty           numeric(12,2) not null default 0 check (stock_qty >= 0),
  low_stock_threshold numeric(12,2) not null default 10 check (low_stock_threshold >= 0),
  is_active           boolean not null default true,
  updated_at          timestamptz not null default now()
);

create index if not exists idx_inventory_shop_active on public.inventory_items(shop_id, is_active);
create index if not exists idx_inventory_shop_name on public.inventory_items(shop_id, lower(name));

-- ----------------------------------------------------------------------------
-- 3. customers
-- ----------------------------------------------------------------------------
create table if not exists public.customers (
  id            uuid primary key default gen_random_uuid(),
  shop_id       uuid not null references public.shops(id) on delete cascade,
  name          text not null check (char_length(trim(name)) >= 1),
  phone         text check (phone is null or phone ~ '^\+?[0-9]{10,13}$'),
  total_udhaar  numeric(12,2) not null default 0 check (total_udhaar >= 0),
  created_at    timestamptz not null default now()
);

create index if not exists idx_customers_shop on public.customers(shop_id);

-- ----------------------------------------------------------------------------
-- 4. invoices
-- ----------------------------------------------------------------------------
create table if not exists public.invoices (
  id              uuid primary key default gen_random_uuid(),
  shop_id         uuid not null references public.shops(id) on delete cascade,
  invoice_number  integer not null,
  customer_id     uuid references public.customers(id) on delete set null,
  customer_name   text not null default 'Cash Customer',
  customer_phone  text,
  subtotal        numeric(12,2) not null check (subtotal >= 0),
  tax_amount      numeric(12,2) not null default 0 check (tax_amount >= 0),
  discount        numeric(12,2) not null default 0 check (discount >= 0),
  total_amount    numeric(12,2) not null check (total_amount >= 0),
  payment_status  public.payment_status_enum not null default 'PENDING',
  payment_mode    public.payment_mode_enum not null default 'UPI',
  utr_reference   text,
  razorpay_link_id text,
  razorpay_link_url text,
  pdf_url         text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (shop_id, invoice_number)
);

create index if not exists idx_invoices_shop_created on public.invoices(shop_id, created_at desc);
create index if not exists idx_invoices_shop_status on public.invoices(shop_id, payment_status);

-- ----------------------------------------------------------------------------
-- 5. invoice_items
-- ----------------------------------------------------------------------------
create table if not exists public.invoice_items (
  id           uuid primary key default gen_random_uuid(),
  invoice_id   uuid not null references public.invoices(id) on delete cascade,
  item_id      uuid references public.inventory_items(id) on delete set null,
  item_name    text not null,
  qty          numeric(12,2) not null check (qty > 0),
  unit_price   numeric(12,2) not null check (unit_price >= 0),
  total_price  numeric(12,2) not null check (total_price >= 0)
);

create index if not exists idx_invoice_items_invoice on public.invoice_items(invoice_id);

-- ----------------------------------------------------------------------------
-- Helper Triggers: updated_at + atomic per-shop invoice_number
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_shops_updated_at on public.shops;
create trigger trg_shops_updated_at before update on public.shops
  for each row execute function public.set_updated_at();

drop trigger if exists trg_inventory_updated_at on public.inventory_items;
create trigger trg_inventory_updated_at before update on public.inventory_items
  for each row execute function public.set_updated_at();

drop trigger if exists trg_invoices_updated_at on public.invoices;
create trigger trg_invoices_updated_at before update on public.invoices
  for each row execute function public.set_updated_at();

-- Atomic invoice number assignment per shop
create or replace function public.assign_invoice_number()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  allocated_num integer;
begin
  if new.invoice_number is null or new.invoice_number <= 0 then
    update public.shops
      set next_invoice_number = next_invoice_number + 1
      where id = new.shop_id
      returning next_invoice_number - 1 into allocated_num;
    new.invoice_number := allocated_num;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_invoices_assign_num on public.invoices;
create trigger trg_invoices_assign_num before insert on public.invoices
  for each row execute function public.assign_invoice_number();

-- Atomic helper RPC: create invoice, line items, deduct stock, update udhaar in one transaction
create or replace function public.create_invoice_atomic(
  p_shop_id uuid,
  p_customer_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_tax_amount numeric,
  p_discount numeric,
  p_payment_status public.payment_status_enum,
  p_payment_mode public.payment_mode_enum,
  p_utr_reference text,
  p_items jsonb
)
returns public.invoices
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner_id uuid;
  v_subtotal numeric(12,2) := 0;
  v_total numeric(12,2);
  v_invoice public.invoices;
  v_item jsonb;
  v_qty numeric(12,2);
  v_price numeric(12,2);
  v_item_id uuid;
begin
  -- Verify caller owns this shop
  select owner_id into v_owner_id from public.shops where id = p_shop_id;
  if v_owner_id is null or v_owner_id <> auth.uid() then
    raise exception 'Unauthorized shop access';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Invoice must contain at least one item';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := greatest(0, coalesce((v_item->>'qty')::numeric, 0));
    v_price := greatest(0, coalesce((v_item->>'unit_price')::numeric, 0));
    v_subtotal := v_subtotal + round(v_qty * v_price, 2);
  end loop;

  v_total := greatest(0, v_subtotal + greatest(0, coalesce(p_tax_amount, 0)) - greatest(0, coalesce(p_discount, 0)));

  insert into public.invoices (
    shop_id, invoice_number, customer_id, customer_name, customer_phone,
    subtotal, tax_amount, discount, total_amount,
    payment_status, payment_mode, utr_reference
  )
  values (
    p_shop_id, 0, p_customer_id, coalesce(nullif(trim(p_customer_name), ''), 'Cash Customer'), p_customer_phone,
    v_subtotal, greatest(0, coalesce(p_tax_amount, 0)), greatest(0, coalesce(p_discount, 0)), v_total,
    p_payment_status, p_payment_mode, nullif(trim(coalesce(p_utr_reference, '')), '')
  )
  returning * into v_invoice;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := greatest(0.01, coalesce((v_item->>'qty')::numeric, 1));
    v_price := greatest(0, coalesce((v_item->>'unit_price')::numeric, 0));
    v_item_id := nullif(coalesce(v_item->>'item_id', ''), '')::uuid;

    insert into public.invoice_items (invoice_id, item_id, item_name, qty, unit_price, total_price)
    values (v_invoice.id, v_item_id, coalesce(v_item->>'item_name', 'Item'), v_qty, v_price, round(v_qty * v_price, 2));

    if v_item_id is not null then
      update public.inventory_items
        set stock_qty = greatest(0, stock_qty - v_qty)
        where id = v_item_id and shop_id = p_shop_id;
    end if;
  end loop;

  if p_payment_status = 'PENDING' and p_customer_id is not null then
    update public.customers
      set total_udhaar = total_udhaar + v_total
      where id = p_customer_id and shop_id = p_shop_id;
  end if;

  return v_invoice;
end;
$$;

-- ----------------------------------------------------------------------------
-- Row Level Security (Strict Owner Isolation on EVERY table)
-- ----------------------------------------------------------------------------
alter table public.shops enable row level security;
alter table public.inventory_items enable row level security;
alter table public.customers enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;

-- Helper function to check shop ownership
create or replace function public.is_shop_owner(target_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.shops
    where id = target_shop_id and owner_id = auth.uid()
  );
$$;

-- shops policies
drop policy if exists "shops_select_own" on public.shops;
create policy "shops_select_own" on public.shops
  for select using (auth.uid() = owner_id);

drop policy if exists "shops_insert_own" on public.shops;
create policy "shops_insert_own" on public.shops
  for insert with check (auth.uid() = owner_id);

drop policy if exists "shops_update_own" on public.shops;
create policy "shops_update_own" on public.shops
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "shops_delete_own" on public.shops;
create policy "shops_delete_own" on public.shops
  for delete using (auth.uid() = owner_id);

-- inventory_items policies
drop policy if exists "inventory_select_own" on public.inventory_items;
create policy "inventory_select_own" on public.inventory_items
  for select using (public.is_shop_owner(shop_id));

drop policy if exists "inventory_insert_own" on public.inventory_items;
create policy "inventory_insert_own" on public.inventory_items
  for insert with check (public.is_shop_owner(shop_id));

drop policy if exists "inventory_update_own" on public.inventory_items;
create policy "inventory_update_own" on public.inventory_items
  for update using (public.is_shop_owner(shop_id)) with check (public.is_shop_owner(shop_id));

drop policy if exists "inventory_delete_own" on public.inventory_items;
create policy "inventory_delete_own" on public.inventory_items
  for delete using (public.is_shop_owner(shop_id));

-- customers policies
drop policy if exists "customers_select_own" on public.customers;
create policy "customers_select_own" on public.customers
  for select using (public.is_shop_owner(shop_id));

drop policy if exists "customers_insert_own" on public.customers;
create policy "customers_insert_own" on public.customers
  for insert with check (public.is_shop_owner(shop_id));

drop policy if exists "customers_update_own" on public.customers;
create policy "customers_update_own" on public.customers
  for update using (public.is_shop_owner(shop_id)) with check (public.is_shop_owner(shop_id));

drop policy if exists "customers_delete_own" on public.customers;
create policy "customers_delete_own" on public.customers
  for delete using (public.is_shop_owner(shop_id));

-- invoices policies
drop policy if exists "invoices_select_own" on public.invoices;
create policy "invoices_select_own" on public.invoices
  for select using (public.is_shop_owner(shop_id));

drop policy if exists "invoices_insert_own" on public.invoices;
create policy "invoices_insert_own" on public.invoices
  for insert with check (public.is_shop_owner(shop_id));

drop policy if exists "invoices_update_own" on public.invoices;
create policy "invoices_update_own" on public.invoices
  for update using (public.is_shop_owner(shop_id)) with check (public.is_shop_owner(shop_id));

drop policy if exists "invoices_delete_own" on public.invoices;
create policy "invoices_delete_own" on public.invoices
  for delete using (public.is_shop_owner(shop_id));

-- invoice_items policies (via parent invoice's shop ownership)
drop policy if exists "invoice_items_select_own" on public.invoice_items;
create policy "invoice_items_select_own" on public.invoice_items
  for select using (
    exists (
      select 1 from public.invoices inv
      where inv.id = invoice_items.invoice_id and public.is_shop_owner(inv.shop_id)
    )
  );

drop policy if exists "invoice_items_insert_own" on public.invoice_items;
create policy "invoice_items_insert_own" on public.invoice_items
  for insert with check (
    exists (
      select 1 from public.invoices inv
      where inv.id = invoice_items.invoice_id and public.is_shop_owner(inv.shop_id)
    )
  );

drop policy if exists "invoice_items_update_own" on public.invoice_items;
create policy "invoice_items_update_own" on public.invoice_items
  for update using (
    exists (
      select 1 from public.invoices inv
      where inv.id = invoice_items.invoice_id and public.is_shop_owner(inv.shop_id)
    )
  );

drop policy if exists "invoice_items_delete_own" on public.invoice_items;
create policy "invoice_items_delete_own" on public.invoice_items
  for delete using (
    exists (
      select 1 from public.invoices inv
      where inv.id = invoice_items.invoice_id and public.is_shop_owner(inv.shop_id)
    )
  );

-- ----------------------------------------------------------------------------
-- Realtime Publications (Live stock, udhaar & invoice sync)
-- ----------------------------------------------------------------------------
alter publication supabase_realtime add table public.inventory_items;
alter publication supabase_realtime add table public.invoices;
alter publication supabase_realtime add table public.customers;
