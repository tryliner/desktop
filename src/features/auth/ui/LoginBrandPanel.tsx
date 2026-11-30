import { MenuSelect } from "@/shared/ui";
import { useTranslation, LOCALE_OPTIONS } from "@/languages";
import logo from "@/assets/logo.svg";
import { DitheredLinerArt } from "./DitheredLinerArt";

export function LoginBrandPanel() {
  const { locale, setLocale, t } = useTranslation();

  return (
    <aside className="relative hidden h-full flex-col justify-between overflow-hidden p-[28px] md:flex">
      <DitheredLinerArt />

      <div className="relative z-10 flex items-center">
        <img
          src={logo}
          alt="Liner"
          width={45}
          height={35}
          draggable={false}
          className="theme-logo h-[24px] w-auto object-contain select-none"
        />
      </div>

      <div className="relative z-10 w-fit">
        <MenuSelect
          options={LOCALE_OPTIONS}
          value={locale}
          onChange={setLocale}
          side="top"
          align="start"
          className="min-w-[132px] bg-bg-panel/90 backdrop-blur-2xl hover:bg-bg-panel"
          aria-label={t("login.select_language")}
        />
      </div>
    </aside>
  );
}

export default LoginBrandPanel;
