// ABOUTME: Radix Popover-based dropdown for selecting a single filter value.
// ABOUTME: Shows a list of options with a checkmark on the selected one and a clear action.

import { Check, ChevronDown } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

type FilterDropdownProps = {
  label: string;
  options: readonly string[];
  selected: string | undefined;
  onSelect: (value: string | undefined) => void;
};

export function FilterDropdown({ label, options, selected, onSelect }: FilterDropdownProps) {
  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5",
            "font-utility text-[12px] transition-colors duration-[160ms]",
            selected
              ? "border-brand/30 bg-brand-soft text-brand"
              : "border-line-soft bg-surface-card text-ink-soft hover:border-line hover:text-ink",
          )}
        >
          {selected ? `${label}: ${selected}` : label}
          <ChevronDown className="size-3.5 opacity-60" />
        </button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={4}
          className="z-50 min-w-[160px] rounded-lg border border-line-soft bg-surface-card p-1 shadow-lg"
        >
          {options.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onSelect(option === selected ? undefined : option)}
              className={cn(
                "flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left",
                "text-[13px] transition-colors duration-[120ms]",
                option === selected
                  ? "bg-brand-soft text-brand"
                  : "text-ink-soft hover:bg-surface-2 hover:text-ink",
              )}
            >
              {option === selected && <Check className="size-3.5" />}
              <span className={option !== selected ? "pl-[22px]" : ""}>{option}</span>
            </button>
          ))}

          {selected && (
            <>
              <div className="my-1 border-t border-line-soft" />
              <button
                type="button"
                onClick={() => onSelect(undefined)}
                className="flex w-full items-center rounded-md px-3 py-1.5 text-[13px] text-ink-muted hover:bg-surface-2 hover:text-ink"
              >
                Clear
              </button>
            </>
          )}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
