import Button from "@/components/Button";

export default function CheckoutFailurePage() {
  return (
    <div className="mx-auto max-w-lg px-6 py-16 text-center">
      <div className="rounded-2xl bg-white p-8 shadow">
        <span className="text-5xl" aria-hidden="true">
          😕
        </span>
        <h1 className="mt-4 text-2xl font-bold text-ink">El pago no se pudo procesar</h1>
        <p className="mt-2 text-ink/80">Podés intentar de nuevo desde tu carrito.</p>
        <Button href="/cart" variant="secondary" className="mt-6">
          Volver al carrito
        </Button>
      </div>
    </div>
  );
}
