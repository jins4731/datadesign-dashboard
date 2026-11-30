import { Input } from "~/common/components/ui/input";
import { Label } from "~/common/components/ui/label";
import { ITEM_SPECS } from "~/engine/items/specs";
import type { OptionDialogProps } from "./itemOptionDialog";
import SlotEditor from "./slotEditor";

/** Y축 클릭 시: 축 이름(차트 위쪽에 가로로 표시)과 값으로 쓸 컬럼 */
const YAxisDialog = ({ config, setConfig, context }: OptionDialogProps) => {
  const yAxis = config.options?.yAxis;
  if (!yAxis) return null;

  const handleValueChanged = (key: string, value: unknown) => {
    setConfig((prev) => ({
      ...prev,
      options: prev.options && { ...prev.options, yAxis: { ...prev.options.yAxis!, [key]: value } },
    }));
  };

  return (
    <div className="flex flex-col gap-4">
      <Label className="text-lg font-semibold">Y축</Label>

      <div className="grid grid-cols-[1fr_auto_auto] items-end gap-3 rounded-xl border p-3">
        <div className="space-y-1">
          <Label htmlFor="y-axis-name" className="text-sm text-muted-foreground">축 이름 (단위 등)</Label>
          <Input
            id="y-axis-name"
            value={yAxis.name}
            placeholder="예: 매출액(원)"
            onChange={(e) => handleValueChanged("name", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="y-axis-color" className="text-sm text-muted-foreground">색상</Label>
          <Input
            id="y-axis-color"
            type="color"
            className="h-9 w-12 cursor-pointer p-1"
            value={yAxis.nameTextStyle?.color ?? "#52525b"}
            onChange={(e) => handleValueChanged("nameTextStyle", { ...yAxis.nameTextStyle, color: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="y-axis-size" className="text-sm text-muted-foreground">글자 크기</Label>
          <Input
            id="y-axis-size"
            type="number"
            className="h-9 w-20"
            value={yAxis.nameTextStyle?.fontSize ?? 12}
            onChange={(e) => handleValueChanged("nameTextStyle", { ...yAxis.nameTextStyle, fontSize: Number(e.target.value) })}
          />
        </div>
      </div>

      <SlotEditor
        slots={ITEM_SPECS[config.type].slots.filter((s) => s.kind === "measure")}
        bind={config.bind}
        onChange={(bind) => setConfig((prev) => ({ ...prev, bind }))}
        context={context}
      />
    </div>
  );
};

export default YAxisDialog;
