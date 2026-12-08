import { HashRouter } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import {
  ToastProvider,
  AppleEmojiProvider,
  GlobalTooltip,
  WindowAnimationContainer,
  OverlayScrollbar,
} from "@/shared/ui";
import { useWindowDrag } from "@/shared/hooks";
import { useEffect } from "react";
import { useAppIconSync, useHiddenStore } from "@/features/player";
import { I18nProvider } from "@/languages";
import { useAuthStore } from "@/features/auth";
import AuthLock from "./AuthLock";
import RootErrorBoundary from "./RootErrorBoundary";
import { CoverSwRegistrar } from "./CoverSwRegistrar";
import { useRealtimeSync } from "./useRealtimeSync";
import { NotificationToastBridge } from "@/features/notifications";
import { ShareModal, ShareToastBridge } from "@/features/share";
import { useTouchBarSync } from "@/features/touchbar";
import { useOverlaySync } from "@/features/overlay";
import { useDiscordLinkWarmup, useDiscordSync } from "@/features/discord";
import { AppRoutes } from "./routes";
import DeeplinkHandler from "./DeeplinkHandler";
import EnvironmentWarning from "./EnvironmentWarning";
import { ConnectionIssueModal } from "@/features/connectivity";
import { ImportToastBridge, useModalStore } from "@/features/library";
import { HumanCheckNotice } from "@/features/human-check";
import { useThemeCustomizationSync } from "@/features/settings";
import "./globals.css";

const toastBridges = [ImportToastBridge];

const isSettingsOpen = () => Boolean(useModalStore.getState().settingsOpen);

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

function TouchBarSync() {
  useTouchBarSync();
  return null;
}

function OverlaySync() {
  useOverlaySync();
  return null;
}

function DiscordSync() {
  useDiscordSync();
  useDiscordLinkWarmup();
  return null;
}

export default function App() {
  useWindowDrag();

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
        <TouchBarSync />
        <OverlaySync />
        <DiscordSync />
        <AppleEmojiProvider>
          <I18nProvider>
            <ToastProvider bridges={toastBridges} isInSettings={isSettingsOpen}>
              <RealtimeSync />
              <OverlayScrollbar />
              <NotificationToastBridge />
              <ShareToastBridge />
              <ShareModal />
              <RootErrorBoundary>
                <WindowAnimationContainer>
                  <DeeplinkHandler />
                  <EnvironmentWarning />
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
