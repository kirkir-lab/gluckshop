"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_LINKS = [
  { href: "/admin/products", label: "Productos" },
  { href: "/admin/orders", label: "Pedidos" },
  { href: "/admin/shipping-zones", label: "Envíos" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="flex gap-6 bg-ink px-6 py-4 text-white">
        {NAV_LINKS.map((link) => {
          const isActive = pathname?.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={isActive ? "font-semibold text-yellow underline underline-offset-4" : "text-white/80 hover:text-white"}
            >
              {link.label}
            </Link>
          );
        })}
        <form action="/api/admin/logout" method="post" className="ml-auto">
          <button type="submit">Salir</button>
        </form>
      </nav>
      <main className="p-6">{children}</main>
    </div>
  );
}
