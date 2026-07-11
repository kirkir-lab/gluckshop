type SmileyMarkProps = {
  size: number;
  className?: string;
};

function SmileyMark({ size, className }: SmileyMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="1" y="1" width="38" height="38" rx="12" fill="#FFC93C" stroke="#1A1A1A" strokeWidth="2" />
      <circle cx="14" cy="16" r="2.2" fill="#1A1A1A" />
      <circle cx="26" cy="16" r="2.2" fill="#1A1A1A" />
      <path
        d="M11 22c2 4 6 6.5 9 6.5s7-2.5 9-6.5"
        stroke="#1A1A1A"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

type GluckLogoProps = {
  variant?: "full" | "compact" | "icon";
  className?: string;
};

export default function GluckLogo({ variant = "full", className }: GluckLogoProps) {
  if (variant === "icon") {
    return <SmileyMark size={32} className={className} />;
  }

  if (variant === "compact") {
    return (
      <span className={`inline-flex items-center gap-2 ${className ?? ""}`}>
        <SmileyMark size={28} />
        <span className="text-xl font-bold text-ink">Gluck</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex flex-col items-center gap-1 ${className ?? ""}`}>
      <span className="inline-flex items-center text-4xl font-bold text-ink">
        GL
        <SmileyMark size={36} className="mx-0.5 -translate-y-0.5" />
        CK
      </span>
      <span className="text-xs font-semibold tracking-widest text-ink/70">HAPPY SHOPPING</span>
    </span>
  );
}
