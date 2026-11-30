import { ChartBar, ChartLine, ChartPie, ChartScatter, Gauge, Sheet, Target } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import { ButtonGroup } from "~/common/components/ui/button-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "~/common/components/ui/select";
import type { ChartType } from "~/engine/types/chart-config.types";
import type { TableNode } from "~/root";

const chartButtons: { type: ChartType; icon: typeof ChartBar; label: string }[] = [
  { type: "bar",      icon: ChartBar,     label: "막대 차트" },
  { type: "line",     icon: ChartLine,    label: "라인 차트" },
  { type: "scatter",  icon: ChartScatter, label: "산점도" },
  { type: "pie",      icon: ChartPie,     label: "파이 차트" },
  { type: "kpi",      icon: Gauge,        label: "KPI 카드" },
  { type: "table",    icon: Sheet,        label: "표" },
  { type: "progress", icon: Target,       label: "목표 진행" },
];

const ItemGroup = ({
  tables,
  selectTable,
  addItem,
}: {
  tables: TableNode[];
  selectTable: (id: string) => void;
  addItem: (type: ChartType) => void;
}) => {
  const selectedTable = tables.find((t) => t.isSelected);
  const disabled = !selectedTable;

  return (
    <div className="flex items-center gap-3">
      <Select value={selectedTable?.id ?? ""} onValueChange={selectTable}>
        <SelectTrigger className="w-[160px] h-8 text-xs">
          <SelectValue placeholder="데이터 선택" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>데이터 테이블</SelectLabel>
            {tables.map((table) => (
              <SelectItem key={table.id} value={table.id}>
                {table.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <div className="h-5 w-px bg-border" />

      <ButtonGroup className="flex divide-x divide-gray-200 dark:divide-gray-700">
        {chartButtons.map(({ type, icon: Icon, label }) => (
          <Button
            key={type}
            variant="default"
            size="icon-lg"
            disabled={disabled}
            onClick={() => addItem(type)}
            title={`${label} 추가`}
            aria-label={`${label} 추가`}
            className="disabled:opacity-30"
          >
            <Icon className="h-4 w-4" />
          </Button>
        ))}
      </ButtonGroup>
    </div>
  );
};

export default ItemGroup;
