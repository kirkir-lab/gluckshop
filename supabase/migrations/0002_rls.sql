-- Enable Row Level Security on all tables and add the minimum policies
-- required for the browser (anon key) storefront/checkout to work.
-- Admin and server-side access always uses the service-role client,
-- which bypasses RLS regardless of the policies defined here.

alter table products enable row level security;
alter table variants enable row level security;
alter table shipping_zones enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table admin_users enable row level security;
alter table webhook_events enable row level security;

-- products: public catalog only ever needs active products.
create policy "anon_select_active_products" on products
  for select
  to anon
  using (status = 'active');

-- variants: product detail page needs to read variant price/stock/etc.
create policy "anon_select_variants" on variants
  for select
  to anon
  using (true);

-- shipping_zones: checkout page needs all zones to compute shipping cost.
create policy "anon_select_shipping_zones" on shipping_zones
  for select
  to anon
  using (true);

-- orders, order_items, admin_users, webhook_events: no policies for anon.
-- RLS is enabled with no anon policies, so all access from the browser
-- is default-denied. All access to these tables goes through the
-- server-side service-role client, which bypasses RLS entirely.
