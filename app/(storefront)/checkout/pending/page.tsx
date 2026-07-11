"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Button from "@/components/Button";

function PendingContent() {
  const params = useSearchParams();
  const orderId = params.get("orderId");
  const whatsapp = params.get("whatsapp");

  return (
    <div className="mx-auto max-w-lg px-6 py-16 text-center">
      <div className="rounded-2xl bg-white p-8 shadow">
        <span className="text-5xl" aria-hidden="true">
          📦
        </span>
        <h1 className="mt-4 text-2xl font-bold text-ink">¡Pedido recibido!</h1>
        <p className="mt-2 text-ink/80">
          Tu pedido <strong>{orderId}</strong> está pendiente de pago por transferencia.
        </p>
        {whatsapp && (
          <a href={whatsapp} target="_blank" rel="noreferrer" className="mt-6 inline-block">
            <Button>Coordinar por WhatsApp</Button>
          </a>
        )}
      </div>
    </div>
  );
}

export default function CheckoutPendingPage() {
  return (
    <Suspense fallback={null}>
      <PendingContent />
    </Suspense>
  );
}
