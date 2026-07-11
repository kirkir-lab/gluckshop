import Link from "next/link";

export default function CheckoutFailurePage() {
  return (
    <main className="min-h-screen bg-mint px-6 py-10 text-center">
      <div className="mx-auto max-w-lg rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-bold text-ink">El pago no se pudo procesar</h1>
        <p className="mt-2 text-ink/80">Podés intentar de nuevo desde tu carrito.</p>
        <Link href="/cart" className="mt-4 inline-block text-blue-600 underline">
          Volver al carrito
        </Link>
      </div>
    </main>
  );
}
