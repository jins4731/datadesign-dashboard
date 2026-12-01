import { useState } from "react";
import { DialogClose, DialogFooter, DialogHeader, DialogTitle } from "~/common/components/ui/dialog";
import { Button } from "~/common/components/ui/button";
import type { ChartDisplay, ChartSettings, ChartType, EChartsOptions } from "~/engine/types/chart-config.types";
import type { ItemBind } from "~/engine/types/binding.types";
import type { ActiveOption } from "~/features/datavisualization/pages/visualization";
import { CHART_OPTION_SUPPORT } from "~/engine/default/echart-options.defaults";
import XAxisDialog from "./xAxisDialog";
import YAxisDialog from "./yAxisDialog";
import DataDialog from "./dataDialog";
import type { SlotEditorContext } from "./slotEditor";

/** 다이얼로그에서 편집하는 값 (적용 시 아이템 설정에 병합) */
export type optionConfig = {
  type: ChartType;
  bind: ItemBind;
  params?: Record<string, number | null>;
  options?: EChartsOptions;
  display?: ChartDisplay;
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
};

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
  onApply: (next: Pick<ChartSettings, "bind" | "options" | "params" | "display">) => void;
  close: () => void;
}) => {
  const [config, setConfig] = useState<optionConfig>(() => ({
    type: settings.type,
    bind: settings.bind,
    params: settings.params,
    options: settings.options,
    display: settings.display,
  }));

  const { componentType } = activeOption;
  const OptionDialog = CHART_OPTION_SUPPORT[settings.type].includes(componentType)
    ? DIALOGS[componentType]
    : undefined;
  if (!OptionDialog) return null;

  return (
    <>
      <DialogHeader className="space-y-1">
        <DialogTitle className="text-lg font-semibold">항목 설정</DialogTitle>
        <p className="text-sm text-muted-foreground">제목과 사용할 데이터를 고르세요</p>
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
            onApply({ bind: config.bind, params: config.params, options: config.options, display: config.display });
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
