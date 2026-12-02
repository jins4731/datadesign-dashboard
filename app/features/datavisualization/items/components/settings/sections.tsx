import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import { Input } from "~/common/components/ui/input";
import { rampFrom, SEQUENTIAL_SCHEMES } from "~/engine/charts/chartStyle";
import { CHART_OPTION_SUPPORT } from "~/engine/default/echart-options.defaults";
import { DISPLAY_OPTIONS, type DisplayContext } from "~/engine/items/displayOptions";
import { ITEM_SPECS } from "~/engine/items/specs";
import { getColorTarget, MAX_COLOR_CATEGORIES } from "~/engine/style/colors";
import { numberFormatters, type NumberFormat } from "~/engine/utils/format";
import { Switch } from "~/common/components/ui/switch";
import type { ItemColors } from "~/engine/types/chart-config.types";
import { DisplayOptionsEditor } from "../common/displayOptionsEditor";
import SlotEditor from "../common/slotEditor";
import { ColorChipRow } from "./colorChip";
import { FilterSection, ResultFilterSection } from "./filterSection";
import { RESULT_FILTER_TYPES } from "~/engine/utils/resultFilter";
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

/** 숫자 입력 (비우면 null = 자동) */
function NumberInput({ id, value, placeholder, onChange }: { id: string; value: number | null | undefined; placeholder: string; onChange: (v: number | null) => void }) {
  return (
    <Input
      id={id}
      type="number"
      inputMode="decimal"
      className="h-8 w-28"
      placeholder={placeholder}
      value={value ?? ""}
      onChange={(e) => {
        const raw = e.target.value;
        const n = raw === "" ? null : Number(raw);
        onChange(n !== null && Number.isFinite(n) ? n : null);
      }}
    />
  );
}

/** 축: Y축 이름(차트 위쪽에 가로로 표시, 가로 막대에서는 숨김)과 값 범위 */
function AxisSection({ draft, update }: SectionProps) {
  const yAxis = draft.options?.yAxis;
  if (!draft.options || !yAxis) return null;
  const range = draft.style?.yAxis;
  const setRange = (patch: { min?: number | null; max?: number | null }) =>
    update({ style: { ...draft.style, yAxis: { ...range, ...patch } } });
  return (
    <div>
      <FieldRow label="Y축 이름" htmlFor="y-axis-name" help="단위 등 (예: 매출액(원))">
        <Input
          id="y-axis-name"
          className="h-8 w-40"
          placeholder="없음"
          value={yAxis.name ?? ""}
          onChange={(e) => update({ options: { ...draft.options!, yAxis: { ...yAxis, name: e.target.value } } })}
        />
      </FieldRow>
      <FieldRow label="최소값" htmlFor="y-axis-min" help="비우면 자동">
        <NumberInput id="y-axis-min" value={range?.min} placeholder="자동" onChange={(min) => setRange({ min })} />
      </FieldRow>
      <FieldRow label="최대값" htmlFor="y-axis-max" help="비우면 자동">
        <NumberInput id="y-axis-max" value={range?.max} placeholder="자동" onChange={(max) => setRange({ max })} />
      </FieldRow>
    </div>
  );
}

