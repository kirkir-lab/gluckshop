create extension if not exists pgcrypto;

create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  category text,
  status text not null default 'draft' check (status in ('draft','active')),
  images text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  size text,
  fabric text,
  design text,
  sku text unique,
  price numeric(10,2) not null check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table shipping_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  postal_codes text[] not null default '{}',
  is_fallback boolean not null default false,
  cost numeric(10,2) not null check (cost >= 0),
  created_at timestamptz not null default now()
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  shipping_method text not null check (shipping_method in ('pickup','courier')),
  shipping_address text,
  postal_code text,
  pickup_note text,
  shipping_zone_id uuid references shipping_zones(id),
  shipping_cost numeric(10,2) not null default 0,
  payment_method text not null check (payment_method in ('mercadopago','transfer')),
  status text not null default 'pendiente' check (status in
    ('pendiente','pendiente_transferencia','pagado','en_preparacion','enviado','entregado','cancelado')),
  mp_payment_id text,
  total numeric(10,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  variant_id uuid not null references variants(id),
  quantity integer not null check (quantity > 0),
  unit_price numeric(10,2) not null,
  created_at timestamptz not null default now()
);

create table admin_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);

create table webhook_events (
  id text primary key,
  processed_at timestamptz not null default now()
);

create or replace function create_order(
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_shipping_method text,
  p_shipping_address text,
  p_postal_code text,
  p_pickup_note text,
  p_shipping_zone_id uuid,
  p_shipping_cost numeric,
  p_payment_method text,
  p_status text,
  p_items jsonb
) returns uuid
language plpgsql
as $$
declare
  v_order_id uuid;
  v_item jsonb;
  v_variant_id uuid;
  v_quantity integer;
  v_price numeric;
  v_updated_rows integer;
  v_total numeric := 0;
begin
  insert into orders (
    customer_name, customer_email, customer_phone, shipping_method,
    shipping_address, postal_code, pickup_note, shipping_zone_id,
    shipping_cost, payment_method, status, total
  ) values (
    p_customer_name, p_customer_email, p_customer_phone, p_shipping_method,
    p_shipping_address, p_postal_code, p_pickup_note, p_shipping_zone_id,
    p_shipping_cost, p_payment_method, p_status, 0
  ) returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_variant_id := (v_item->>'variant_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;

    select price into v_price from variants where id = v_variant_id;
    if v_price is null then
      raise exception 'VARIANT_NOT_FOUND:%', v_variant_id;
    end if;

    update variants
    set stock = stock - v_quantity, updated_at = now()
    where id = v_variant_id and stock >= v_quantity;

    get diagnostics v_updated_rows = row_count;
    if v_updated_rows = 0 then
      raise exception 'INSUFFICIENT_STOCK:%', v_variant_id;
    end if;

    insert into order_items (order_id, variant_id, quantity, unit_price)
    values (v_order_id, v_variant_id, v_quantity, v_price);

    v_total := v_total + (v_price * v_quantity);
  end loop;

  update orders set total = v_total + p_shipping_cost where id = v_order_id;

  return v_order_id;
end;
$$;
