import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import { Input } from "~/common/components/ui/input";
import { rampFrom, SEQUENTIAL_SCHEMES } from "~/engine/charts/chartStyle";
import { CHART_OPTION_SUPPORT } from "~/engine/default/echart-options.defaults";
import { DISPLAY_OPTIONS, type DisplayContext } from "~/engine/items/displayOptions";
import { ITEM_SPECS } from "~/engine/items/specs";
import { getColorTarget, MAX_COLOR_CATEGORIES } from "~/engine/style/colors";
import type { ItemColors } from "~/engine/types/chart-config.types";
import { DisplayOptionsEditor } from "../common/displayOptionsEditor";
import SlotEditor from "../common/slotEditor";
import { ColorChipRow } from "./colorChip";
import type { SectionProps, SettingsSectionDef } from "./settingsRegistry";

/** 한 줄 설정: 이름(왼쪽) + 조작(오른쪽), 아래에 도움말 */
function FieldRow({ label, htmlFor, help, children }: { label: string; htmlFor?: string; help?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-1.5">
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="text-sm">{label}</label>
        {help && <p className="text-xs text-muted-foreground">{help}</p>}
      </div>
      {children}
    </div>
  );
}

// ─── 데이터 탭 ───────────────────────────────────────────

/** 제목: 패널 머리글에 표시 (머리글을 더블클릭해서 바꿀 수도 있음) */
function BasicSection({ draft, update }: SectionProps) {
  return (
    <Input
      aria-label="항목 제목"
      value={draft.options?.title?.text ?? ""}
      placeholder="항목 제목"
      onChange={(e) =>
        draft.options && update({ options: { ...draft.options, title: { ...draft.options.title, text: e.target.value } } })
      }
    />
  );
}

/** 데이터 연결: ITEM_SPECS 슬롯 (X축·값·구분 …) */
function FieldsSection({ draft, update, context }: SectionProps) {
  const hasSeries = (draft.bind.series?.length ?? 0) > 0;
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">{context.table ? `시트: ${context.table.label}` : "연결된 시트가 없습니다."}</p>
      <SlotEditor slots={ITEM_SPECS[draft.type].slots} bind={draft.bind} onChange={(bind) => update({ bind })} context={context} />
      {hasSeries && (draft.bind.values?.length ?? 0) > 1 && (
        <p className="text-xs text-muted-foreground">구분을 연결하면 값은 첫 번째 항목만 사용합니다.</p>
      )}
    </div>
  );
}

/** 엑셀 컬럼이 아닌 직접 입력 값 (예: 목표값) */
function ParamsSection({ draft, update }: SectionProps) {
  return (
    <div className="space-y-3">
      {ITEM_SPECS[draft.type].params?.map((param) => (
        <div key={param.key} className="space-y-1.5">
          <label htmlFor={`param-${param.key}`} className="text-sm">{param.label}</label>
          <Input
            id={`param-${param.key}`}
            type="number"
            inputMode="decimal"
            placeholder="숫자 입력"
            value={draft.params?.[param.key] ?? ""}
            onChange={(e) => {
              const raw = e.target.value;
              const value = raw === "" ? null : Number(raw);
              update({ params: { ...draft.params, [param.key]: value !== null && Number.isFinite(value) ? value : null } });
            }}
          />
          {param.description && <p className="text-xs text-muted-foreground">{param.description}</p>}
        </div>
      ))}
    </div>
  );
}

// ─── 서식 탭 ─────────────────────────────────────────────

/** 표시: DISPLAY_OPTIONS 선언대로 (X축이 날짜면 정렬·상위 N개 숨김 등) */
function DisplaySection({ draft, update, context }: SectionProps) {
  const displayContext = useMemo<DisplayContext>(() => {
    const dims = context.resolved?.ok ? context.resolved.config.dataMapping.dimensions : [];
    return {
      dateX: Boolean(dims.find((d) => !d.isSeries)?.grain),
      hasSeries: dims.some((d) => d.isSeries),
      multiValue: (draft.bind.values?.length ?? 0) > 1,
    };
  }, [context.resolved, draft.bind]);
  return (
    <DisplayOptionsEditor
      specs={DISPLAY_OPTIONS[draft.type] ?? []}
      display={draft.display}
      context={displayContext}
      onChange={(patch) => update({ display: { ...draft.display, ...patch } })}
    />
  );
}

/** 축: Y축 이름 (차트 위쪽에 가로로 표시. 가로 막대에서는 표시하지 않음) */
function AxisSection({ draft, update }: SectionProps) {
  const yAxis = draft.options?.yAxis;
  if (!draft.options || !yAxis) return null;
  return (
    <FieldRow label="Y축 이름" htmlFor="y-axis-name" help="단위 등 (예: 매출액(원))">
      <Input
        id="y-axis-name"
        className="h-8 w-40"
        placeholder="없음"
        value={yAxis.name ?? ""}
        onChange={(e) => update({ options: { ...draft.options!, yAxis: { ...yAxis, name: e.target.value } } })}
      />
    </FieldRow>
  );
}

const WATERFALL_LABELS = { increase: "증가", decrease: "감소", total: "합계" } as const;

