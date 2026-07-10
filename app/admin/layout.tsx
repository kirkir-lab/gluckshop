import Link from "next/link";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="flex gap-6 bg-ink px-6 py-4 text-white">
        <Link href="/admin/products">Productos</Link>
        <Link href="/admin/orders">Pedidos</Link>
        <Link href="/admin/shipping-zones">Envíos</Link>
        <form action="/api/admin/logout" method="post" className="ml-auto">
          <button type="submit">Salir</button>
        </form>
      </nav>
      <main className="p-6">{children}</main>
    </div>
  );
}
