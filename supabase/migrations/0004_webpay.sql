-- Reemplazo de Mercado Pago por Webpay Plus: el proyecto de Supabase es
-- temporal/de prueba (ver README), no hay datos de producción que preservar
-- con el valor 'mercadopago' tal cual.
-- El constraint viejo se saca antes del update: no permite 'webpay' hasta
-- que se agregue el nuevo, y el update necesita escribir 'webpay'.
alter table orders
  drop constraint orders_payment_method_check;

update orders set payment_method = 'webpay' where payment_method = 'mercadopago';

alter table orders
  add constraint orders_payment_method_check
  check (payment_method in ('webpay', 'transfer'));

alter table orders rename column mp_payment_id to payment_reference;
