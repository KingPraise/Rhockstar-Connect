"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isNativeMobile } from "@/lib/mobile/capacitorBridge";
import { useLightboxStore } from "@/store/useLightboxStore";
import { useAuthStore } from "@/store/useAuthStore";
import { WifiOff } from "lucide-react";

export default function NativeBridgeProvider() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, profile, isLoading } = useAuthStore();
  const [isOffline, setIsOffline] = useState(false);

  // Skip the marketing landing page inside the native app
  useEffect(() => {
    if (!isNativeMobile() || pathname !== "/") return;
    if (user || profile) {
      router.replace("/feed");
    } else if (!isLoading) {
      router.replace("/login");
    }
  }, [pathname, user, profile, isLoading, router]);

  useEffect(() => {
    if (!isNativeMobile()) return;

    let removeAppUrlListener: (() => void) | undefined;
    let removeBackListener: (() => void) | undefined;
    let removeNetworkListener: (() => void) | undefined;

    const setupNative = async () => {
      try {
        const [{ App }, { StatusBar, Style }, { SplashScreen }, { Network }] = await Promise.all([
          import("@capacitor/app"),
          import("@capacitor/status-bar"),
          import("@capacitor/splash-screen"),
          import("@capacitor/network"),
        ]);

        await StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
        await StatusBar.setBackgroundColor({ color: "#0f172a" }).catch(() => {});
        await SplashScreen.hide().catch(() => {});

        const status = await Network.getStatus().catch(() => ({ connected: true }));
        setIsOffline(!status.connected);

        const netHandle = await Network.addListener("networkStatusChange", (nextStatus) => {
          setIsOffline(!nextStatus.connected);
        });
        removeNetworkListener = () => {
          void netHandle.remove();
        };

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

          const currentPath = window.location.pathname;

          // 3. On home feed (or auth entry pages), minimize the app instead of popping back to /login
          if (currentPath === "/feed" || currentPath === "/" || currentPath === "/login" || currentPath === "/register") {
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
      removeNetworkListener?.();
    };
  }, [router]);

  if (!isOffline) return null;

  return (
    <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[110] pointer-events-none px-3 w-full max-w-xs">
      <div className="bg-slate-900/95 border border-amber-500/40 text-amber-200 text-xs font-bold px-3.5 py-2 rounded-full shadow-2xl backdrop-blur-md flex items-center justify-center gap-2">
        <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span>Offline — showing cached content</span>
      </div>
    </div>
  );
}
