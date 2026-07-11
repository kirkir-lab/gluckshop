import type { ReactNode } from "react";

type BadgeProps = {
  children: ReactNode;
  className?: string;
};

export default function Badge({ children, className }: BadgeProps) {
  return (
    <span className={`inline-block rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold text-ink ${className ?? ""}`}>
      {children}
    </span>
  );
}
