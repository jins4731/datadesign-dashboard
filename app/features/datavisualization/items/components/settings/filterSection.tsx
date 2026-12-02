import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import { Checkbox } from "~/common/components/ui/checkbox";
import { Input } from "~/common/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/common/components/ui/select";
import { columnRef, isRoleRef } from "~/engine/types/binding.types";
import { EMPTY_VALUE, type ItemFilter } from "~/engine/utils/filter";
import { isActiveResultFilter, resultFilterCounts, type ResultFilter } from "~/engine/utils/resultFilter";
import { aggregateRows } from "~/engine/utils/aggregateRows";
import type { SectionProps } from "./settingsRegistry";

const MAX_VALUES = 200;
const DAY_MS = 86_400_000;
export const TYPE_LABEL: Record<string, string> = { string: "텍스트", number: "숫자", date: "날짜" };

export const kindFor = (type: string | undefined): ItemFilter["kind"] =>
  type === "number" ? "range" : type === "date" ? "dateRange" : "values";

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** 포함/제외 같은 작은 선택 버튼 */
function Toggle<T extends string>({ label, value, choices, onChange }: { label: string; value: T; choices: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg bg-muted p-0.5">
      {choices.map((c) => (
        <button
          key={c.value}
          type="button"
          role="radio"
          aria-checked={value === c.value}
          onClick={() => onChange(c.value)}
          className={`rounded-md px-2 py-0.5 text-xs transition ${
            value === c.value ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** 텍스트 컬럼: 값 고르기 (많을 때 검색) */
export function ValuesEditor({ filter, rows, column, onChange }: { filter: ItemFilter; rows: Record<string, unknown>[]; column: string; onChange: (p: Partial<ItemFilter>) => void }) {
  const [query, setQuery] = useState("");
  // 값별 행 수 (많은 순 → 이름 순)
  const options = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      const v = row[column];
      const key = v === null || v === undefined ? EMPTY_VALUE : String(v);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko", { numeric: true }));
  }, [rows, column]);

  const selected = new Set(filter.values ?? []);
  const shown = options.filter(([v]) => !query || v.toLowerCase().includes(query.toLowerCase())).slice(0, MAX_VALUES);
  const toggle = (v: string, on: boolean) => {
    const next = new Set(selected);
    on ? next.add(v) : next.delete(v);
    onChange({ values: [...next] });
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Toggle
          label="고른 값을"
          value={filter.exclude ? "exclude" : "include"}
          choices={[
            { value: "include", label: "고른 값만" },
            { value: "exclude", label: "고른 값 빼기" },
          ]}
          onChange={(v) => onChange({ exclude: v === "exclude" })}
        />
        {selected.size > 0 && (
          <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={() => onChange({ values: [] })}>
            선택 해제
          </button>
        )}
      </div>
      {options.length > 10 && (
        <Input className="h-8" placeholder="값 검색" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="값 검색" />
      )}
      <div className="scrollbar-thin max-h-48 space-y-0.5 overflow-y-auto">
        {shown.map(([v, count]) => (
          <label key={v} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-muted">
            <Checkbox checked={selected.has(v)} onCheckedChange={(on) => toggle(v, on === true)} />
            <span className="min-w-0 flex-1 truncate">{v === EMPTY_VALUE ? "(빈 값)" : v}</span>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{count}</span>
          </label>
        ))}
        {shown.length === 0 && <p className="px-1 py-1 text-xs text-muted-foreground">일치하는 값이 없습니다.</p>}
      </div>
      <p className="text-xs text-muted-foreground">
        {selected.size === 0 ? "아무것도 고르지 않으면 모든 값을 씁니다." : `${selected.size}개 선택`}
        {options.length > MAX_VALUES && ` · 값이 많아 ${MAX_VALUES}개까지만 표시`}
      </p>
    </div>
  );
}

/** 숫자 컬럼: 범위 */
export function RangeEditor({ filter, onChange }: { filter: ItemFilter; onChange: (p: Partial<ItemFilter>) => void }) {
  const num = (raw: string) => {
    const n = raw === "" ? null : Number(raw);
    return n !== null && Number.isFinite(n) ? n : null;
  };
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <Input type="number" inputMode="decimal" className="h-8" placeholder="최소 (제한 없음)" aria-label="최소값"
          value={filter.min ?? ""} onChange={(e) => onChange({ min: num(e.target.value) })} />
        <span className="text-muted-foreground">~</span>
        <Input type="number" inputMode="decimal" className="h-8" placeholder="최대 (제한 없음)" aria-label="최대값"
          value={filter.max ?? ""} onChange={(e) => onChange({ max: num(e.target.value) })} />
      </div>
      {/* 합계(집계 결과)가 아니라 원본 행 값으로 거른다는 점이 화면만으로는 헷갈리므로 안내 */}
      <p className="text-xs text-muted-foreground">
        엑셀의 행 하나하나의 값으로 거른 뒤 남은 행만 합칩니다. 합계로 거르는 것이 아닙니다.
      </p>
    </div>
  );
}

/** 날짜 컬럼: 기간 (데이터의 마지막 날짜 기준 빠른 선택 포함) */
export function DateRangeEditor({ filter, rows, column, onChange }: { filter: ItemFilter; rows: Record<string, unknown>[]; column: string; onChange: (p: Partial<ItemFilter>) => void }) {
  const lastDay = useMemo(() => {
    let max = "";
    for (const row of rows) {
      const v = row[column];
      if (typeof v === "string" && v.slice(0, 10) > max) max = v.slice(0, 10);
    }
    return max || null;
  }, [rows, column]);

  const lastMs = lastDay ? Date.parse(`${lastDay}T00:00:00Z`) : null;
  const monthsBack = (months: number) => {
    const d = new Date(lastMs!);
    d.setUTCMonth(d.getUTCMonth() - months);
    return isoDay(d.getTime() + DAY_MS);
  };
  const presets = lastMs
    ? [
        { label: "마지막 30일", from: isoDay(lastMs - 29 * DAY_MS) },
        { label: "마지막 3개월", from: monthsBack(3) },
        { label: "마지막 1년", from: monthsBack(12) },
      ]
    : [];

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Input type="date" className="h-8" aria-label="시작일" value={filter.from ?? ""} onChange={(e) => onChange({ from: e.target.value || null })} />
        <span className="text-muted-foreground">~</span>
        <Input type="date" className="h-8" aria-label="종료일" value={filter.to ?? ""} onChange={(e) => onChange({ to: e.target.value || null })} />
      </div>
      {presets.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {presets.map((p) => (
            <Button key={p.label} type="button" variant="outline" size="sm" className="h-7 px-2 text-xs"
              onClick={() => onChange({ from: p.from, to: lastDay })}>
              {p.label}
            </Button>
          ))}
          <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => onChange({ from: null, to: null })}>
            전체 기간
          </Button>
        </div>
      )}
      {lastDay && <p className="text-xs text-muted-foreground">데이터의 마지막 날짜: {lastDay}</p>}
    </div>
  );
}

/**
 * 필터 조건 목록. 모든 조건을 만족하는 행만 차트·위젯에 사용 (resolveItem 이 적용).
 * 컬럼 종류에 맞춰 텍스트는 값 고르기, 숫자는 범위, 날짜는 기간.
 */
export function FilterSection({ draft, update, context }: SectionProps) {
  const filters = draft.filters ?? [];
  const columns = context.table?.children ?? [];
  const rows = context.rows ?? [];
  const usedRows = context.resolved?.ok ? context.resolved.data.length : rows.length;
  const dashboardCount = context.resolved?.ok ? context.resolved.dashboardFilters : 0;

  const columnOf = (f: ItemFilter) =>
    isRoleRef(f.ref) ? context.roles.find((r) => r.key === (f.ref as { role: string }).role)?.column ?? null : f.ref.column;
  const setFilters = (next: ItemFilter[]) => update({ filters: next });
  const patch = (id: string, p: Partial<ItemFilter>) => setFilters(filters.map((f) => (f.id === id ? { ...f, ...p } : f)));

  const addFilter = (columnLabel: string) => {
    const col = columns.find((c) => c.label === columnLabel);
    if (!col) return;
    setFilters([...filters, { id: `f-${Date.now()}`, ref: columnRef(col.label), kind: kindFor(col.type) }]);
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        전체 {rows.length.toLocaleString("ko-KR")}행 중 <span className="font-medium text-foreground">{usedRows.toLocaleString("ko-KR")}행</span> 사용
        {dashboardCount > 0 && <span className="block">대시보드 필터 {dashboardCount}개도 함께 적용됩니다.</span>}
      </p>

      {filters.map((f) => {
        const column = columnOf(f);
        const type = columns.find((c) => c.label === column)?.type;
        return (
          <div key={f.id} className="space-y-2 border-t pt-3 first:border-t-0 first:pt-0">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-sm font-medium">
                {column ?? "(없는 컬럼)"}
                {type && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{TYPE_LABEL[type] ?? type}</span>}
              </p>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`${column ?? ""} 조건 삭제`}
                onClick={() => setFilters(filters.filter((x) => x.id !== f.id))}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
            {!column ? (
              <p className="text-xs text-destructive">이 컬럼이 시트에 없어 조건을 적용하지 않습니다.</p>
            ) : f.kind === "values" ? (
              <ValuesEditor filter={f} rows={rows} column={column} onChange={(p) => patch(f.id, p)} />
            ) : f.kind === "range" ? (
              <RangeEditor filter={f} onChange={(p) => patch(f.id, p)} />
            ) : (
              <DateRangeEditor filter={f} rows={rows} column={column} onChange={(p) => patch(f.id, p)} />
            )}
          </div>
        );
      })}

      {columns.length > 0 ? (
        // key 를 바꿔 고른 뒤 선택 상자를 다시 "조건 추가" 상태로
        <Select key={filters.length} onValueChange={addFilter}>
          <SelectTrigger className="h-8 w-full text-sm" aria-label="조건 추가">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Plus className="h-3.5 w-3.5" />
              <SelectValue placeholder="조건 추가 (컬럼 선택)" />
            </span>
          </SelectTrigger>
          <SelectContent>
            {columns.map((c) => (
              <SelectItem key={c.label} value={c.label}>
                {c.label} <span className="text-xs text-muted-foreground">· {TYPE_LABEL[c.type] ?? c.type}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <p className="text-xs text-muted-foreground">연결된 시트가 없습니다.</p>
      )}
    </div>
  );
}

/** 집계 함수 이름 (안내 문구용) */
const AGG_NAME: Record<string, string> = { sum: "합계", avg: "평균", min: "최소", max: "최대", count: "개수", distinctCount: "고유 개수" };

/**
 * 합계로 거르기: 원본 행이 아니라 차트에 그려지는 값(X축 항목·분류별 집계값)으로 항목을 고름.
 * 예) 카테고리별 매출 합계가 50만 이상인 카테고리만
 */
export function ResultFilterSection({ draft, update, context }: SectionProps) {
  const filter = draft.resultFilter ?? {};
  const setFilter = (p: Partial<ResultFilter>) => update({ resultFilter: { ...filter, ...p } });
  const resolved = context.resolved?.ok ? context.resolved : null;
  const measures = resolved?.config.dataMapping.measures.filter((m) => m.isSelected) ?? [];
  const group = resolved?.config.dataMapping.dimensions.find((d) => d.isSelected && !d.isSeries);
  const valueIndex = Math.min(filter.valueIndex ?? 0, Math.max(measures.length - 1, 0));
  const measure = measures[valueIndex];

  // 지금 데이터로 몇 개 항목이 남는지 (필터 탭의 행 필터가 적용된 뒤의 집계 기준)
  const counts = useMemo(() => {
    if (!resolved) return null;
    const { dimensions, measures: ms } = resolved.config.dataMapping;
    const rows = aggregateRows(resolved.data, dimensions, ms);
    return resultFilterCounts(rows, resolved.config, filter);
  }, [resolved, filter]);

  const num = (raw: string) => {
    const n = raw === "" ? null : Number(raw);
    return n !== null && Number.isFinite(n) ? n : null;
  };

  if (!resolved || !group || !measure) {
    return <p className="text-xs text-muted-foreground">데이터를 연결하면 쓸 수 있습니다.</p>;
  }

  const groupLabel = group.label ?? group.field;
  const valueLabel = `${measure.label ?? measure.field} ${AGG_NAME[measure.agg] ?? ""}`.trim();

  return (
    <div className="space-y-2.5">
      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{groupLabel}</span>별 <span className="font-medium text-foreground">{valueLabel}</span>
        (차트에 그려지는 값)으로 항목을 고릅니다.
      </p>
      {measures.length > 1 && (
        <Select value={String(valueIndex)} onValueChange={(v) => setFilter({ valueIndex: Number(v) })}>
          <SelectTrigger className="h-8 w-full text-sm" aria-label="기준 값">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {measures.map((m, i) => (
              <SelectItem key={i} value={String(i)}>
                기준: {m.label ?? m.field} {AGG_NAME[m.agg] ?? ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <div className="flex items-center gap-2">
        <Input type="number" inputMode="decimal" className="h-8" placeholder="최소 (제한 없음)" aria-label="합계 최소값"
          value={filter.min ?? ""} onChange={(e) => setFilter({ min: num(e.target.value) })} />
        <span className="text-muted-foreground">~</span>
        <Input type="number" inputMode="decimal" className="h-8" placeholder="최대 (제한 없음)" aria-label="합계 최대값"
          value={filter.max ?? ""} onChange={(e) => setFilter({ max: num(e.target.value) })} />
      </div>
      {counts && (
        <p className="text-xs text-muted-foreground">
          {groupLabel} {counts.total}개 중 <span className="font-medium text-foreground">{counts.kept}개</span> 표시
          {isActiveResultFilter(filter) && (
            <button type="button" className="ml-2 text-muted-foreground underline-offset-2 hover:underline"
              onClick={() => update({ resultFilter: undefined })}>
              지우기
            </button>
          )}
        </p>
      )}
    </div>
  );
}
