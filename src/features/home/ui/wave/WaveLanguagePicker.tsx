import { useState } from "react";
import { Emoji } from "react-apple-emojis";
import { DownLine } from "@mingcute/react";
import { motion } from "framer-motion";
import { DropdownMenu } from "@/shared/ui";
import { useTranslation } from "@/languages";
import { WaveChip } from "./WaveChip";
import { WAVE_EASE } from "./motion";

const WAVE_LANGUAGES = [
  { id: "en", flag: "flag-united-states", name: "English" },
  { id: "ru", flag: "flag-russia", name: "Русский" },
  { id: "es", flag: "flag-spain", name: "Español" },
  { id: "fr", flag: "flag-france", name: "Français" },
] as const;

export type WaveLanguageId = (typeof WAVE_LANGUAGES)[number]["id"];

export default function WaveLanguagePicker({
  value,
  pillId,
  locked = false,
  onChange,
}: {
  value: WaveLanguageId | null;
  pillId: string;
  locked?: boolean;
  onChange: (value: WaveLanguageId | null) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [remembered, setRemembered] = useState<WaveLanguageId>("en");
  const current =
    WAVE_LANGUAGES.find((item) => item.id === (value ?? remembered)) ??
    WAVE_LANGUAGES[0];
  const shown = locked ? null : value;

  return (
    <>
      <WaveChip
        selected={shown === null}
        pillId={pillId}
        onClick={() => {
          if (!locked) onChange(null);
        }}
        className="min-w-[48px] px-[13px]"
      >
        {t("wave_config.all_languages")}
      </WaveChip>
      <DropdownMenu
        open={open && !locked}
        onOpenChange={(next) => setOpen(next && !locked)}
        items={WAVE_LANGUAGES.map((item) => ({
          id: item.id,
          label: item.name,
          icon: <Emoji name={item.flag} width={13} />,
          active: item.id === value,
          onClick: () => {
            setRemembered(item.id);
            onChange(item.id);
          },
        }))}
        trigger={
          <WaveChip
            selected={shown !== null}
            disabled={locked}
            pillId={pillId}
            aria-label={current.name}
            aria-haspopup="menu"
            aria-expanded={open}
            className="w-[59px] px-0 transition-opacity disabled:pointer-events-none disabled:opacity-40"
          >
            <span className="flex items-center gap-[7px]">
              <Emoji name={current.flag} width={15} />
              <motion.span
                className="flex"
                animate={{ rotate: open && !locked ? 180 : 0 }}
                transition={WAVE_EASE}
              >
                <DownLine size={14.5} />
              </motion.span>
            </span>
          </WaveChip>
        }
      />
    </>
  );
}
