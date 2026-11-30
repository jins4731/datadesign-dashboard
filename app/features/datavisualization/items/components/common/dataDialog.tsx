import { Label } from "~/common/components/ui/label";
import { ITEM_SPECS } from "~/engine/items/specs";
import type { OptionDialogProps } from "./itemOptionDialog";
import SlotEditor from "./slotEditor";

/** 시리즈 클릭 시: 아이템의 모든 슬롯(데이터 연결) 편집 */
const DataDialog = ({ config, setConfig, context }: OptionDialogProps) => (
  <div className="flex flex-col gap-3">
    <div>
      <Label className="text-lg font-semibold">데이터</Label>
      <p className="text-xs text-muted-foreground">
        {context.table ? `시트: ${context.table.label}` : "연결된 시트가 없습니다."}
      </p>
    </div>
    <SlotEditor
      slots={ITEM_SPECS[config.type].slots}
      bind={config.bind}
      onChange={(bind) => setConfig((prev) => ({ ...prev, bind }))}
      context={context}
    />
  </div>
);

export default DataDialog;
