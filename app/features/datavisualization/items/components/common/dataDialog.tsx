import { Checkbox } from "~/common/components/ui/checkbox";
import { Input } from "~/common/components/ui/input";
import { Label } from "~/common/components/ui/label";
import { ITEM_SPECS } from "~/engine/items/specs";
import type { ChartDisplay } from "~/engine/types/chart-config.types";
import type { OptionDialogProps } from "./itemOptionDialog";
import SlotEditor from "./slotEditor";

/** 항목 설정 창: 제목, 슬롯(데이터 연결), 표시 방식(막대·라인), 직접 입력 값 */
const DataDialog = ({ config, setConfig, context }: OptionDialogProps) => {
  const spec = ITEM_SPECS[config.type];

  const title = config.options?.title?.text ?? "";
  const hasSeries = (config.bind.series?.length ?? 0) > 0;
  const setDisplay = (patch: Partial<ChartDisplay>) =>
    setConfig((prev) => ({ ...prev, display: { ...prev.display, ...patch } }));

  return (
    <div className="flex flex-col gap-3">
      {/* 제목: 패널 머리글에 표시 (머리글을 더블클릭해서 바꿀 수도 있음) */}
      <div className="space-y-1.5">
        <Label htmlFor="item-title" className="font-semibold">제목</Label>
        <Input
          id="item-title"
          value={title}
          placeholder="항목 제목"
          onChange={(e) =>
            setConfig((prev) => ({
              ...prev,
              options: prev.options && { ...prev.options, title: { ...prev.options.title, text: e.target.value } },
            }))
          }
        />
      </div>

      <div>
        <Label className="text-lg font-semibold">데이터</Label>
        <p className="text-xs text-muted-foreground">
          {context.table ? `시트: ${context.table.label}` : "연결된 시트가 없습니다."}
        </p>
      </div>

      <SlotEditor
        slots={spec.slots}
        bind={config.bind}
        onChange={(bind) => setConfig((prev) => ({ ...prev, bind }))}
        context={context}
      />

      {hasSeries && (config.bind.values?.length ?? 0) > 1 && (
        <p className="text-xs text-muted-foreground">구분을 연결하면 값은 첫 번째 항목만 사용합니다.</p>
      )}

      {/* 막대·라인 표시 방식 */}
      {(config.type === "bar" || config.type === "line") && (
        <div className="rounded-xl border p-3 space-y-2">
          <Label className="font-semibold">표시 방식</Label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={Boolean(config.display?.stacked)}
              onCheckedChange={(v) => setDisplay({ stacked: v === true })}
            />
            누적해서 쌓기
            <span className="text-xs text-muted-foreground">
              {config.type === "bar" ? "(구분·값이 여러 개일 때 막대를 위로 쌓음)" : "(누적 영역 차트)"}
            </span>
          </label>
          {config.type === "bar" && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={Boolean(config.display?.horizontal)}
                onCheckedChange={(v) => setDisplay({ horizontal: v === true })}
              />
              가로 막대
              <span className="text-xs text-muted-foreground">(순위나 이름이 긴 항목에 적합)</span>
            </label>
          )}
        </div>
      )}

      {/* 워터폴 표시 방식 */}
      {config.type === "waterfall" && (
        <div className="rounded-xl border p-3 space-y-2">
          <Label className="font-semibold">표시 방식</Label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={config.display?.showTotal !== false}
              onCheckedChange={(v) => setDisplay({ showTotal: v === true })}
            />
            끝에 합계 막대
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={Boolean(config.display?.firstAsTotal)}
              onCheckedChange={(v) => setDisplay({ firstAsTotal: v === true })}
            />
            첫 항목을 시작값으로
            <span className="text-xs text-muted-foreground">(예: 전월 매출 → 요인들 → 이번 달 매출)</span>
          </label>
        </div>
      )}

      {/* 엑셀 컬럼이 아닌 직접 입력 값 (예: 목표값) */}
      {spec.params?.map((param) => (
        <div key={param.key} className="rounded-xl border p-3 space-y-1.5">
          <Label htmlFor={`param-${param.key}`} className="font-semibold">{param.label}</Label>
          <Input
            id={`param-${param.key}`}
            type="number"
            inputMode="decimal"
            placeholder="숫자 입력"
            value={config.params?.[param.key] ?? ""}
            onChange={(e) => {
              const raw = e.target.value;
              const value = raw === "" ? null : Number(raw);
              setConfig((prev) => ({
                ...prev,
                params: { ...prev.params, [param.key]: value !== null && Number.isFinite(value) ? value : null },
              }));
            }}
          />
          {param.description && <p className="text-xs text-muted-foreground">{param.description}</p>}
        </div>
      ))}
    </div>
  );
};

export default DataDialog;