/** 여러 개 중 하나 고르기 (작은 세그먼트 버튼) */
function Segmented<T extends string>({ label, value, choices, onChange }: { label: string; value: T; choices: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg bg-muted p-0.5">
      {choices.map((c) => (
        <button
          key={c.value}
          type="button"
          role="radio"
          aria-checked={value === c.value}
          onClick={() => onChange(c.value)}
          className={`rounded-md px-2.5 py-1 text-xs transition ${
            value === c.value ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** 범례 위치 */
function LegendSection({ draft, update }: SectionProps) {
  const value = draft.style?.legend ?? "auto";
  return (
    <FieldRow label="위치" help={draft.type === "pie" ? "자동: 아래" : "자동: 시리즈가 2개 이상일 때 위"}>
      <Segmented
        label="범례 위치"
        value={value}
        choices={[
          { value: "auto", label: "자동" },
          { value: "top", label: "위" },
          { value: "bottom", label: "아래" },
          { value: "none", label: "숨김" },
        ]}
        onChange={(legend) => update({ style: { ...draft.style, legend } })}
      />
    </FieldRow>
  );
}

/** 값 라벨: 막대·점 위에 값 */
function ValueLabelsSection({ draft, update }: SectionProps) {
  return (
    <FieldRow label="값 표시" htmlFor="value-labels" help="막대·점마다 값을 적음 (숫자 형식을 따름)">
      <Switch
        id="value-labels"
        checked={Boolean(draft.style?.valueLabels)}
        onCheckedChange={(valueLabels) => update({ style: { ...draft.style, valueLabels } })}
      />
    </FieldRow>
  );
}

/** 숫자 형식: 축·툴팁·라벨·위젯 공통 (미리보기 포함) */
function NumberSection({ draft, update }: SectionProps) {
  const number = draft.style?.number ?? {};
  const setNumber = (patch: Partial<NumberFormat>) => update({ style: { ...draft.style, number: { ...number, ...patch } } });
  const { detail, short } = numberFormatters(number);
  const sample = 1234567.891;
  return (
    <div>
      <FieldRow label="표시 방식" help="자동: 축·라벨은 만·억, 툴팁·표는 전체 숫자">
        <Segmented
          label="숫자 표시 방식"
          value={number.style ?? "auto"}
          choices={[
            { value: "auto", label: "자동" },
            { value: "compact", label: "만·억" },
            { value: "full", label: "1,234" },
          ]}
          onChange={(style) => setNumber({ style })}
        />
      </FieldRow>
      <FieldRow label="소수점">
        <Segmented
          label="소수점 자릿수"
          value={number.decimals === null || number.decimals === undefined ? "auto" : String(number.decimals)}
          choices={[
            { value: "auto", label: "자동" },
            { value: "0", label: "0" },
            { value: "1", label: "1" },
            { value: "2", label: "2" },
          ]}
          onChange={(v) => setNumber({ decimals: v === "auto" ? null : Number(v) })}
        />
      </FieldRow>
      <FieldRow label="단위" htmlFor="number-suffix" help="숫자 뒤에 붙음 (예: 원, %, 건)">
        <Input
          id="number-suffix"
          className="h-8 w-28"
          placeholder="없음"
          maxLength={8}
          value={number.suffix ?? ""}
          onChange={(e) => setNumber({ suffix: e.target.value })}
        />
      </FieldRow>
      <p className="pt-1 text-xs text-muted-foreground">
        예시: {detail(sample)} · 좁은 곳 {short(sample)}
      </p>
    </div>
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

/** 범례가 있는 차트 */
const LEGEND_TYPES = new Set(["bar", "line", "scatter", "pie", "waterfall"]);

/**
 * 설정 섹션 목록 (탭별로 이 순서대로 표시). 새 설정은 여기에 한 줄 추가.
 * appliesTo 가 false 인 섹션은 그 항목에서 숨김.
 */
export const SETTINGS_SECTIONS: SettingsSectionDef[] = [
  { key: "basic", tab: "data", title: "제목", Component: BasicSection },
  { key: "fields", tab: "data", title: "데이터 연결", Component: FieldsSection },
  { key: "filters", tab: "filter", title: "필터 조건", Component: FilterSection },
  { key: "resultFilter", tab: "filter", title: "합계로 거르기", appliesTo: (d) => RESULT_FILTER_TYPES.has(d.type), Component: ResultFilterSection },
  { key: "params", tab: "data", title: "직접 입력 값", appliesTo: (d) => Boolean(ITEM_SPECS[d.type].params?.length), Component: ParamsSection },
  { key: "display", tab: "format", title: "표시", appliesTo: (d) => Boolean(DISPLAY_OPTIONS[d.type]?.length), Component: DisplaySection },
  { key: "axis", tab: "format", title: "축", appliesTo: (d) => CHART_OPTION_SUPPORT[d.type].includes("yAxis") && Boolean(d.options?.yAxis), Component: AxisSection },
  { key: "legend", tab: "format", title: "범례", appliesTo: (d) => LEGEND_TYPES.has(d.type), Component: LegendSection },
  { key: "valueLabels", tab: "format", title: "값 라벨", appliesTo: (d) => d.type === "bar" || d.type === "line", Component: ValueLabelsSection },
  { key: "number", tab: "format", title: "숫자 형식", Component: NumberSection },
  {
    key: "colors",
    tab: "format",
    title: "색상",
    appliesTo: (d, ctx) => getColorTarget({ type: d.type, bind: d.bind, style: d.style }, ctx.resolved).mode !== "none",
    Component: ColorsSection,
  },
];
