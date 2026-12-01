import { ChevronDown } from "lucide-react";
import { ColorSwatchPicker } from "../common/colorSwatchPicker";

/**
 * 색 한 줄: 이름 + 지금 색 칩. 칩을 누르면 바로 아래에 견본이 펼쳐짐 (한 번에 하나만 펼침).
 * 항목마다 견본 줄을 늘 펼쳐 두면 조각이 많을 때 동그라미가 수십 개가 되므로 접어 둠.
 */
export function ColorChipRow({
  name,
  color,
  open,
  onToggle,
  onChange,
}: {
  name: string;
  color: string;
  open: boolean;
  onToggle: () => void;
  onChange: (color: string) => void;
}) {
  return (
    <div className="py-1">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-sm">{name}</span>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-label={`${name} 색 바꾸기`}
          className="flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-1.5 transition hover:bg-muted"
        >
          <span aria-hidden className="h-4 w-4 rounded-sm border border-black/10" style={{ backgroundColor: color }} />
          <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && (
        <div className="mt-2 flex justify-end">
          <ColorSwatchPicker value={color} onChange={onChange} label={`${name} 색`} />
        </div>
      )}
    </div>
  );
}