/** 색상: 차트가 칠하는 대상(getColorTarget)에 맞춰 값별·항목별·단색·색 계열·증감 색 */
function ColorsSection({ draft, update, context }: SectionProps) {
  const target = useMemo(
    () => getColorTarget({ type: draft.type, bind: draft.bind, style: draft.style }, context.resolved),
    [draft.type, draft.bind, draft.style, context.resolved],
  );
  // 견본은 한 번에 한 줄만 펼침
  const [openRow, setOpenRow] = useState<string | null>(null);
  const toggle = (key: string) => setOpenRow((prev) => (prev === key ? null : key));

  const setColors = (patch: Partial<ItemColors>) =>
    update({ style: { ...draft.style, colors: { ...draft.style?.colors, ...patch } } });
  const resetColors = () =>
    update({
      style: { ...draft.style, colors: undefined },
      // 값별 색도 기본(팔레트 순서)으로
      bind: Object.fromEntries(Object.entries(draft.bind).map(([key, values]) => [key, values.map(({ color: _c, ...rest }) => rest)])),
    });

  const note =
    target.mode === "category"
      ? "항목 이름 기준으로 저장되어, 데이터가 바뀌어도 같은 항목은 같은 색을 유지합니다."
      : target.mode === "scheme"
        ? "값이 클수록 진하게 칠합니다."
        : target.mode === "single" && draft.type === "progress"
          ? "목표를 달성하면(100% 이상) 초록색으로 표시됩니다."
          : null;

  return (
    <div className="space-y-1">
      {target.mode === "value" &&
        (target.values.length === 0 ? (
          <p className="py-1 text-sm text-muted-foreground">먼저 데이터 탭에서 값을 연결하세요.</p>
        ) : (
          target.values.map((v) => (
            <ColorChipRow
              key={v.index}
              name={v.label}
              color={v.color}
              open={openRow === `v${v.index}`}
              onToggle={() => toggle(`v${v.index}`)}
              onChange={(color) =>
                update({
                  bind: {
                    ...draft.bind,
                    [target.slotKey]: (draft.bind[target.slotKey] ?? []).map((sv, i) => (i === v.index ? { ...sv, color } : sv)),
                  },
                })
              }
            />
          ))
        ))}

      {target.mode === "category" &&
        (target.categories.length === 0 ? (
          <p className="py-1 text-sm text-muted-foreground">데이터를 연결하면 항목별로 색을 고를 수 있습니다.</p>
        ) : (
          <>
            {target.categories.slice(0, MAX_COLOR_CATEGORIES).map((c) => (
              <ColorChipRow
                key={c.name}
                name={c.name || "(빈 값)"}
                color={c.color}
                open={openRow === `c:${c.name}`}
                onToggle={() => toggle(`c:${c.name}`)}
                onChange={(color) => setColors({ byCategory: { ...draft.style?.colors?.byCategory, [c.name]: color } })}
              />
            ))}
            {target.categories.length > MAX_COLOR_CATEGORIES && (
              <p className="py-1 text-xs text-muted-foreground">
                항목이 많아 앞의 {MAX_COLOR_CATEGORIES}개만 표시합니다. 나머지는 팔레트 순서대로 칠해집니다.
              </p>
            )}
          </>
        ))}

      {target.mode === "single" && (
        <ColorChipRow name="색" color={target.color} open={openRow === "single"} onToggle={() => toggle("single")} onChange={(color) => setColors({ single: color })} />
      )}

      {target.mode === "waterfall" &&
        (Object.keys(WATERFALL_LABELS) as (keyof typeof WATERFALL_LABELS)[]).map((kind) => (
          <ColorChipRow
            key={kind}
            name={WATERFALL_LABELS[kind]}
            color={target.colors[kind]}
            open={openRow === kind}
            onToggle={() => toggle(kind)}
            onChange={(color) => setColors({ waterfall: { ...draft.style?.colors?.waterfall, [kind]: color } })}
          />
        ))}

      {target.mode === "scheme" && (
        <div className="space-y-2 py-1">
          <div role="radiogroup" aria-label="색 계열" className="grid grid-cols-2 gap-1.5">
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
                  className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-left transition hover:bg-muted ${
                    selected ? "border-primary ring-1 ring-primary" : ""
                  }`}
                >
                  <span aria-hidden className="h-2.5 flex-1 rounded-full" style={{ background: `linear-gradient(to right, ${colors.join(", ")})` }} />
                  <span className="shrink-0 text-xs">{label}</span>
                </button>
              );
            })}
          </div>
          {target.scheme === "custom" && (
            <ColorChipRow
              name="기준 색"
              color={target.schemeColor}
              open={openRow === "scheme"}
              onToggle={() => toggle("scheme")}
              onChange={(color) => setColors({ scheme: "custom", schemeColor: color })}
            />
          )}
        </div>
      )}

      {note && <p className="pt-1 text-xs text-muted-foreground">{note}</p>}
      <div className="flex justify-end pt-1">
        <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs text-muted-foreground" onClick={resetColors}>
          <RotateCcw className="h-3 w-3" />
          기본 색으로
        </Button>
      </div>
    </div>
  );
}

/**
 * 설정 섹션 목록 (탭별로 이 순서대로 표시). 새 설정은 여기에 한 줄 추가.
 * appliesTo 가 false 인 섹션은 그 항목에서 숨김.
 */
export const SETTINGS_SECTIONS: SettingsSectionDef[] = [
  { key: "basic", tab: "data", title: "제목", Component: BasicSection },
  { key: "fields", tab: "data", title: "데이터 연결", Component: FieldsSection },
  { key: "params", tab: "data", title: "직접 입력 값", appliesTo: (d) => Boolean(ITEM_SPECS[d.type].params?.length), Component: ParamsSection },
  { key: "display", tab: "format", title: "표시", appliesTo: (d) => Boolean(DISPLAY_OPTIONS[d.type]?.length), Component: DisplaySection },
  { key: "axis", tab: "format", title: "축", appliesTo: (d) => CHART_OPTION_SUPPORT[d.type].includes("yAxis") && Boolean(d.options?.yAxis), Component: AxisSection },
  {
    key: "colors",
    tab: "format",
    title: "색상",
    appliesTo: (d, ctx) => getColorTarget({ type: d.type, bind: d.bind, style: d.style }, ctx.resolved).mode !== "none",
    Component: ColorsSection,
  },
];
