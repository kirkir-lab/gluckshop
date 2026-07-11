import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";

type BaseProps = {
  variant?: "primary" | "secondary";
  children: ReactNode;
  className?: string;
};

type ButtonAsButton = BaseProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
    href?: undefined;
  };

type ButtonAsLink = BaseProps & {
  href: string;
  target?: string;
  rel?: string;
};

type ButtonProps = ButtonAsButton | ButtonAsLink;

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-mint disabled:cursor-not-allowed disabled:opacity-50";

const VARIANTS: Record<"primary" | "secondary", string> = {
  primary: "bg-yellow text-ink hover:bg-yellow/90",
  secondary: "border-2 border-ink bg-transparent text-ink hover:bg-ink/5",
};

export default function Button(props: ButtonProps) {
  const { variant = "primary", children, className } = props;
  const classes = `${BASE} ${VARIANTS[variant]} ${className ?? ""}`;

  if ("href" in props && props.href !== undefined) {
    const { href, target, rel } = props;
    return (
      <Link href={href} target={target} rel={rel} className={classes}>
        {children}
      </Link>
    );
  }

  const { variant: _variant, children: _children, className: _className, href: _href, disabled, ...rest } =
    props as ButtonAsButton;
  return (
    <button disabled={disabled} className={classes} {...rest}>
      {children}
    </button>
  );
}
