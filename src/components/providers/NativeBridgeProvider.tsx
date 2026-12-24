"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isNativeMobile } from "@/lib/mobile/capacitorBridge";
import { useLightboxStore } from "@/store/useLightboxStore";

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
        await StatusBar.setBackgroundColor({ color: "#0f172a" }).catch(() => {});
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
          // 1. Close fullscreen image lightbox first if open
          const lightbox = useLightboxStore.getState();
          if (lightbox.isOpen) {
            lightbox.closeLightbox();
            return;
          }

          // 2. Give open modals/drawers first chance to close without navigating
          const modalBackEvent = new CustomEvent("rhockstar:back", { cancelable: true });
          const notCanceled = window.dispatchEvent(modalBackEvent);
          if (!notCanceled) {
            return;
          }

          const pathname = window.location.pathname;

          // 3. On home feed (or auth entry pages), minimize the app instead of popping back to /login
          if (pathname === "/feed" || pathname === "/" || pathname === "/login" || pathname === "/register") {
            void App.minimizeApp().catch(() => {
              void App.exitApp();
            });
            return;
          }

          // 4. Navigate back through in-app history, or return to /feed from root tabs
          if (canGoBack && window.history.length > 1) {
            window.history.back();
          } else {
            router.replace("/feed");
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
