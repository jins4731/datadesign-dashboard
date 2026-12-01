import { useMemo } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import { Label } from "~/common/components/ui/label";
import { rampFrom, SEQUENTIAL_SCHEMES } from "~/engine/charts/chartStyle";
import { getColorTarget, MAX_COLOR_CATEGORIES } from "~/engine/style/colors";
import { DISPLAY_OPTIONS, type DisplayContext } from "~/engine/items/displayOptions";
import type { ChartDisplay, ItemColors } from "~/engine/types/chart-config.types";
import { ColorSwatchPicker } from "./colorSwatchPicker";
import { DisplayOptionsEditor } from "./displayOptionsEditor";
import type { OptionDialogProps } from "./itemOptionDialog";

const WATERFALL_LABELS = { increase: "증가", decrease: "감소", total: "합계" } as const;

/** 한 줄: 이름 + 색 견본 */
function ColorRow({ name, color, onChange }: { name: string; color: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 py-1.5">
      <span className="flex min-w-0 items-center gap-2 text-sm">
        <span aria-hidden className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
        <span className="truncate">{name}</span>
      </span>
      <ColorSwatchPicker value={color} onChange={onChange} label={`${name} 색`} />
    </div>
  );
}

/**
 * 모양 창(🎨): 차트가 칠하는 대상에 맞춰 색을 고름.
 * 값별 색은 bind 의 값(SlotValue.color)에, 나머지는 style.colors 에 저장.
 */
