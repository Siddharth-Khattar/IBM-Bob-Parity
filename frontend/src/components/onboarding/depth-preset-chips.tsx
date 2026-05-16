// ABOUTME: Depth preset slider for scan depth configuration (D-01, D-04).
// ABOUTME: Modern Radix slider with preset detents for Quick/Standard/Deep selection.

import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

export type DepthPreset = "quick" | "standard" | "deep";

type PresetConfig = {
  id: DepthPreset;
  label: string;
  hint: string;
  value: number; // 0, 1, 2 for slider positions
};

const PRESETS: PresetConfig[] = [
  { id: "quick", label: "Quick", hint: "~20 PRs, ~30 commits", value: 0 },
  { id: "standard", label: "Standard", hint: "~50 PRs, ~75 commits", value: 1 },
  { id: "deep", label: "Deep", hint: "~100 PRs, ~150 commits", value: 2 },
];

type DepthPresetChipsProps = {
  value: DepthPreset;
  onChange: (value: DepthPreset) => void;
};

const HEADING_ID = "depth-preset-heading";

export function DepthPresetChips({ value, onChange }: DepthPresetChipsProps) {
  const currentPreset = PRESETS.find((p) => p.id === value) || PRESETS[1];
  if (!currentPreset) {
    throw new Error(`Invalid depth preset: ${value}`);
  }
  const currentValue = currentPreset.value;

  function handleSliderChange(newValue: number[]) {
    const sliderValue = newValue[0];
    const preset = PRESETS.find((p) => p.value === sliderValue);
    if (preset) {
      onChange(preset.id);
    }
  }

  return (
    <div>
      <h2 id={HEADING_ID} className="text-[20px] font-semibold leading-[1.30] text-ink">
        Scan depth
      </h2>
      <p className="text-[15px] leading-normal text-ink-soft">
        Controls how many artifacts are fetched per source type.
      </p>

      {/* Modern Slider with Preset Labels */}
      <div className="mt-6 space-y-4">
        <div>
          <Slider
            value={[currentValue]}
            onValueChange={handleSliderChange}
            min={0}
            max={PRESETS.length - 1}
            step={1}
            aria-labelledby={HEADING_ID}
            aria-valuetext={`${currentPreset.label}: ${currentPreset.hint}`}
            className="mb-3"
          />
          <span
            className="flex w-full items-center justify-between gap-1 text-xs font-medium text-muted-foreground"
            aria-hidden="true"
          >
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange(preset.id)}
                className={cn(
                  "flex flex-col items-center gap-0.5 transition-all duration-160 cursor-pointer",
                  preset.id === value ? "text-ink" : "text-ink-muted hover:text-ink-soft",
                )}
              >
                <span className="font-utility text-[13px] font-semibold tracking-[0.08em]">
                  {preset.label}
                </span>
                <span
                  className={cn(
                    "text-[11px] font-normal transition-opacity duration-160",
                    preset.id === value ? "opacity-70" : "opacity-50",
                  )}
                >
                  {preset.hint}
                </span>
              </button>
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}

// Made with Bob
