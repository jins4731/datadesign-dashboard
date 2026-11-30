import { useEffect, useMemo, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router";
import { CircleCheck, Table2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/common/components/ui/table";
import { Button } from "~/common/components/ui/button";
import { Checkbox } from "~/common/components/ui/checkbox";
import { Label } from "~/common/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "~/common/components/ui/select";
import type { ColumnNode, TableData } from "~/root";
import SelectInput from "./select-input";
import FileUploadPagination from "./file-upload-pagination";
import type { SheetData } from "./file-input";
import {
  convertRows,
  normalizeSheet,
  type Cell,
  type ColumnType,
  type NormalizeOptions,
} from "../utils/normalizeSheet";

const TYPE_LABELS: Record<ColumnType, string> = { string: "텍스트", number: "숫자", date: "날짜" };
const PAGE_SIZE = 7;
const HEADER_CHOICES = 10;

/** 시트별 사용자 설정: 읽기 옵션 + 컬럼별 타입/사용 여부 수정 */
interface SheetSettings {
  options: NormalizeOptions;
  overrides: Record<string, { type?: ColumnType; checked?: boolean }>;
}

const EMPTY_SETTINGS: SheetSettings = { options: {}, overrides: {} };

const formatCell = (v: Cell | string | number | null) =>
  v === null || v === "" ? <span className="text-muted-foreground/50">—</span>
    : typeof v === "number" ? v.toLocaleString()
    : String(v);

const rowPreview = (row: Cell[] | undefined) =>
  (row ?? []).filter((v) => v !== null && v !== "").slice(0, 3).map((v) => formatCell(v as any)).map(String).join(", ");

const ExcelDataTable = ({ sheetData }: { sheetData: SheetData[] }) => {
  const [index, setIndex] = useState(0);
  const [settingsBySheet, setSettingsBySheet] = useState<Record<number, SheetSettings>>({});
  const [addedSheet, setAddedSheet] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const page = Number(searchParams.get("page") ?? 1);
  const { addNode } = useOutletContext<{ addNode: ({ node }: { node: TableData }) => void }>();

  // 새 파일을 올리면 시트별 설정 초기화
  useEffect(() => {
    setIndex(0);
    setSettingsBySheet({});
    setAddedSheet(null);
  }, [sheetData]);

  const sheet = sheetData[index];
  const settings = settingsBySheet[index] ?? EMPTY_SETTINGS;

  // 정리 단계: 헤더 감지 · 합계 행 · 타입 추론 (옵션이 바뀔 때마다 다시 계산)
  const normalized = useMemo(
    () => (sheet ? normalizeSheet(sheet.aoa, settings.options) : null),
    [sheet, settings.options],
  );

  // 자동 추론 결과에 사용자 수정을 덮어쓴 최종 컬럼 목록
  const columns = useMemo(
    () =>
      (normalized?.columns ?? []).map((c) => ({
        ...c,
        type: settings.overrides[c.key]?.type ?? c.type,
        checked: settings.overrides[c.key]?.checked ?? true,
      })),
    [normalized, settings.overrides],
  );

  const rows = useMemo(() => (normalized ? convertRows(normalized, columns) : []), [normalized, columns]);

  const updateSettings = (patch: (prev: SheetSettings) => SheetSettings) =>
    setSettingsBySheet((prev) => ({ ...prev, [index]: patch(prev[index] ?? EMPTY_SETTINGS) }));

  const setOption = (option: Partial<NormalizeOptions>) =>
    updateSettings((prev) => ({
      // 헤더가 바뀌면 컬럼 이름도 바뀌므로 컬럼 수정은 초기화
      overrides: "headerRow" in option || "headerDepth" in option ? {} : prev.overrides,
      options: { ...prev.options, ...option },
    }));

  const setOverride = (key: string, patch: { type?: ColumnType; checked?: boolean }) =>
    updateSettings((prev) => ({
      ...prev,
      overrides: { ...prev.overrides, [key]: { ...prev.overrides[key], ...patch } },
    }));

  const onAdd = () => {
    if (!sheet || !normalized) return;
    const { sheetName } = sheet;
    const selected = columns.filter((c) => c.checked);

    const table = {
      id: sheetName,
      label: sheetName,
      children: selected.map((column): ColumnNode => ({
        id: `${sheetName}_${column.key}`,
        parentId: sheetName,
        label: column.key,
        type: column.type,
        icon: <Table2 size={16} />,
      })),
    };
    addNode({ node: { table, data: convertRows(normalized, selected) } });
    setAddedSheet(sheetName);
  };

  if (!sheet || !normalized) return null;

  const headerChoices = Array.from({ length: Math.min(sheet.aoa.length, HEADER_CHOICES) }, (_, i) => i);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-4 p-4 border-dashed border-2 border-gray-300 rounded-xl">
      <div className="flex items-center justify-between border-b">
        <h3 className="text-xl font-semibold tracking-tight">WorkSheet 설정</h3>
        <p className="text-sm text-muted-foreground">헤더 위치와 컬럼 타입을 확인하세요</p>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/40 px-5 py-1 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-muted-foreground">대상 시트</span>
          <SelectInput items={sheetData.map((s) => s.sheetName)} setIndex={setIndex} index={index} />
        </div>

        <div className="flex items-center gap-3">
          {addedSheet === sheet.sheetName && (
            <span className="flex items-center gap-1 text-xs text-emerald-500">
              <CircleCheck className="h-3.5 w-3.5" /> 추가됨
            </span>
          )}
          <Button onClick={onAdd} className="gap-2" disabled={!columns.some((c) => c.checked) || rows.length === 0}>
            <Table2 size={16} />
            데이터 테이블 추가
          </Button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-2 pr-2 scrollbar-thin">
        {/* 읽기 설정 */}
        <div className="rounded-xl border bg-background p-3 shadow-sm w-full space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="font-medium">읽기 설정</h4>
            <p className="text-xs text-muted-foreground">
              {normalized.headerRow + 1}행{normalized.headerDepth === 2 ? `~${normalized.headerRow + 2}행` : ""}을 헤더로 읽었습니다
              · 데이터 {rows.length}행 · 컬럼 {columns.length}개
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex items-center gap-2">
              <Label className="text-sm text-muted-foreground">헤더 행</Label>
              <Select
                value={String(normalized.headerRow)}
                onValueChange={(v) => setOption({ headerRow: Number(v), headerDepth: undefined })}
              >
                <SelectTrigger className="h-8 w-[260px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {headerChoices.map((r) => (
                      <SelectItem key={r} value={String(r)}>
                        <span className="font-medium">{r + 1}행</span>
                        <span className="ml-2 text-muted-foreground">{rowPreview(sheet.aoa[r]) || "(빈 행)"}</span>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={normalized.headerDepth === 2}
                onCheckedChange={(v) => setOption({ headerRow: normalized.headerRow, headerDepth: v === true ? 2 : 1 })}
              />
              2줄 헤더 (병합된 제목 + 세부 항목)
            </label>

            {normalized.totalRows.length > 0 && (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={normalized.excludeTotals}
                  onCheckedChange={(v) => setOption({ excludeTotals: v === true })}
                />
                합계·소계 행 {normalized.totalRows.length}개 제외
                <span className="text-xs text-muted-foreground">(그대로 두면 합계가 중복 계산됩니다)</span>
              </label>
            )}
          </div>
        </div>

        {/* 컬럼 설정 */}
        <div className="rounded-xl border bg-background p-3 shadow-sm w-full">
          <h4 className="font-medium mb-1">컬럼 설정</h4>

          <div className="overflow-x-auto max-w-full">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  {columns.map((column) => (
                    <TableHead key={column.key} className="font-semibold whitespace-nowrap">
                      {column.key}
                    </TableHead>
                  ))}
                </TableRow>

                {/* 타입 (자동 추론, 수정 가능) */}
                <TableRow>
                  {columns.map((column) => (
                    <TableHead key={column.key} className="whitespace-nowrap">
                      <Select value={column.type} onValueChange={(v) => setOverride(column.key, { type: v as ColumnType })}>
                        <SelectTrigger className="w-[110px] h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {(Object.keys(TYPE_LABELS) as ColumnType[]).map((t) => (
                              <SelectItem key={t} value={t}>{TYPE_LABELS[t]}</SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </TableHead>
                  ))}
                </TableRow>

                {/* 사용 여부 */}
                <TableRow>
                  {columns.map((column) => (
                    <TableHead key={column.key} className="text-center align-middle">
                      <Checkbox
                        checked={column.checked}
                        onCheckedChange={(v) => setOverride(column.key, { checked: v === true })}
                      />
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
            </Table>
          </div>
        </div>

        {/* 변환된 값 미리보기 */}
        <div className="rounded-xl border bg-background p-3 shadow-sm w-full">
          <div className="flex items-center justify-between mb-1">
            <h4 className="font-medium">데이터 미리보기 <span className="text-xs font-normal text-muted-foreground">(변환된 값)</span></h4>
            <span className="text-sm text-muted-foreground">총 {rows.length} rows</span>
          </div>

          <div className="overflow-x-auto max-w-full">
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((c) => (
                    <TableHead key={c.key} className={`whitespace-nowrap ${c.checked ? "" : "opacity-40"}`}>{c.key}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((row, i) => (
                  <TableRow key={i}>
                    {columns.map((c) => (
                      <TableCell
                        key={c.key}
                        className={`whitespace-nowrap ${c.type === "number" ? "text-right tabular-nums" : ""} ${c.checked ? "" : "opacity-40"}`}
                      >
                        {formatCell(row[c.key])}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 flex justify-end">
            <FileUploadPagination totalPages={totalPages} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExcelDataTable;
