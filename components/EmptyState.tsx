import Link from "next/link";

type EmptyStateProps = {
  emoji: string;
  title: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
};

export default function EmptyState({ emoji, title, description, ctaLabel, ctaHref }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl bg-white/60 px-6 py-16 text-center">
      <span className="text-5xl" aria-hidden="true">
        {emoji}
      </span>
      <p className="text-lg font-semibold text-ink">{title}</p>
      {description && <p className="text-ink/70">{description}</p>}
      {ctaLabel && ctaHref && (
        <Link
          href={ctaHref}
          className="mt-4 rounded-lg bg-yellow px-6 py-3 font-semibold text-ink transition-colors duration-150 hover:bg-yellow/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          {ctaLabel}
        </Link>
      )}
    </div>
  );
}
