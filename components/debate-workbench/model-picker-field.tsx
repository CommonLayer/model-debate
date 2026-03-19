"use client";

import { ChevronDown } from "lucide-react";

import type { ModelFieldKey } from "@/components/debate-workbench/types";
import { Input } from "@/components/ui/input";
import type { ModelCatalogEntry } from "@/lib/types";

type ModelPickerFieldProps = {
  label: string;
  value: string;
  hint: string;
  ariaLabel: string;
  menuKey: ModelFieldKey;
  isOpen: boolean;
  options: ModelCatalogEntry[];
  onChange: (value: string) => void;
  onOpen: () => void;
  onToggle: () => void;
  onSelect: (value: string) => void;
};

export function ModelPickerField({
  label,
  value,
  hint,
  ariaLabel,
  menuKey,
  isOpen,
  options,
  onChange,
  onOpen,
  onToggle,
  onSelect
}: ModelPickerFieldProps) {
  return (
    <label className="space-y-1 text-xs text-muted-foreground">
      {label}
      <div className="relative">
        <Input
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={onOpen}
          className="pr-11"
        />
        <button
          type="button"
          aria-label={ariaLabel}
          data-model-menu={menuKey}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground"
          onClick={onToggle}
        >
          <ChevronDown className="h-4 w-4" />
        </button>

        {isOpen ? (
          <div className="absolute left-0 right-0 top-[calc(100%+0.4rem)] z-20 max-h-72 overflow-auto rounded-2xl border border-border bg-popover p-2 shadow-2xl">
            {options.map((entry) => (
              <button
                key={`${menuKey}-${entry.id}`}
                type="button"
                className="block w-full rounded-xl px-4 py-3 text-left transition-colors hover:bg-accent"
                onClick={() => onSelect(entry.id)}
              >
                <div className="text-sm font-medium text-foreground">{entry.id}</div>
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <span className="block text-[11px] text-muted-foreground">{hint}</span>
    </label>
  );
}
