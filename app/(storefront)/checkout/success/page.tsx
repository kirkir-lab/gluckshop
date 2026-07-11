export default function CheckoutSuccessPage() {
  return (
    <div className="mx-auto max-w-lg px-6 py-16 text-center">
      <div className="rounded-2xl bg-white p-8 shadow">
        <span className="text-5xl" aria-hidden="true">
          🎉
        </span>
        <h1 className="mt-4 text-2xl font-bold text-ink">¡Gracias por tu compra!</h1>
        <p className="mt-2 text-ink/80">Tu pago fue aprobado. Te vamos a contactar para coordinar la entrega.</p>
      </div>
    </div>
  );
}
