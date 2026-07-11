import type { ReactNode } from "react";

type BadgeProps = {
  children: ReactNode;
  tone?: "default" | "warning";
  className?: string;
};

const TONES: Record<"default" | "warning", string> = {
  default: "bg-mint text-ink",
  warning: "bg-red-100 text-red-700",
};

export default function Badge({ children, tone = "default", className }: BadgeProps) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]} ${className ?? ""}`}>
      {children}
    </span>
  );
}
