import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary";
  children: ReactNode;
};

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-mint disabled:cursor-not-allowed disabled:opacity-50";

const VARIANTS: Record<"primary" | "secondary", string> = {
  primary: "bg-yellow text-ink hover:bg-yellow/90",
  secondary: "border-2 border-ink bg-transparent text-ink hover:bg-ink/5",
};

export default function Button({ variant = "primary", disabled, children, className, ...rest }: ButtonProps) {
  return (
    <button disabled={disabled} className={`${BASE} ${VARIANTS[variant]} ${className ?? ""}`} {...rest}>
      {children}
    </button>
  );
}
