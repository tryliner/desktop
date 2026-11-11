import { createRoot } from "react-dom/client";
import { ThemeProvider } from "next-themes";
import { HashRouter } from "react-router-dom";
import { I18nProvider } from "@/languages";
import { ToastProvider } from "@/shared/ui";
import ProfileModal from "../ui/ProfileModal";
import { ProfileLab } from "./ProfileLab";
import "@/app/globals.css";

const params = new URLSearchParams(window.location.search);
const lang = params.get("lang");
if (lang) {
  try {
    localStorage.setItem("liner_locale", lang);
  } catch {
    document.documentElement.lang = lang;
  }
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <HashRouter>
      <ThemeProvider attribute="data-theme" defaultTheme="dark">
        <I18nProvider>
          <ToastProvider>
            {params.get("view") === "modal" ? (
              <div className="h-screen w-screen bg-[#101012]">
                <ProfileModal
                  open
                  onClose={() => undefined}
                  profileRef="local"
                />
              </div>
            ) : (
              <ProfileLab />
            )}
          </ToastProvider>
        </I18nProvider>
      </ThemeProvider>
    </HashRouter>,
  );
}
