import { TimeLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import {
  useLyricCalibration,
  type LyricCalibrationProps,
} from "../hooks/useLyricCalibration";

export function LyricsCalibration(props: LyricCalibrationProps) {
  const { t } = useTranslation();
  const {
    host,
    open,
    playing,
    lines,
    timed,
    selection,
    invalid,
    current,
    saved,
    toggle,
    close,
    select,
    replay,
    mark,
    save,
  } = useLyricCalibration(props);
  if (!timed) return null;
  const button =
    "rounded-control bg-white/10 px-2.5 py-1.5 text-body hover:bg-white/20 disabled:opacity-40";
  return (
    <div ref={host} className="relative" data-no-window-drag>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t("calibration.title")}
        title={t("calibration.title")}
        className="flex h-[26px] w-[30px] items-center justify-center rounded-control text-white/75 hover:bg-white/10"
        onClick={toggle}
      >
        <TimeLine size={15} />
      </button>
      {open && lines[selection] && (
        <div
          role="dialog"
          data-dialog-container
          aria-label={t("calibration.title")}
          className="absolute top-full left-1/2 z-50 mt-2 flex w-[min(320px,86vw)] -translate-x-1/2 flex-col gap-2.5 rounded-panel bg-neutral-900/95 p-4 text-white shadow-xl"
        >
          <h2 className="m-0 text-body font-semibold">
            {t("calibration.title")}
          </h2>
          <p className="m-0 text-caption text-white/70">
            {t("calibration.help")}
          </p>
          <select
            autoFocus
            aria-label={t("calibration.line")}
            value={selection}
            className="w-full rounded-control bg-neutral-800 p-2 text-body"
            onChange={(event) => select(Number(event.target.value))}
          >
            {lines.map((item, index) => (
              <option key={index} value={index} dir="auto">
                {item.words}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} onClick={replay}>
              {t("calibration.replay")}
            </button>
            <button
              type="button"
              className={button}
              disabled={!playing}
              onPointerDown={(event) => {
                if (event.button === 0 && event.isPrimary) mark();
              }}
              onClick={(event) => {
                if (event.detail === 0) mark();
              }}
            >
              {t("calibration.mark")}
            </button>
          </div>
          <span
            role="status"
            className="text-caption tabular-nums text-white/75"
          >
            {invalid
              ? t("calibration.outside")
              : t(
                  current === null
                    ? "calibration.saved_offset"
                    : "calibration.preview",
                  { offset: (current ?? saved) + " ms" },
                )}
          </span>
          <div className="flex justify-end gap-2">
            <button type="button" className={button} onClick={close}>
              {t("common.cancel")}
            </button>
            <button
              type="button"
              className={button}
              disabled={current === null}
              onClick={save}
            >
              {t("calibration.save")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
