"use client";

import { CheckIcon } from "@/components/icons";

type RadioOption = {
  value: string;
  label: string;
  description?: string;
};

type RadioCardGroupProps = {
  options: RadioOption[];
  value: string;
  onChange: (value: string) => void;
  name: string;
};

export default function RadioCardGroup({ options, value, onChange, name }: RadioCardGroupProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={name}>
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(option.value)}
            className={`flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
              isSelected ? "border-ink bg-ink/5" : "border-ink/15 hover:border-ink/40"
            }`}
          >
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                isSelected ? "border-ink bg-ink text-white" : "border-ink/30"
              }`}
            >
              {isSelected && <CheckIcon className="h-3 w-3" />}
            </span>
            <span>
              <span className="block font-semibold text-ink">{option.label}</span>
              {option.description && <span className="block text-sm text-ink/60">{option.description}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
