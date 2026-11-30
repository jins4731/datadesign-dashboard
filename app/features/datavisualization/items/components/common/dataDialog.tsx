import { Input } from "~/common/components/ui/input";
import { Label } from "~/common/components/ui/label";
import { ITEM_SPECS } from "~/engine/items/specs";
import type { OptionDialogProps } from "./itemOptionDialog";
import SlotEditor from "./slotEditor";

/** 시리즈 클릭(위젯은 데이터 설정 버튼) 시: 아이템의 모든 슬롯(데이터 연결)과 입력값 편집 */
const DataDialog = ({ config, setConfig, context }: OptionDialogProps) => {
  const spec = ITEM_SPECS[config.type];

  const title = config.options?.title?.text ?? "";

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
