"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

function PendingContent() {
  const params = useSearchParams();
  const orderId = params.get("orderId");
  const whatsapp = params.get("whatsapp");

  return (
    <main className="min-h-screen bg-mint px-6 py-10">
      <div className="mx-auto max-w-lg rounded-2xl bg-white p-6 text-center shadow">
        <h1 className="text-2xl font-bold text-ink">¡Pedido recibido!</h1>
        <p className="mt-2 text-ink/80">
          Tu pedido <strong>{orderId}</strong> está pendiente de pago por transferencia.
        </p>
        {whatsapp && (
          <a
            href={whatsapp}
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-block rounded-lg bg-yellow px-6 py-3 font-semibold text-ink"
          >
            Coordinar por WhatsApp
          </a>
        )}
      </div>
    </main>
  );
}

export default function CheckoutPendingPage() {
  return (
    <Suspense fallback={null}>
      <PendingContent />
    </Suspense>
  );
}
