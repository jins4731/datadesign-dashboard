import { useMemo } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/common/components/ui/select";
import { columnRef, isRoleRef } from "~/engine/types/binding.types";
import { FILTER_COLUMN_TYPE, filterRows, isActiveFilter, missingValues, type ItemFilter } from "~/engine/utils/filter";
import { useDashboard } from "../store/dashboardStore";
import { DateRangeEditor, kindFor, RangeEditor, TYPE_LABEL, ValuesEditor } from "./settings/filterSection";

type Row = Record<string, string | number | null>;

/** 컬럼 이름 + 종류. 대시보드 필터는 이 조합으로 시트를 가리지 않고 걸림 */
const columnKey = (label: string, type: string) => `${type}:${label}`;

/**
 * 대시보드 전체 필터 패널 (설정 패널과 같은 자리, 캔버스 오른쪽).
 * 조건은 컬럼 이름으로 걸고, 그 이름·종류의 컬럼이 있는 시트를 쓰는 항목에 모두 적용됨 (항목 필터와 AND).
 * 편집은 바로 반영되며 저장하면 대시보드와 함께 저장됨.
 */
export function DashboardFilterPanel({
  onChange,
  onClose,
}: {
  onChange: (filters: ItemFilter[]) => void;
  onClose: () => void;
}) {
  const filters = useDashboard((s) => s.dashboardFilters);
  const dataTables = useDashboard((s) => s.dataTables);
  const chartConfigs = useDashboard((s) => s.chartConfigs);
  const mapping = useDashboard((s) => s.mapping);

  // 모든 시트의 컬럼 (이름·종류가 같으면 하나로 — 여러 시트에 걸림)
  const columns = useMemo(() => {
    const map = new Map<string, { label: string; type: string; tableIds: string[] }>();
    for (const { table } of dataTables) {
      for (const col of table.children) {
        const key = columnKey(col.label, col.type);
        const entry = map.get(key) ?? { label: col.label, type: col.type, tableIds: [] };
        entry.tableIds.push(table.id);
        map.set(key, entry);
      }
    }
    return [...map.values()];
  }, [dataTables]);

  // 항목마다 쓰는 시트 (적용 항목 수 안내용)
  const itemTables = useMemo(
    () => Object.values(chartConfigs).map((c) => mapping.sources[c.source]?.tableId),
    [chartConfigs, mapping],
  );

  /** 차트 클릭으로 만든 조건의 원래 항목이 쓰는 시트 (그 항목 자신에는 적용되지 않으므로 경고에서 제외) */
  const originTable = (f: ItemFilter) => {
    const origin = f.origin ? chartConfigs[f.origin] : undefined;
    return origin ? mapping.sources[origin.source]?.tableId : undefined;
  };

  const columnOf = (f: ItemFilter) => {
    if (isRoleRef(f.ref)) return undefined;
    return columns.find((c) => c.label === (f.ref as { column: string }).column && c.type === FILTER_COLUMN_TYPE[f.kind]);
  };
  /** 값 목록·마지막 날짜는 이 컬럼이 있는 모든 시트의 행으로 */
  const rowsOf = (tableIds: string[]): Row[] =>
    dataTables.filter((dt) => tableIds.includes(dt.table.id)).flatMap((dt) => dt.data as Row[]);

  const patch = (id: string, p: Partial<ItemFilter>) => onChange(filters.map((f) => (f.id === id ? { ...f, ...p } : f)));
  const addFilter = (key: string) => {
    const col = columns.find((c) => columnKey(c.label, c.type) === key);
    if (!col) return;
    onChange([...filters, { id: `d-${Date.now()}`, ref: columnRef(col.label), kind: kindFor(col.type) }]);
  };
  const activeCount = filters.filter(isActiveFilter).length;

  return (
    <aside
      aria-label="대시보드 필터"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) onClose();
      }}
      className="fixed inset-0 z-40 flex flex-col bg-background md:static md:z-auto md:w-[360px] md:shrink-0 md:rounded-xl md:border"
    >
      <header className="flex items-start gap-2 border-b px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">대시보드 필터</h2>
          <p className="text-xs text-muted-foreground">같은 이름의 컬럼이 있는 모든 항목에 함께 적용됩니다</p>
        </div>
        <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label="대시보드 필터 닫기" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </header>

      <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {filters.length === 0 && (
          <p className="text-xs text-muted-foreground">
            기간·지역처럼 여러 항목에 같이 걸 조건을 추가하세요. 차트의 막대·조각을 눌러도 그 값으로 다른 항목이 걸러집니다.
            항목마다 따로 거르려면 항목 설정의 [필터] 탭을 쓰세요.
          </p>
        )}

        {filters.map((f) => {
          const col = columnOf(f);
          const label = isRoleRef(f.ref) ? "" : f.ref.column;
          const applies = col ? itemTables.filter((t) => t && col.tableIds.includes(t)).length : 0;
          const rows = col ? rowsOf(col.tableIds) : [];
          // 0행 경고: 이 조건 하나만으로 행이 모두 빠지는 시트 (항목이 쓰는 시트만 — 쓰지 않는 시트는 화면에 영향 없음)
          const emptySheets =
            col && isActiveFilter(f)
              ? dataTables
                  .filter((dt) => col.tableIds.includes(dt.table.id) && itemTables.includes(dt.table.id) && dt.table.id !== originTable(f))
                  .filter((dt) => dt.data.length > 0 && filterRows(dt.data as Row[], [{ f, column: col.label }]).length === 0)
                  .map((dt) => ({ label: dt.table.label, missing: missingValues(f, col.label, dt.data as Row[]) }))
              : [];
          return (
            <div key={f.id} className="space-y-2 border-t pt-3 first:border-t-0 first:pt-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {label}
                    {col && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{TYPE_LABEL[col.type] ?? col.type}</span>}
                  </p>
                  {f.origin && (
                    <p className="text-xs text-primary">
                      "{chartConfigs[f.origin]?.options?.title?.text || "차트"}"에서 선택 · 저장되지 않음 · 바꾸려면 차트를 누르세요
                    </p>
                  )}
                  {col && (
                    <p className="text-xs text-muted-foreground">
                      항목 {itemTables.length}개 중 {f.origin ? Math.max(applies - 1, 0) : applies}개에 적용
                      {f.origin ? " (선택한 차트 자신은 제외)" : applies < itemTables.length && " (이 컬럼이 없는 시트는 제외)"}
                    </p>
                  )}
                </div>
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`${label} 조건 삭제`}
                  onClick={() => onChange(filters.filter((x) => x.id !== f.id))}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
              {emptySheets.map((sheet) => (
                <p key={sheet.label} className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                  "{sheet.label}" 시트에는 이 조건에 맞는 행이 없어, 그 시트의 항목이 비어 보입니다.
                  {sheet.missing.length > 0 &&
                    ` 이 시트에 ${sheet.missing.slice(0, 2).map((v) => `'${v || "(빈 값)"}'`).join(", ")}${sheet.missing.length > 2 ? ` 외 ${sheet.missing.length - 2}개` : ""} 값이 없습니다 (표기가 다를 수 있음).`}
                </p>
              ))}
              {f.origin ? (
                // 차트 클릭으로 고른 값은 여기서 고치지 않음 (차트의 강조 표시와 어긋나지 않도록) — 해제만
                <div className="flex items-center justify-between gap-2 rounded-md bg-muted/60 px-2.5 py-1.5">
                  <span className="min-w-0 truncate text-sm">
                    <span className="text-muted-foreground">{f.kind === "dateRange" ? "기간" : "값"}:</span> {f.label}
                    {f.kind === "dateRange" && f.from !== f.to && (
                      <span className="ml-1 text-xs text-muted-foreground">({f.from} ~ {f.to})</span>
                    )}
                  </span>
                  <Button type="button" variant="outline" size="sm" className="h-7 shrink-0 px-2 text-xs"
                    onClick={() => onChange(filters.filter((x) => x.id !== f.id))}>
                    해제
                  </Button>
                </div>
              ) : !col ? (
                <p className="text-xs text-destructive">이 컬럼이 있는 시트가 없어 조건을 적용하지 않습니다.</p>
              ) : f.kind === "values" ? (
                <ValuesEditor filter={f} rows={rows} column={col.label} onChange={(p) => patch(f.id, p)} />
              ) : f.kind === "range" ? (
                <RangeEditor filter={f} onChange={(p) => patch(f.id, p)} />
              ) : (
                <DateRangeEditor filter={f} rows={rows} column={col.label} onChange={(p) => patch(f.id, p)} />
              )}
            </div>
          );
        })}

        {columns.length > 0 ? (
          // key 를 바꿔 고른 뒤 선택 상자를 다시 "조건 추가" 상태로
          <Select key={filters.length} onValueChange={addFilter}>
            <SelectTrigger className="h-8 w-full text-sm" aria-label="대시보드 조건 추가">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Plus className="h-3.5 w-3.5" />
                <SelectValue placeholder="조건 추가 (컬럼 선택)" />
              </span>
            </SelectTrigger>
            <SelectContent>
              {columns.map((c) => (
                <SelectItem key={columnKey(c.label, c.type)} value={columnKey(c.label, c.type)}>
                  {c.label}{" "}
                  <span className="text-xs text-muted-foreground">
                    · {TYPE_LABEL[c.type] ?? c.type}
                    {dataTables.length > 1 && ` · 시트 ${c.tableIds.length}개`}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <p className="text-xs text-muted-foreground">데이터가 없습니다.</p>
        )}
      </div>

      <footer className="flex items-center justify-between gap-2 border-t px-4 py-3">
        <span className="text-xs text-muted-foreground">바꾸면 바로 반영됩니다</span>
        <div className="flex gap-2">
          {activeCount > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange([])}>
              모두 지우기
            </Button>
          )}
          <Button type="button" size="sm" onClick={onClose}>
            닫기
          </Button>
        </div>
      </footer>
    </aside>
  );
}
