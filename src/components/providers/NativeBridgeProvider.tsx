"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isNativeMobile } from "@/lib/mobile/capacitorBridge";

export default function NativeBridgeProvider() {
  const router = useRouter();

  useEffect(() => {
    if (!isNativeMobile()) return;

    let removeAppUrlListener: (() => void) | undefined;
    let removeBackListener: (() => void) | undefined;

    const setupNative = async () => {
      try {
        const [{ App }, { StatusBar, Style }, { SplashScreen }] = await Promise.all([
          import("@capacitor/app"),
          import("@capacitor/status-bar"),
          import("@capacitor/splash-screen"),
        ]);

        await StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
        await StatusBar.setBackgroundColor({ color: "#000b29" }).catch(() => {});
        await SplashScreen.hide().catch(() => {});

        const urlHandle = await App.addListener("appUrlOpen", (event) => {
          if (!event?.url) return;
          try {
            const parsed = new URL(event.url);
            const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
            if (path && path !== "/") {
              router.push(path);
            }
          } catch {
            // Ignore malformed deep-link URLs
          }
        });
        removeAppUrlListener = () => {
          void urlHandle.remove();
        };

        const backHandle = await App.addListener("backButton", ({ canGoBack }) => {
          if (canGoBack && window.history.length > 1) {
            window.history.back();
          } else {
            void App.exitApp();
          }
        });
        removeBackListener = () => {
          void backHandle.remove();
        };
      } catch (err) {
        console.warn("NativeBridgeProvider init warning:", err);
      }
    };

    void setupNative();

    return () => {
      removeAppUrlListener?.();
      removeBackListener?.();
    };
  }, [router]);

  return null;
}
