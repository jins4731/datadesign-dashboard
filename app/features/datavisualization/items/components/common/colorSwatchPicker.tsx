import { Check } from "lucide-react";
import { DEFAULT_COLORS } from "~/engine/default/echart-options.defaults";

/** 견본: 색각 이상까지 검증한 범주형 8색 + 중립 회색 */
const SWATCHES = [...DEFAULT_COLORS, "#71717a"];

/**
 * 색 고르기: 검증된 견본을 먼저 보여주고, 끝의 칸으로 원하는 색을 직접 지정.
 * (브라우저 기본 색상 창만 쓰면 팔레트와 맞추기 어려움)
 */
export function ColorSwatchPicker({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (color: string) => void;
  /** 스크린 리더용 이름 (예: "가전 색") */
  label: string;
}) {
  const current = value.toLowerCase();
  const isCustom = !SWATCHES.some((c) => c.toLowerCase() === current);

  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-1">
      {SWATCHES.map((color) => {
        const selected = color.toLowerCase() === current;
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={color}
            title={color}
            onClick={() => onChange(color)}
            className={`flex h-6 w-6 items-center justify-center rounded-full border border-black/10 transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              selected ? "ring-2 ring-foreground/70 ring-offset-1 ring-offset-background" : ""
            }`}
            style={{ backgroundColor: color }}
          >
            {selected && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
          </button>
        );
      })}
      {/* 직접 지정: 견본에 없는 색이 선택되어 있으면 그 색을 보여줌 */}
      <label
        title="직접 지정"
        className={`relative flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-black/10 ${
          isCustom ? "ring-2 ring-foreground/70 ring-offset-1 ring-offset-background" : ""
        }`}
        style={{
          background: isCustom
            ? value
            : "conic-gradient(#ec4647, #f2a600, #00b894, #257de0, #6a4ce2, #ee7fac, #ec4647)",
        }}
      >
        <span className="sr-only">{label} 직접 지정</span>
        <input
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#6a4ce2"}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}