const StyleDialog = ({ config, setConfig, context }: OptionDialogProps) => {
  const target = useMemo(
    () => getColorTarget({ type: config.type, bind: config.bind, style: config.style }, context.resolved),
    [config.type, config.bind, config.style, context.resolved],
  );

  const setColors = (patch: Partial<ItemColors>) =>
    setConfig((prev) => ({
      ...prev,
      style: { ...prev.style, colors: { ...prev.style?.colors, ...patch } },
    }));

  const resetColors = () =>
    setConfig((prev) => ({
      ...prev,
      style: { ...prev.style, colors: undefined },
      // 값별 색도 기본(팔레트 순서)으로
      bind: Object.fromEntries(
        Object.entries(prev.bind).map(([key, values]) => [key, values.map(({ color: _c, ...rest }) => rest)]),
      ),
    }));

  // 표시 옵션: 차트별 선언 + 현재 데이터 상태(X축이 날짜인지 등)로 보일 옵션을 거름
  const displaySpecs = DISPLAY_OPTIONS[config.type] ?? [];
  const displayContext = useMemo<DisplayContext>(() => {
    const dims = context.resolved?.ok ? context.resolved.config.dataMapping.dimensions : [];
    return {
      dateX: Boolean(dims.find((d) => !d.isSeries)?.grain),
      hasSeries: dims.some((d) => d.isSeries),
      multiValue: (config.bind.values?.length ?? 0) > 1,
    };
  }, [context.resolved, config.bind]);
  const setDisplay = (patch: Partial<ChartDisplay>) =>
    setConfig((prev) => ({ ...prev, display: { ...prev.display, ...patch } }));

  if (target.mode === "none" && displaySpecs.length === 0) {
    return <p className="text-sm text-muted-foreground">이 항목은 바꿀 수 있는 모양이 없습니다.</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      {displaySpecs.length > 0 && (
        <section className="flex flex-col gap-3">
          <Label className="font-semibold">표시</Label>
          <DisplayOptionsEditor specs={displaySpecs} display={config.display} context={displayContext} onChange={setDisplay} />
        </section>
      )}

      {target.mode !== "none" && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <Label className="font-semibold">색상</Label>
            <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={resetColors}>
              <RotateCcw className="h-3 w-3" />
              기본 색으로
            </Button>
          </div>

          <div className="rounded-xl border bg-background px-3 py-1.5">
            {target.mode === "value" &&
              (target.values.length === 0 ? (
                <p className="py-2 text-sm text-muted-foreground">먼저 항목 설정에서 값을 연결하세요.</p>
              ) : (
                <div className="divide-y">
                  {target.values.map((v) => (
                    <ColorRow
                      key={v.index}
                      name={v.label}
                      color={v.color}
                      onChange={(color) =>
                        setConfig((prev) => ({
                          ...prev,
                          bind: {
                            ...prev.bind,
                            [target.slotKey]: (prev.bind[target.slotKey] ?? []).map((sv, i) => (i === v.index ? { ...sv, color } : sv)),
                          },
                        }))
                      }
                    />
                  ))}
                </div>
              ))}

            {target.mode === "category" &&
              (target.categories.length === 0 ? (
                <p className="py-2 text-sm text-muted-foreground">데이터를 연결하면 항목별로 색을 고를 수 있습니다.</p>
              ) : (
                <div className="divide-y">
                  {target.categories.slice(0, MAX_COLOR_CATEGORIES).map((c) => (
                    <ColorRow
                      key={c.name}
                      name={c.name || "(빈 값)"}
                      color={c.color}
                      onChange={(color) =>
                        setColors({ byCategory: { ...config.style?.colors?.byCategory, [c.name]: color } })
                      }
                    />
                  ))}
                  {target.categories.length > MAX_COLOR_CATEGORIES && (
                    <p className="py-2 text-xs text-muted-foreground">
                      항목이 많아 앞의 {MAX_COLOR_CATEGORIES}개만 표시합니다. 나머지는 팔레트 순서대로 칠해집니다.
                    </p>
                  )}
                </div>
              ))}

            {target.mode === "single" && (
              <ColorRow name="색" color={target.color} onChange={(color) => setColors({ single: color })} />
            )}

            {target.mode === "waterfall" && (
              <div className="divide-y">
                {(Object.keys(WATERFALL_LABELS) as (keyof typeof WATERFALL_LABELS)[]).map((kind) => (
                  <ColorRow
                    key={kind}
                    name={WATERFALL_LABELS[kind]}
                    color={target.colors[kind]}
                    onChange={(color) => setColors({ waterfall: { ...config.style?.colors?.waterfall, [kind]: color } })}
                  />
                ))}
              </div>
            )}

            {target.mode === "scheme" && (
              <div className="py-1.5">
                <div role="radiogroup" aria-label="색 계열" className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {[
                    ...Object.entries(SEQUENTIAL_SCHEMES).map(([key, s]) => ({ key, label: s.label, colors: [...s.colors] })),
                    // 사용자가 고른 색 하나로 옅음 → 진함 계열을 만듦
                    { key: "custom", label: "직접 선택", colors: rampFrom(target.schemeColor) },
                  ].map(({ key, label, colors }) => {
                    const selected = key === target.scheme;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setColors({ scheme: key as typeof target.scheme })}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm transition hover:bg-muted ${
                          selected ? "border-primary ring-1 ring-primary" : ""
                        }`}
                      >
                        <span
                          aria-hidden
                          className="h-3 flex-1 rounded-full"
                          style={{ background: `linear-gradient(to right, ${colors.join(", ")})` }}
                        />
                        <span className="w-14 shrink-0 text-xs">{label}</span>
                      </button>
                    );
                  })}
                </div>
                {target.scheme === "custom" && (
                  <div className="mt-2 border-t pt-1">
                    <ColorRow
                      name="기준 색"
                      color={target.schemeColor}
                      onChange={(color) => setColors({ scheme: "custom", schemeColor: color })}
                    />
                    <p className="pb-1 text-xs text-muted-foreground">고른 색이 4번째 단계가 되고, 옅은 단계와 진한 단계를 자동으로 만듭니다.</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            {target.mode === "category"
              ? "항목 이름 기준으로 저장되어, 데이터가 바뀌어도 같은 항목은 같은 색을 유지합니다."
              : target.mode === "scheme"
                ? "값이 클수록 진하게 칠합니다."
                : target.mode === "single" && (config.type === "progress")
                  ? "목표를 달성하면(100% 이상) 초록색으로 표시됩니다."
                  : null}
          </p>
        </section>
      )}
    </div>
  );
};

export default StyleDialog;
