import "server-only";
import { WebpayPlus, Options, Environment, IntegrationCommerceCodes, IntegrationApiKeys } from "transbank-sdk";

const RETURN_PATH = "/api/webpay/return";

export function buildBuyOrder(orderId: string): string {
  return orderId.replace(/-/g, "").slice(0, 26);
}

export function isApprovedResponse(response: { response_code: number; status: string }): boolean {
  return response.response_code === 0 && response.status === "AUTHORIZED";
}

function buildTransaction() {
  const isProduction = process.env.WEBPAY_ENVIRONMENT === "production";
  const commerceCode = process.env.WEBPAY_COMMERCE_CODE || IntegrationCommerceCodes.WEBPAY_PLUS;
  const apiKey = process.env.WEBPAY_API_KEY || IntegrationApiKeys.WEBPAY;
  const environment = isProduction ? Environment.Production : Environment.Integration;

  return new WebpayPlus.Transaction(new Options(commerceCode, apiKey, environment));
}

export async function createTransaction(params: {
  orderId: string;
  amount: number;
}): Promise<{ token: string; url: string }> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL!;
  const buyOrder = buildBuyOrder(params.orderId);
  const sessionId = params.orderId;
  const amount = Math.round(params.amount);
  const returnUrl = `${siteUrl}${RETURN_PATH}`;

  const response = await buildTransaction().create(buyOrder, sessionId, amount, returnUrl);
  return { token: response.token, url: response.url };
}

export async function commitTransaction(token: string): Promise<{ approved: boolean; raw: unknown }> {
  const response = await buildTransaction().commit(token);
  return { approved: isApprovedResponse(response), raw: response };
}
