import { CalendarDays, ChartBar, ChartColumnStacked, Grid3x3, LayoutGrid, Map as MapIcon, ChartLine, ChartPie, ChartScatter, Database, Filter, Gauge, Plus, Sheet, Target } from "lucide-react";
import { Button } from "~/common/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/common/components/ui/dropdown-menu";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "~/common/components/ui/select";
import type { ChartType } from "~/engine/types/chart-config.types";
import type { TableNode } from "~/root";

type ItemOption = { type: ChartType; icon: typeof ChartBar; label: string; description: string };

const CHARTS: ItemOption[] = [
  { type: "bar", icon: ChartBar, label: "막대 차트", description: "항목별 값 비교" },
  { type: "line", icon: ChartLine, label: "라인 차트", description: "시간에 따른 추이" },
  { type: "pie", icon: ChartPie, label: "파이 차트", description: "전체 중 비중" },
  { type: "scatter", icon: ChartScatter, label: "산점도", description: "값의 분포" },
  { type: "funnel", icon: Filter, label: "퍼널", description: "단계별 전환" },
  { type: "calendar", icon: CalendarDays, label: "달력 히트맵", description: "날짜별 값의 강약" },
  { type: "heatmap", icon: Grid3x3, label: "히트맵", description: "두 기준이 만나는 값의 강약" },
  { type: "treemap", icon: LayoutGrid, label: "트리맵", description: "분류별 비중을 면적으로" },
  { type: "map", icon: MapIcon, label: "지도 (시도)", description: "시도별 값을 지도 색으로" },
  { type: "waterfall", icon: ChartColumnStacked, label: "워터폴", description: "증가·감소 요인이 쌓이는 과정" },
];

const WIDGETS: ItemOption[] = [
  { type: "kpi", icon: Gauge, label: "KPI 카드", description: "핵심 숫자 하나와 증감" },
  { type: "table", icon: Sheet, label: "표", description: "묶어서 집계한 요약 표" },
  { type: "progress", icon: Target, label: "목표 진행", description: "목표 대비 달성률" },
];

/** 대시보드 상단 도구: 새 항목에 쓸 데이터 시트 선택 + 항목 추가 메뉴 */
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

  const renderItems = (items: ItemOption[]) =>
    items.map(({ type, icon: Icon, label, description }) => (
      <DropdownMenuItem key={type} onSelect={() => addItem(type)} className="gap-3 py-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Icon className="h-4 w-4" />
        </span>
        <span className="flex flex-col">
          <span className="text-sm font-medium">{label}</span>
          <span className="text-xs text-muted-foreground">{description}</span>
        </span>
      </DropdownMenuItem>
    ));

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Select value={selectedTable?.id ?? ""} onValueChange={selectTable}>
        <SelectTrigger className="h-8 w-[200px] shrink-0 gap-2 bg-background text-sm" aria-label="새 항목에 사용할 데이터">
          <Database className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate text-left">
            <SelectValue placeholder="데이터 선택" />
          </span>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {tables.map((table) => (
              <SelectItem key={table.id} value={table.id}>{table.label}</SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="h-8 shrink-0 gap-1.5 bg-background" disabled={disabled}>
            <Plus className="h-4 w-4" />
            항목 추가
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="text-xs text-muted-foreground">차트</DropdownMenuLabel>
          {renderItems(CHARTS)}
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-xs text-muted-foreground">지표</DropdownMenuLabel>
          {renderItems(WIDGETS)}
        </DropdownMenuContent>
      </DropdownMenu>

      {disabled && <span className="hidden truncate text-xs text-muted-foreground lg:inline">엑셀을 업로드하면 항목을 추가할 수 있습니다.</span>}
    </div>
  );
};

export default ItemGroup;
