import { HashRouter } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import {
  ToastProvider,
  AppleEmojiProvider,
  RootErrorBoundary,
  GlobalTooltip,
  WindowAnimationContainer,
  OverlayScrollbar,
} from "@/shared/ui";
import { useEffect } from "react";
import { useAppIconSync, useHiddenStore } from "@/features/player";
import { I18nProvider } from "@/languages";
import { AuthLock, useAuthStore } from "@/features/auth";
import { CoverSwRegistrar } from "@/features/covers";
import { useRealtimeSync } from "@/shared/realtime";
import { NotificationToastBridge } from "@/features/notifications";
import { ShareModal, ShareToastBridge } from "@/features/share";
import { useDiscordLinkWarmup } from "@/features/discord";
import { AppRoutes } from "./routes";
import DeeplinkHandler from "./DeeplinkHandler";
import { ConnectionIssueModal } from "@/features/connectivity";
import { HumanCheckNotice } from "@/features/human-check";
import { useThemeCustomizationSync } from "@/features/settings";
import "./globals.css";

function AppIconSync() {
  useAppIconSync();
  return null;
}

function HiddenSync() {
  const userId = useAuthStore((state) =>
    state.status === "authenticated" ? (state.user?.id ?? null) : null,
  );
  useEffect(() => {
    void useHiddenStore
      .getState()
      .sync(userId)
      .catch(() => undefined);
  }, [userId]);
  return null;
}

function RealtimeSync() {
  useRealtimeSync();
  return null;
}

function ThemeSync() {
  useThemeCustomizationSync();
  return null;
}

function DiscordLinkWarmup() {
  useDiscordLinkWarmup();
  return null;
}

export default function App() {
  return (
    <HashRouter>
      <CoverSwRegistrar />
      <ThemeProvider
        attribute="data-theme"
        defaultTheme="system"
        enableSystem={true}
        disableTransitionOnChange
      >
        <GlobalTooltip />
        <ThemeSync />
        <AppIconSync />
        <HiddenSync />
        <DiscordLinkWarmup />
        <AppleEmojiProvider>
          <I18nProvider>
            <ToastProvider>
              <RealtimeSync />
              <OverlayScrollbar />
              <NotificationToastBridge />
              <ShareToastBridge />
              <ShareModal />
              <RootErrorBoundary>
                <WindowAnimationContainer>
                  <DeeplinkHandler />
                  <ConnectionIssueModal />
                  <HumanCheckNotice />
                  <AuthLock>
                    <AppRoutes />
                  </AuthLock>
                </WindowAnimationContainer>
              </RootErrorBoundary>
            </ToastProvider>
          </I18nProvider>
        </AppleEmojiProvider>
      </ThemeProvider>
    </HashRouter>
  );
}
