import { useState } from "react";
import { DialogClose, DialogFooter, DialogHeader, DialogTitle } from "~/common/components/ui/dialog";
import { Button } from "~/common/components/ui/button";
import type { ChartDisplay, ChartSettings, ChartType, EChartsOptions, ItemStyle } from "~/engine/types/chart-config.types";
import type { ItemBind } from "~/engine/types/binding.types";
import type { ActiveOption } from "~/features/datavisualization/pages/visualization";
import { CHART_OPTION_SUPPORT } from "~/engine/default/echart-options.defaults";
import XAxisDialog from "./xAxisDialog";
import YAxisDialog from "./yAxisDialog";
import DataDialog from "./dataDialog";
import StyleDialog from "./styleDialog";
import type { SlotEditorContext } from "./slotEditor";

/** 다이얼로그에서 편집하는 값 (적용 시 아이템 설정에 병합) */
export type optionConfig = {
  type: ChartType;
  bind: ItemBind;
  params?: Record<string, number | null>;
  options?: EChartsOptions;
  display?: ChartDisplay;
  style?: ItemStyle;
};

export interface OptionDialogProps {
  config: optionConfig;
  setConfig: React.Dispatch<React.SetStateAction<optionConfig>>;
  context: SlotEditorContext;
}

const DIALOGS: Record<string, React.FC<OptionDialogProps>> = {
  xAxis: XAxisDialog,
  yAxis: YAxisDialog,
  series: DataDialog,
  style: StyleDialog,
};

/** 창 제목·설명: 항목 설정(데이터) / 모양 */
const HEADINGS: Record<string, { title: string; description: string }> = {
  style: { title: "모양", description: "표시 방식과 색상을 고르세요" },
};
const DEFAULT_HEADING = { title: "항목 설정", description: "제목과 사용할 데이터를 고르세요" };

const ItemOptionDialog = ({
  activeOption,
  settings,
  context,
  onApply,
  close,
}: {
  activeOption: ActiveOption;
  settings: ChartSettings;
  context: SlotEditorContext;
  onApply: (next: Pick<ChartSettings, "bind" | "options" | "params" | "display" | "style">) => void;
  close: () => void;
}) => {
  const [config, setConfig] = useState<optionConfig>(() => ({
    type: settings.type,
    bind: settings.bind,
    params: settings.params,
    options: settings.options,
    display: settings.display,
    style: settings.style,
  }));

  const { componentType } = activeOption;
  const OptionDialog = CHART_OPTION_SUPPORT[settings.type].includes(componentType)
    ? DIALOGS[componentType]
    : undefined;
  if (!OptionDialog) return null;

  return (
    <>
      <DialogHeader className="space-y-1">
        <DialogTitle className="text-lg font-semibold">{(HEADINGS[componentType] ?? DEFAULT_HEADING).title}</DialogTitle>
        <p className="text-sm text-muted-foreground">{(HEADINGS[componentType] ?? DEFAULT_HEADING).description}</p>
      </DialogHeader>

      <div className="mt-4 max-h-[60vh] overflow-y-auto rounded-lg border bg-muted/30 p-4">
        <OptionDialog config={config} setConfig={setConfig} context={context} />
      </div>

      <DialogFooter className="mt-6 flex gap-2">
        <DialogClose asChild>
          <Button variant="outline">취소</Button>
        </DialogClose>
        <Button
          onClick={() => {
            onApply({ bind: config.bind, params: config.params, options: config.options, display: config.display, style: config.style });
            close();
          }}
        >
          적용
        </Button>
      </DialogFooter>
    </>
  );
};

export default ItemOptionDialog;
