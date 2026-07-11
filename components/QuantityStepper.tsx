"use client";

import { MinusIcon, PlusIcon } from "@/components/icons";

type QuantityStepperProps = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
};

export default function QuantityStepper({ value, onChange, min = 1 }: QuantityStepperProps) {
  return (
    <div className="inline-flex items-center rounded-lg border border-ink/20">
      <button
        type="button"
        aria-label="Restar uno"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="flex h-9 w-9 items-center justify-center text-ink transition-colors duration-150 hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
      >
        <MinusIcon className="h-4 w-4" />
      </button>
      <span className="w-8 text-center font-semibold text-ink" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        aria-label="Sumar uno"
        onClick={() => onChange(value + 1)}
        className="flex h-9 w-9 items-center justify-center text-ink transition-colors duration-150 hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
      >
        <PlusIcon className="h-4 w-4" />
      </button>
    </div>
  );
}
