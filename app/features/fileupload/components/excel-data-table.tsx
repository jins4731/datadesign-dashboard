import { useEffect, useMemo, useState } from "react";
import { Link, useOutletContext, useRevalidator, useSearchParams } from "react-router";
import { compareColumns, DatasetTooLargeError, formatBytes, replaceDataset, saveDataset } from "~/features/datasets/client";
import type { AppOutletContext } from "~/features/app-shell/app-layout";
import type { DatasetMeta } from "~/features/datasets/types";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/common/components/ui/dialog";
import { DATASET_MAX_BYTES } from "~/features/datasets/types";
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
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const revalidator = useRevalidator();
  const [searchParams] = useSearchParams();
  const page = Number(searchParams.get("page") ?? 1);
  const { addNode, datasets, replaceTable } = useOutletContext<AppOutletContext>();
  // 새 엑셀로 바꾸기 모드 (사이드바 "올린 데이터" ⋯ → 새 엑셀로 바꾸기 → ?replace=<데이터 id>)
  const replaceTarget = datasets.find((d) => d.id === searchParams.get("replace"));
  const [replacePreview, setReplacePreview] = useState<null | { table: TableData; compare: ReturnType<typeof compareColumns> }>(null);
  const [replacedDone, setReplacedDone] = useState<DatasetMeta | null>(null);

  // 새 파일을 올리면 시트별 설정 초기화
  useEffect(() => {
    setIndex(0);
    setSettingsBySheet({});
    setAddedSheet(null);
    setSaveError(null);
    setReplacedDone(null);
  }, [sheetData]);

  // 읽기 설정을 바꾸면 다시 저장할 수 있게 (같은 설정으로 두 번 저장하는 실수 방지)
  useEffect(() => setAddedSheet(null), [settingsBySheet]);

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

  /** 내 계정에 저장 (행은 브라우저에서 압축해 보냄) → 저장된 id 로 이 탭에서도 바로 사용 */
  /** 지금 설정으로 만든 데이터 (저장·바꾸기 공통) */
  const buildTable = (): TableData | null => {
    if (!sheet || !normalized) return null;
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
      })),
    };
    return { table, data: convertRows(normalized, selected) };
  };

  const errorMessage = (error: unknown) =>
    error instanceof DatasetTooLargeError
      ? `데이터가 너무 큽니다 (압축 ${formatBytes(error.sizeBytes)} / 최대 ${formatBytes(DATASET_MAX_BYTES)}). 쓰지 않는 컬럼을 빼거나 기간을 나눠 올려 주세요.`
      : "저장하지 못했습니다. 잠시 후 다시 시도해 주세요.";

  /** 바꾸기 전 확인 창: 컬럼 비교와 반영될 대시보드 */
  const openReplace = () => {
    const built = buildTable();
    if (!built || !replaceTarget) return;
    const after = built.table.children.map((c) => ({ label: c.label, type: c.type }));
    setReplacePreview({ table: built, compare: compareColumns(replaceTarget.columns, after) });
  };

  const confirmReplace = async () => {
    if (!replacePreview || !replaceTarget || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await replaceDataset(replaceTarget.id, replaceTarget.name, replacePreview.table);
      replaceTable(replaceTarget.id, saved); // 이 탭에 불러와 둔 예전 내용도 새 내용으로
      setReplacedDone(replaceTarget);
      setReplacePreview(null);
      revalidator.revalidate(); // 사이드바 행·열 수 갱신
    } catch (error) {
      setSaveError(errorMessage(error));
      setReplacePreview(null);
    } finally {
      setSaving(false);
    }
  };

  const onAdd = async () => {
    if (replaceTarget) return openReplace();
    if (!sheet || !normalized || saving) return;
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
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await saveDataset({ table, data: convertRows(normalized, selected) });
      addNode({ node: saved });
      setAddedSheet(sheetName);
      revalidator.revalidate(); // 사이드바 "올린 데이터" 목록 갱신
    } catch (error) {
      setSaveError(errorMessage(error));
    } finally {
      setSaving(false);
    }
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
          {saveError ? (
            <span role="alert" className="max-w-md text-xs text-destructive">{saveError}</span>
          ) : replacedDone ? (
            <span className="flex items-center gap-1 text-xs text-emerald-600">
              <CircleCheck className="h-3.5 w-3.5" /> "{replacedDone.name}"을(를) 바꿨습니다
            </span>
          ) : addedSheet === sheet.sheetName ? (
            <span className="flex items-center gap-1 text-xs text-emerald-600">
              <CircleCheck className="h-3.5 w-3.5" /> 내 데이터에 저장됨
            </span>
          ) : null}
          <Button
            onClick={onAdd}
            className="gap-2"
            disabled={saving || Boolean(replacedDone) || addedSheet === sheet.sheetName || !columns.some((c) => c.checked) || rows.length === 0}
            title={
              replaceTarget
                ? `"${replaceTarget.name}"의 내용을 이 시트로 바꿉니다. 이 데이터를 쓰는 대시보드에 모두 반영됩니다.`
                : "이 시트를 내 계정에 저장합니다. 사이드바 '올린 데이터'에서 언제든 삭제할 수 있습니다."
            }
          >
            <Table2 size={16} />
            {saving ? "저장 중…" : replaceTarget ? `"${replaceTarget.name}" 바꾸기` : "내 데이터에 저장"}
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

      {/* 바꾼 뒤: 반영된 대시보드로 바로 이동 */}
      {replacedDone && replacedDone.usedBy.length > 0 && (
        <div className="rounded-xl border bg-emerald-50/60 px-4 py-3 text-sm">
          <p className="font-medium">이 데이터를 쓰는 대시보드에 반영되었습니다</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {replacedDone.usedBy.map((b) => (
              <Button key={b.id} asChild variant="outline" size="sm" className="h-7 text-xs">
                <Link to={`/visualization?dashboardId=${encodeURIComponent(b.id)}`}>{b.name} 열기</Link>
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* 바꾸기 전 확인: 컬럼이 빠지거나 종류가 바뀌면 그 컬럼을 쓰는 항목이 비거나 달라질 수 있음 */}
      <Dialog open={replacePreview !== null} onOpenChange={(open) => !open && !saving && setReplacePreview(null)}>
        <DialogContent className="rounded-xl sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>"{replaceTarget?.name}"을(를) 이 엑셀로 바꿀까요?</DialogTitle>
            <DialogDescription>
              {replaceTarget?.rowCount.toLocaleString("ko-KR")}행 → {replacePreview?.table.data.length.toLocaleString("ko-KR")}행.
              이전 내용은 남지 않습니다.
            </DialogDescription>
          </DialogHeader>
          {replacePreview && (
            <div className="space-y-2 text-sm">
              {replacePreview.compare.missing.length > 0 && (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-800">
                  새 엑셀에 없는 컬럼: <strong>{replacePreview.compare.missing.join(", ")}</strong>. 이 컬럼을 쓰는 항목은 비어 보입니다.
                </p>
              )}
              {replacePreview.compare.typeChanged.length > 0 && (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-800">
                  종류가 바뀐 컬럼:{" "}
                  {replacePreview.compare.typeChanged
                    .map((c) => `${c.label} (${TYPE_LABELS[c.from as ColumnType] ?? c.from} → ${TYPE_LABELS[c.to as ColumnType] ?? c.to})`)
                    .join(", ")}
                  . 이 컬럼을 쓰는 항목이 달라지거나 비어 보일 수 있습니다.
                </p>
              )}
              {replacePreview.compare.added.length > 0 && (
                <p className="text-muted-foreground">새로 생긴 컬럼: {replacePreview.compare.added.join(", ")}</p>
              )}
              {replacePreview.compare.missing.length === 0 && replacePreview.compare.typeChanged.length === 0 && (
                <p className="text-emerald-700">컬럼이 모두 같습니다. 대시보드가 그대로 새 데이터로 그려집니다.</p>
              )}
              <p className="text-muted-foreground">
                {replaceTarget && replaceTarget.usedBy.length > 0
                  ? `저장된 대시보드 ${replaceTarget.usedBy.length}개에 반영됩니다: ${replaceTarget.usedBy.slice(0, 3).map((b) => `"${b.name}"`).join(", ")}${replaceTarget.usedBy.length > 3 ? ` 외 ${replaceTarget.usedBy.length - 3}개` : ""}`
                  : "이 데이터를 쓰는 저장된 대시보드는 없습니다."}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setReplacePreview(null)} disabled={saving}>
              취소
            </Button>
            <Button onClick={confirmReplace} disabled={saving}>
              {saving ? "바꾸는 중…" : "바꾸기"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ExcelDataTable;
