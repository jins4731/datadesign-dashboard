import { useMemo } from "react";
import { computeTable } from "~/engine/widgets";
import { numberFormatters } from "~/engine/utils/format";
import { WidgetFrame, type ItemProps } from "./widgetFrame";

/** 요약 표: 행 기준으로 묶어 값을 집계하고 맨 아래 합계 행을 표시 */
const TableItem = (props: ItemProps) => {
  const { resolved, compact } = props;
  const table = useMemo(() => (resolved.ok ? computeTable(resolved.data, resolved.config) : null), [resolved]);
  const formatters = numberFormatters(props.settings.style?.number);
  const fmt = compact ? formatters.short : formatters.detail;
  const cell = compact ? "px-1 py-0.5" : "px-3 py-1.5";

  return (
    <WidgetFrame {...props}>
      {table && (
        <div className={`h-full ${compact ? "mt-0.5 overflow-hidden text-[9px]" : "scrollbar-thin mt-2 overflow-auto text-sm"}`}>
          <table className="w-full border-collapse">
            <thead className="sticky top-0 bg-background">
              <tr className="border-b">
                {table.columns.map((c) => (
                  <th key={c.key} className={`${cell} whitespace-nowrap font-medium text-muted-foreground ${c.numeric ? "text-right" : "text-left"}`}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i} className="border-b border-border/40 hover:bg-muted/30">
                  {table.columns.map((c) => (
                    <td key={c.key} className={`${cell} whitespace-nowrap ${c.numeric ? "text-right tabular-nums" : ""}`}>
                      {c.numeric ? fmt(row[c.key] as number) : String(row[c.key] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot className="sticky bottom-0 bg-background">
              <tr className="border-t font-semibold">
                {table.columns.map((c, i) => (
                  <td key={c.key} className={`${cell} whitespace-nowrap ${c.numeric ? "text-right tabular-nums" : ""}`}>
                    {c.numeric ? fmt(table.total[c.key]) : i === 0 ? "합계" : ""}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </WidgetFrame>
  );
};

export default TableItem;
