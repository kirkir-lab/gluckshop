import { MercadoPagoConfig, Preference } from "mercadopago";

const client = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN! });

export async function createPreference(params: {
  orderId: string;
  items: { title: string; unitPrice: number; quantity: number }[];
  shippingCost: number;
}) {
  const preference = new Preference(client);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL!;

  const result = await preference.create({
    body: {
      items: [
        ...params.items.map((i) => ({
          id: i.title,
          title: i.title,
          unit_price: i.unitPrice,
          quantity: i.quantity,
          currency_id: "ARS",
        })),
        ...(params.shippingCost > 0
          ? [
              {
                id: "shipping",
                title: "Envío",
                unit_price: params.shippingCost,
                quantity: 1,
                currency_id: "ARS",
              },
            ]
          : []),
      ],
      external_reference: params.orderId,
      back_urls: {
        success: `${siteUrl}/checkout/success`,
        failure: `${siteUrl}/checkout/failure`,
        pending: `${siteUrl}/checkout/pending`,
      },
      auto_return: "approved",
      notification_url: `${siteUrl}/api/mercadopago/webhook`,
    },
  });

  return result.init_point!;
}
