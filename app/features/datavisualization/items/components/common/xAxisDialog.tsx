import { Label } from "~/common/components/ui/label";
import { ITEM_SPECS } from "~/engine/items/specs";
import type { OptionDialogProps } from "./itemOptionDialog";
import SlotEditor from "./slotEditor";

/** X축 클릭 시: X축에 쓸 컬럼(날짜면 묶는 단위)만 고름. X축 이름은 눈금 라벨로 충분해 표시하지 않음 */
const XAxisDialog = ({ config, setConfig, context }: OptionDialogProps) => (
  <div className="flex flex-col gap-4">
    <Label className="text-lg font-semibold">X축</Label>
    <SlotEditor
      slots={ITEM_SPECS[config.type].slots.filter((s) => s.kind !== "measure")}
      bind={config.bind}
      onChange={(bind) => setConfig((prev) => ({ ...prev, bind }))}
      context={context}
    />
  </div>
);

export default XAxisDialog;
