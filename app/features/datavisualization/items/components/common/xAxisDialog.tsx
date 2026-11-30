import { Input } from "~/common/components/ui/input";
import { Label } from "~/common/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "~/common/components/ui/select";
import { ITEM_SPECS } from "~/engine/items/specs";
import type { OptionDialogProps } from "./itemOptionDialog";
import SlotEditor from "./slotEditor";

const XAxisDialog = ({ config, setConfig, context }: OptionDialogProps) => {
  const xAxis = config.options?.xAxis;
  if (!xAxis) return null;

  const handleValueChanged = (key: string, value: any) => {
    setConfig((prev) => ({
      ...prev,
      options: prev.options && { ...prev.options, xAxis: { ...prev.options.xAxis!, [key]: value } },
    }));
  };

  return (
    <div className="flex flex-col gap-4 h-full overflow-y-auto">
      <Label className="text-lg font-semibold">X 축</Label>

      <div className="rounded-xl border p-4 space-y-4">
        <Label className="font-semibold">축 설정</Label>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label className="text-sm text-muted-foreground">Display Name</Label>
            <Input
              type="text"
              value={xAxis.name}
              onChange={(e) => handleValueChanged("name", e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label className="text-sm text-muted-foreground">위치</Label>
            <Select value={xAxis.nameLocation} onValueChange={(value) => handleValueChanged("nameLocation", value)}>
              <SelectTrigger>
                <SelectValue placeholder="위치 선택" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Location</SelectLabel>
                  {["start", "middle", "end"].map((v) => (
                    <SelectItem key={v} value={v}>{v}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-sm text-muted-foreground">색상</Label>
            <Input
              type="color"
              value={xAxis.nameTextStyle?.color}
              onChange={(e) => handleValueChanged("nameTextStyle", { ...xAxis.nameTextStyle, color: e.target.value })}
            />
          </div>

          <div className="space-y-1">
            <Label className="text-sm text-muted-foreground">글자 크기</Label>
            <Input
              type="number"
              value={xAxis.nameTextStyle?.fontSize}
              onChange={(e) => handleValueChanged("nameTextStyle", { ...xAxis.nameTextStyle, fontSize: Number(e.target.value) })}
            />
          </div>
        </div>
      </div>

      <SlotEditor
        slots={ITEM_SPECS[config.type].slots.filter((s) => s.kind === "dimension")}
        bind={config.bind}
        onChange={(bind) => setConfig((prev) => ({ ...prev, bind }))}
        context={context}
      />
    </div>
  );
};

export default XAxisDialog;
