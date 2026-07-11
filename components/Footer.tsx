import GluckLogo from "@/components/GluckLogo";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-ink/10 bg-white/40 px-6 py-10">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 text-center">
        <GluckLogo variant="full" />
        <p className="text-sm text-ink/60">
          © {new Date().getFullYear()} Gluck Shop. Todos los derechos reservados.
        </p>
      </div>
    </footer>
  );
}
