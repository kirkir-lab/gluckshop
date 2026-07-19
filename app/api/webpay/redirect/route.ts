import { NextRequest, NextResponse } from "next/server";
import { Environment } from "transbank-sdk";

const ALLOWED_ORIGINS: Set<string> = new Set([Environment.Integration, Environment.Production]);

export function isAllowedWebpayOrigin(url: string): boolean {
  try {
    return ALLOWED_ORIGINS.has(new URL(url).origin);
  } catch {
    return false;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  const url = request.nextUrl.searchParams.get("url");

  if (!token || !url || !isAllowedWebpayOrigin(url)) {
    return NextResponse.redirect(new URL("/checkout/failure", request.url));
  }

  const html = `<!doctype html>
<html>
  <body onload="document.forms[0].submit()">
    <form method="POST" action="${escapeHtml(url)}">
      <input type="hidden" name="token_ws" value="${escapeHtml(token)}" />
    </form>
  </body>
</html>`;

  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
