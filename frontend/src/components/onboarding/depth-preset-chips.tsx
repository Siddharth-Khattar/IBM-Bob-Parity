// ABOUTME: Depth preset chip selector for scan depth configuration (D-01, D-04).
// ABOUTME: Quick/Standard/Deep chips control artifact fetch limits across all source types.

import { cn } from "@/lib/utils";

export type DepthPreset = "quick" | "standard" | "deep";

type PresetConfig = {
  id: DepthPreset;
  label: string;
  hint: string;
};

const PRESETS: PresetConfig[] = [
  { id: "quick", label: "Quick", hint: "~20 PRs, ~30 commits" },
  { id: "standard", label: "Standard", hint: "~50 PRs, ~75 commits" },
  { id: "deep", label: "Deep", hint: "~100 PRs, ~150 commits" },
];

type DepthPresetChipsProps = {
  value: DepthPreset;
  onChange: (value: DepthPreset) => void;
};

const HEADING_ID = "depth-preset-heading";

export function DepthPresetChips({ value, onChange }: DepthPresetChipsProps) {
  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const currentIndex = PRESETS.findIndex((p) => p.id === value);
    let nextIndex = currentIndex;

    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      nextIndex = (currentIndex + 1) % PRESETS.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      nextIndex = (currentIndex - 1 + PRESETS.length) % PRESETS.length;
    } else {
      return;
    }

    const nextPreset = PRESETS[nextIndex];
    if (nextPreset) {
      onChange(nextPreset.id);
    }
  }

  return (
    <div>
      <h2 id={HEADING_ID} className="text-[20px] font-semibold leading-[1.30] text-ink">
        Scan depth
      </h2>
      <p className="text-[15px] leading-[1.50] text-ink-soft">
        Controls how many artifacts are fetched per source type.
      </p>
      <div
        role="radiogroup"
        aria-labelledby={HEADING_ID}
        className="mt-3 flex flex-row flex-wrap gap-2"
        onKeyDown={handleKeyDown}
      >
        {PRESETS.map((preset) => {
          const isSelected = value === preset.id;
          return (
            // biome-ignore lint/a11y/useSemanticElements: ARIA radiogroup pattern required by design spec (D-01)
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChange(preset.id)}
              className={cn(
                "chip rounded-sm px-3 py-1.5 min-h-[36px] font-utility text-[13px] font-semibold tracking-[0.08em] transition-all duration-[160ms] ease-out flex items-center gap-1.5",
                isSelected
                  ? "bg-brand text-white"
                  : "bg-surface-2 text-ink-soft border border-line-soft hover:bg-surface-2 hover:shadow-soft hover:text-ink",
              )}
            >
              {preset.label}
              <span className="text-[11px] font-normal opacity-70">{preset.hint}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
