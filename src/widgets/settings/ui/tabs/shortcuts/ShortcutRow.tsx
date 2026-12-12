import { useTranslation } from "@/languages";
import { ShortcutRecorder } from "@/features/shortcuts";
import type { ShortcutRowItem, ShortcutScope } from "./shortcutTypes";

const SCOPE_TAG_STYLES: Record<ShortcutScope, string> = {
  global: "text-amber-300",
  mainApp: "text-text-tertiary",
  miniplayer: "text-purple-300",
};

interface ShortcutRowProps {
  item: ShortcutRowItem;
  scopeLabel: string;
  isRecording: boolean;
  onToggleRecording: () => void;
  onStopRecording: () => void;
  onRecordingChange: (recording: boolean) => void;
}

export function ShortcutRow({
  item,
  scopeLabel,
  isRecording,
  onToggleRecording,
  onStopRecording,
  onRecordingChange,
}: ShortcutRowProps) {
  const { t } = useTranslation();
  const Icon = item.icon;
  return (
    <div
      data-shortcut-row={item.id}
      onClick={onToggleRecording}
      className="inline-flex min-h-[50px] items-center gap-[14px] rounded-[14px] bg-fill py-[8px] pl-[12px] pr-[8px] transition-colors group select-none cursor-pointer hover:bg-fill-hover"
    >
      <div className="flex items-center gap-[10px] min-w-0 pointer-events-none">
        <span className="text-text-primary shrink-0 flex items-center justify-center w-[22px] h-[22px]">
          <Icon size={20} weight="Bold" />
        </span>
        <div className="flex flex-col gap-[2px] min-w-0">
          <span className="text-label font-[500] leading-tight text-text-primary truncate">
            {item.title}
          </span>
          {item.status === "taken" || item.status === "invalid" ? (
            <span
              data-shortcut-status={item.status}
              className="text-[11px] font-[500] leading-none text-rose-500 dark:text-rose-400"
            >
              {item.status === "taken"
                ? t("settings.shortcuts.taken_by_other_app") ||
                  "Taken by the system or another app"
                : t("settings.shortcuts.invalid_global") ||
                  "Can't be used as a global shortcut"}
            </span>
          ) : (
            <span
              className={`text-[11px] font-[500] leading-none ${SCOPE_TAG_STYLES[item.scope]}`}
            >
              {scopeLabel}
            </span>
          )}
        </div>
      </div>

      <ShortcutRecorder
        value={item.value}
        defaultValue={item.defaultValue}
        onChange={(val) => {
          item.onChange(val);
          onStopRecording();
        }}
        onReset={item.onReset}
        isGlobal={item.scope === "global"}
        clearable={item.clearable}
        validateCandidate={item.validateCandidate}
        isRecording={isRecording}
        onRecordingChange={onRecordingChange}
      />
    </div>
  );
}
