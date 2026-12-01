import { Plus, X } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import { Input } from "~/common/components/ui/input";
import { Label } from "~/common/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "~/common/components/ui/select";
import { DEFAULT_COLORS } from "~/engine/default/echart-options.defaults";
import { acceptsType, type SlotSpec } from "~/engine/items/specs";
import { aggregations, DATE_GRAINS, type AggregationType, type DateGrain } from "~/engine/types/aggregation.types";
import {
  columnRef,
  DEFAULT_DATE_GRAIN,
  isRoleRef,
  roleRef,
  type FieldRef,
  type ItemBind,
  type SlotValue,
} from "~/engine/types/binding.types";
import { GRAIN_LABELS } from "~/engine/utils/dateGrain";
import type { TableNode } from "~/root";

/** 아이템이 쓰는 데이터 소스에서 고를 수 있는 것들 */
export interface SlotEditorContext {
  /** 소스에 연결된 시트 */
  table?: TableNode;
  /** 템플릿 역할 (템플릿으로 만든 아이템만) + 현재 연결된 컬럼 */
  roles: { key: string; label: string; type: string; column: string | null }[];
}

const encodeRef = (ref: FieldRef) => (isRoleRef(ref) ? `role:${ref.role}` : `col:${ref.column}`);
const decodeRef = (value: string): FieldRef =>
  value.startsWith("role:") ? roleRef(value.slice(5)) : columnRef(value.slice(4));

const AGG_LABELS: Record<AggregationType, string> = {
  sum: "합계",
  avg: "평균",
  min: "최소",
  max: "최대",
  count: "개수",
  distinctCount: "고유 개수",
};

/** ITEM_SPECS 의 슬롯 정의를 보고 슬롯별 컬럼/역할 선택 UI 를 만듭니다. */
const SlotEditor = ({
  slots,
  bind,
  onChange,
  context,
}: {
  slots: SlotSpec[];
  bind: ItemBind;
  onChange: (next: ItemBind) => void;
  context: SlotEditorContext;
}) => {
  const columns = context.table?.children ?? [];

  /** 슬롯 값이 실제로 가리키는 컬럼의 타입 (역할이면 매핑된 컬럼 기준) */
  const columnTypeOf = (value: SlotValue) => {
    const column = isRoleRef(value.ref)
      ? context.roles.find((r) => r.key === (value.ref as { role: string }).role)?.column
      : value.ref.column;
    return columns.find((c) => c.label === column)?.type;
  };

  const setSlot = (slotKey: string, values: SlotValue[]) => onChange({ ...bind, [slotKey]: values });

  return (
    <div className="space-y-4">
      {slots.map((slot) => {
        const values = bind[slot.key] ?? [];
        const rows: (SlotValue | null)[] = values.length > 0 ? values : [null];
        // 역할은 실제로 연결된 컬럼의 타입으로 판단 (텍스트 역할에 날짜 컬럼이 연결될 수 있음)
        const roleOptions = context.roles.filter((r) =>
          acceptsType(slot.kind, columns.find((c) => c.label === r.column)?.type ?? r.type),
        );
        const columnOptions = columns.filter((c) => acceptsType(slot.kind, c.type));

        const updateRow = (index: number, patch: Partial<SlotValue>) => {
          const base: SlotValue = values[index] ?? { ref: columnRef(""), agg: slot.kind === "measure" ? "sum" : undefined };
          const next = [...values];
          next[index] = { ...base, ...patch };
          setSlot(slot.key, next);
        };

        const removeRow = (index: number) => setSlot(slot.key, values.filter((_, i) => i !== index));

        const addRow = () => {
          const used = new Set(values.map((v) => (isRoleRef(v.ref) ? "" : v.ref.column)));
          const col = columnOptions.find((c) => !used.has(c.label)) ?? columnOptions[0];
          if (!col) return;
          const added: SlotValue =
            slot.kind === "measure"
              ? { ref: columnRef(col.label), agg: "sum", digits: 2, color: DEFAULT_COLORS[values.length % DEFAULT_COLORS.length] }
              : { ref: columnRef(col.label), sort: "asc" };
          setSlot(slot.key, [...values, added]);
        };

        return (
          <div key={slot.key} className="rounded-xl border p-3 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="font-semibold">
                {slot.label}
                {slot.required && <span className="ml-1 text-[10px] text-primary">필수</span>}
              </Label>
              {slot.multiple && (
                <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={addRow}>
                  <Plus className="h-3.5 w-3.5" /> 추가
                </Button>
              )}
            </div>

            {rows.map((value, index) => {
              const current = value && (isRoleRef(value.ref) || value.ref.column) ? encodeRef(value.ref) : undefined;
              const isUnknownColumn =
                value && !isRoleRef(value.ref) && value.ref.column && !columns.some((c) => c.label === (value.ref as { column: string }).column);

              return (
                <div key={index} className="flex items-center gap-2">
                  <Select value={current} onValueChange={(v) => updateRow(index, { ref: decodeRef(v) })}>
                    <SelectTrigger className="h-8 flex-1 min-w-0 text-xs">
                      <SelectValue placeholder="컬럼 선택" />
                    </SelectTrigger>
                    <SelectContent>
                      {roleOptions.length > 0 && (
                        <SelectGroup>
                          <SelectLabel>템플릿 항목</SelectLabel>
                          {roleOptions.map((r) => (
                            <SelectItem key={`role:${r.key}`} value={`role:${r.key}`}>
                              {r.label} → {r.column ?? "미연결"}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      )}
                      <SelectGroup>
                        <SelectLabel>컬럼</SelectLabel>
                        {columnOptions.map((c) => (
                          <SelectItem key={`col:${c.label}`} value={`col:${c.label}`}>
                            {c.label}
                          </SelectItem>
                        ))}
                        {isUnknownColumn && current && (
                          <SelectItem value={current}>{(value!.ref as { column: string }).column} (없는 컬럼)</SelectItem>
                        )}
                      </SelectGroup>
                    </SelectContent>
                  </Select>

                  {slot.kind !== "measure" && !slot.grain && value && columnTypeOf(value) === "date" && (
                    <Select
                      value={value.grain ?? DEFAULT_DATE_GRAIN}
                      onValueChange={(grain) => updateRow(index, { grain: grain as DateGrain })}
                    >
                      <SelectTrigger className="h-8 w-[100px] shrink-0 text-xs" aria-label="날짜 단위">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DATE_GRAINS.map((g) => (
                          <SelectItem key={g} value={g}>{GRAIN_LABELS[g]} 단위</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}

                  {slot.kind === "measure" && (
                    <>
                      <Select
                        value={value?.agg ?? "sum"}
                        onValueChange={(agg) => updateRow(index, { agg: agg as AggregationType })}
                        disabled={!value}
                      >
                        <SelectTrigger className="h-8 w-[96px] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {aggregations.map((agg) => (
                            <SelectItem key={agg} value={agg}>{AGG_LABELS[agg]}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        type="color"
                        aria-label="색상"
                        value={value?.color ?? DEFAULT_COLORS[index % DEFAULT_COLORS.length]}
                        disabled={!value}
                        onChange={(e) => updateRow(index, { color: e.target.value })}
                        className="h-8 w-10 shrink-0 cursor-pointer border-none bg-transparent p-0"
                      />
                    </>
                  )}

                  {value && (slot.multiple ? values.length > 1 || !slot.required : !slot.required) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      aria-label="삭제"
                      onClick={() => removeRow(index)}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};

export default SlotEditor;
