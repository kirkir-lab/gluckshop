"use client";

import type { Variant } from "@/lib/types";

type VariantPickerProps = {
  variants: Variant[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

function variantLabel(v: Variant) {
  return [v.size, v.fabric, v.design].filter(Boolean).join(" / ") || "Opción única";
}

export default function VariantPicker({ variants, selectedId, onSelect }: VariantPickerProps) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Elegí una opción">
      {variants.map((v) => {
        const isSelected = v.id === selectedId;
        const outOfStock = v.stock === 0;
        return (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={outOfStock}
            onClick={() => onSelect(v.id)}
            className={`rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
              outOfStock
                ? "cursor-not-allowed border-ink/10 text-ink/30 line-through"
                : isSelected
                  ? "border-ink bg-ink text-white"
                  : "border-ink/20 text-ink hover:border-ink/50"
            }`}
          >
            {variantLabel(v)} — ${v.price}
            {outOfStock ? " (sin stock)" : ""}
          </button>
        );
      })}
    </div>
  );
}
