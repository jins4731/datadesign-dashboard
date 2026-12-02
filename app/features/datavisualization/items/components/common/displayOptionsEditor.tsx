import { Input } from "~/common/components/ui/input";
import { Switch } from "~/common/components/ui/switch";
import type { DisplayContext, DisplayOptionSpec } from "~/engine/items/displayOptions";
import type { ChartDisplay } from "~/engine/types/chart-config.types";

/**
 * 설정 창 [표시·색상] 탭의 "표시" 칸: DISPLAY_OPTIONS 선언을 보고 켜기/끄기, 고르기, 숫자 입력을 그림.
 * 값이 없으면 선언의 기본값으로 보여 줌 (저장은 바꾼 것만 display 에)
 */
export function DisplayOptionsEditor({
  specs,
  display,
  context,
  onChange,
}: {
  specs: DisplayOptionSpec[];
  display: ChartDisplay | undefined;
  context: DisplayContext;
  onChange: (patch: Partial<ChartDisplay>) => void;
}) {
  const visible = specs.filter((spec) => spec.when?.(context) ?? true);
  if (visible.length === 0) return null;

  return (
    <div className="divide-y">
      {visible.map((spec) => {
        const id = `display-${spec.key}`;
        const current = display?.[spec.key];
        // 지금 데이터에서 쓸 수 없으면 숨기지 않고 흐리게 + 이유 안내
        const disabledReason = spec.disabledWhen?.(context) ?? null;
        const disabled = disabledReason !== null;
        return (
          <div
            key={spec.key}
            aria-disabled={disabled || undefined}
            className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5 ${disabled ? "opacity-60" : ""}`}
          >
            <div className="min-w-0">
              <label htmlFor={id} className="text-sm font-medium">
                {spec.label}
              </label>
              {disabled ? (
                <p className="text-xs text-muted-foreground">{disabledReason}</p>
              ) : (
                spec.description && <p className="text-xs text-muted-foreground">{spec.description}</p>
              )}
            </div>

            {spec.kind === "boolean" && (
              <Switch
                id={id}
                disabled={disabled}
                checked={typeof current === "boolean" ? current : spec.default}
                onCheckedChange={(checked) => onChange({ [spec.key]: checked } as Partial<ChartDisplay>)}
              />
            )}

            {spec.kind === "choice" && (
              <div role="radiogroup" aria-labelledby={id} className="inline-flex rounded-lg bg-muted p-0.5">
                {spec.choices.map((choice) => {
                  const selected = (typeof current === "string" ? current : spec.default) === choice.value;
                  return (
                    <button
                      key={choice.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={disabled}
                      onClick={() => onChange({ [spec.key]: choice.value } as Partial<ChartDisplay>)}
                      className={`rounded-md px-2.5 py-1 text-xs transition ${
                        selected ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground enabled:hover:text-foreground"
                      }`}
                    >
                      {choice.label}
                    </button>
                  );
                })}
              </div>
            )}

            {spec.kind === "number" && (
              <Input
                id={id}
                type="number"
                inputMode="numeric"
                min={spec.min}
                max={spec.max}
                placeholder={spec.placeholder}
                disabled={disabled}
                className="h-8 w-24"
                value={typeof current === "number" ? current : ""}
                onChange={(e) => {
                  const raw = e.target.value;
                  const n = raw === "" ? null : Math.min(spec.max, Math.max(spec.min, Math.floor(Number(raw))));
                  onChange({ [spec.key]: n !== null && Number.isFinite(n) ? n : null } as Partial<ChartDisplay>);
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
