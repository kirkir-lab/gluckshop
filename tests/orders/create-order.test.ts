import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { supabaseServer } from "@/lib/supabase/server";

describe("create_order RPC (integration)", () => {
  let productId: string;
  let variantId: string;

  beforeAll(async () => {
    const db = supabaseServer();
    const { data: product } = await db
      .from("products")
      .insert({ name: "Test Cushion", status: "active" })
      .select("id")
      .single();
    productId = product!.id;

    const { data: variant } = await db
      .from("variants")
      .insert({ product_id: productId, price: 1000, stock: 1 })
      .select("id")
      .single();
    variantId = variant!.id;
  });

  afterAll(async () => {
    const db = supabaseServer();
    // order_items.variant_id has no ON DELETE CASCADE (see 0001_init.sql),
    // so deleting the product straight away fails on the FK constraint and
    // leaves the throwaway product/variant/order/order_items behind. Delete
    // the orders this test created first (which cascades their order_items),
    // then the product (which cascades its variant).
    const { data: items } = await db.from("order_items").select("order_id").eq("variant_id", variantId);
    const orderIds = [...new Set((items ?? []).map((i) => i.order_id))];
    if (orderIds.length > 0) {
      await db.from("orders").delete().in("id", orderIds);
    }
    await db.from("products").delete().eq("id", productId);
  });

  it("creates an order and decrements stock", async () => {
    const db = supabaseServer();
    const { data: orderId, error } = await db.rpc("create_order", {
      p_customer_name: "Test",
      p_customer_email: "t@t.com",
      p_customer_phone: "111",
      p_shipping_method: "pickup",
      p_shipping_address: null,
      p_postal_code: null,
      p_pickup_note: "hoy",
      p_shipping_zone_id: null,
      p_shipping_cost: 0,
      p_payment_method: "transfer",
      p_status: "pendiente_transferencia",
      p_items: [{ variant_id: variantId, quantity: 1 }],
    });

    expect(error).toBeNull();
    expect(orderId).toBeTruthy();

    const { data: variant } = await db.from("variants").select("stock").eq("id", variantId).single();
    expect(variant?.stock).toBe(0);
  });

  it("rejects an order when stock is insufficient", async () => {
    const db = supabaseServer();
    const { error } = await db.rpc("create_order", {
      p_customer_name: "Test2",
      p_customer_email: "t2@t.com",
      p_customer_phone: "222",
      p_shipping_method: "pickup",
      p_shipping_address: null,
      p_postal_code: null,
      p_pickup_note: "hoy",
      p_shipping_zone_id: null,
      p_shipping_cost: 0,
      p_payment_method: "transfer",
      p_status: "pendiente_transferencia",
      p_items: [{ variant_id: variantId, quantity: 1 }],
    });

    expect(error?.message).toContain("INSUFFICIENT_STOCK");
  });
});
