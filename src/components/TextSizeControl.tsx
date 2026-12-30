interface TextSizePreset {
  id: string;
  label: string;
  size: number;
}

const PRESETS: TextSizePreset[] = [
  { id: "sm", label: "Small", size: 16 },
  { id: "md", label: "Medium", size: 19 },
  { id: "lg", label: "Large", size: 23 },
  { id: "xl", label: "XL", size: 27 },
];

const DEFAULT_SAMPLE = "ሰላማዊ ብእሲሁ ቅዱሳት እደዊሁ";

interface TextSizeControlProps {
  label: string;
  fontSize: number;
  fontLabel?: string;
  sampleLine?: string;
  showPreview?: boolean;
  onChange: (size: number) => void;
}

export function TextSizeControl({
  label,
  fontSize,
  fontLabel,
  sampleLine,
  showPreview = true,
  onChange,
}: TextSizeControlProps) {
  // Highlight the closest preset (handles pinch-to-zoom intermediate sizes cleanly)
  let activePreset = PRESETS[1];
  let bestDist = Infinity;
  for (const p of PRESETS) {
    const d = Math.abs(p.size - fontSize);
    if (d < bestDist) {
      bestDist = d;
      activePreset = p;
    }
  }

  const previewText = sampleLine?.trim() || DEFAULT_SAMPLE;

  return (
    <div class="text-size-picker" aria-label={label}>
      <div class="text-size-picker-head">
        <span class="text-size-picker-label">{label}</span>
        <span class="text-size-picker-value">{activePreset.label}</span>
      </div>

      <div class="text-size-segmented" role="radiogroup" aria-label={label}>
        {PRESETS.map((preset) => {
          const isActive = preset.id === activePreset.id;
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              class={`text-size-seg-btn ${isActive ? "active" : ""}`}
              onClick={() => onChange(preset.size)}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {showPreview && (
        <div class="text-size-preview-box" aria-live="polite">
          {fontLabel && (
            <div class="text-size-preview-meta">
              <span>Live preview</span>
              <span>
                {fontLabel} · {activePreset.label}
              </span>
            </div>
          )}
          <div class="text-size-preview" style={{ fontSize: `${fontSize}px` }}>
            {previewText}
          </div>
        </div>
      )}
    </div>
  );
}
