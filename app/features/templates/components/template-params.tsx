import { Target } from "lucide-react";
import { Input } from "~/common/components/ui/input";
import { Label } from "~/common/components/ui/label";
import { ITEM_SPECS } from "~/engine/items/specs";
import { resolveItem } from "~/engine/resolve";
import type { DataMapping } from "~/engine/types/binding.types";
import { computeProgress } from "~/engine/widgets";
import { parseNumber } from "~/features/fileupload/utils/normalizeSheet";
import { formatNumber, formatPercent } from "~/features/datavisualization/items/utils/format";
import type { TableData } from "~/root";
import type { DashboardTemplate, TemplateItem, TemplateParamValues } from "../types";
import { templateItemParams, templateItemSettings } from "../utils/instantiate";

/** 입력칸의 원본 문자열 (아이템 id → 값 key → 입력 문자열) */
export type ParamInputs = Record<string, Record<string, string>>;

/** 직접 입력 값이 있는 템플릿 아이템 */
export const itemsWithParams = (template: DashboardTemplate) =>
  template.items.filter((item) => (ITEM_SPECS[item.type].params?.length ?? 0) > 0);

/** 템플릿 기본값으로 입력칸 초기값 만들기 ("5,000,000" 처럼 쉼표 표시) */
export function initialParamInputs(template: DashboardTemplate): ParamInputs {
  return Object.fromEntries(
    itemsWithParams(template).map((item) => [
      item.id,
      Object.fromEntries(
        Object.entries(templateItemParams(item)).map(([key, v]) => [key, v === null ? "" : v.toLocaleString("ko-KR")]),
      ),
    ]),
  );
}

/** 입력 문자열 → 숫자 값. "5,000,000", "₩5,000,000" 도 허용, 빈칸은 null */
export function parseParamInputs(inputs: ParamInputs): { values: TemplateParamValues; invalid: Set<string> } {
  const values: TemplateParamValues = {};
  const invalid = new Set<string>();
  for (const [itemId, params] of Object.entries(inputs)) {
    values[itemId] = {};
    for (const [key, raw] of Object.entries(params)) {
      const parsed = raw.trim() === "" ? null : parseNumber(raw);
      if (raw.trim() !== "" && parsed === null) invalid.add(`${itemId}:${key}`);
      values[itemId][key] = parsed;
    }
  }
  return { values, invalid };
}

/** 참고용 현재 값 (목표 진행이면 현재 실적과 달성률) */
function currentReference(
  template: DashboardTemplate,
  item: TemplateItem,
  mapping: DataMapping,
  dataTables: TableData[],
  values: TemplateParamValues,
) {
  if (item.type !== "progress") return null;
  const resolved = resolveItem(templateItemSettings(template, item, values), mapping, dataTables);
  if (!resolved.ok) return null;
  return computeProgress(resolved.data, resolved.config, values[item.id]?.target);
}

/** 매핑 화면의 "목표값 입력" 섹션: 엑셀에 없는 값(목표값 등)을 템플릿 적용 전에 입력 */
const TemplateParams = ({
  template,
  mapping,
  dataTables,
  inputs,
  onChange,
  enabledItems,
}: {
  template: DashboardTemplate;
  mapping: DataMapping;
  dataTables: TableData[];
  inputs: ParamInputs;
  onChange: (itemId: string, key: string, raw: string) => void;
  enabledItems: Set<string>;
}) => {
  const items = itemsWithParams(template);
  if (items.length === 0) return null;
  const { values, invalid } = parseParamInputs(inputs);

  return (
    <section className="rounded-xl border bg-background p-4 shadow-sm">
      <div className="mb-3">
        <h3 className="flex items-center gap-1.5 font-medium">
          <Target className="h-4 w-4 text-violet-400" />
          목표값 입력
        </h3>
        <p className="text-xs text-muted-foreground">
          엑셀에 없는 값은 여기서 입력합니다. 대시보드를 만든 뒤에도 항목의 ⚙ 데이터 설정에서 바꿀 수 있습니다.
        </p>
      </div>

      <div className="divide-y rounded-lg border">
        {items.flatMap((item) =>
          (ITEM_SPECS[item.type].params ?? []).map((param) => {
            const id = `param-${item.id}-${param.key}`;
            const enabled = enabledItems.has(item.id);
            const isInvalid = invalid.has(`${item.id}:${param.key}`);
            const reference = enabled ? currentReference(template, item, mapping, dataTables, values) : null;

            return (
              <div key={id} className="flex flex-wrap items-start justify-between gap-3 px-3 py-2.5">
                <div className="min-w-0">
                  <Label htmlFor={id} className="text-sm font-medium">
                    {item.title} <span className="font-normal text-muted-foreground">· {param.label}</span>
                  </Label>
                  {reference && (
                    <p className="text-xs text-muted-foreground">
                      현재 실적 {formatNumber(reference.actual)}
                      {reference.ratio !== null && ` · 달성률 ${formatPercent(reference.ratio)}`}
                    </p>
                  )}
                  {!enabled && (
                    <p className="text-xs text-muted-foreground">컬럼이 연결되지 않아 만들어지지 않는 항목입니다.</p>
                  )}
                </div>

                <div className="w-[200px] space-y-1">
                  <Input
                    id={id}
                    inputMode="decimal"
                    placeholder="예: 5,000,000"
                    disabled={!enabled}
                    value={inputs[item.id]?.[param.key] ?? ""}
                    aria-invalid={isInvalid || undefined}
                    onChange={(e) => onChange(item.id, param.key, e.target.value)}
                    className="h-8 text-right text-sm tabular-nums"
                  />
                  {isInvalid ? (
                    <p className="text-right text-xs text-rose-400">숫자로 입력하세요</p>
                  ) : (
                    enabled && (inputs[item.id]?.[param.key] ?? "").trim() === "" && (
                      <p className="text-right text-xs text-muted-foreground">비워 두면 대시보드에서 입력</p>
                    )
                  )}
                </div>
              </div>
            );
          }),
        )}
      </div>
    </section>
  );
};

export default TemplateParams;
