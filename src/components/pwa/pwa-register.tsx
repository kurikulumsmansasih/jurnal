"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, X } from "lucide-react";
import { isEmbeddedInIframe, isStandalonePwa } from "@/lib/utils/iframe";

const emptySubscribe = () => () => {};

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "jurnal_pwa_dismissed_until";
const INSTALLED_KEY = "jurnal_pwa_installed";
const DISMISS_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 hari

function shouldSuppressPrompt(): boolean {
  if (typeof window === "undefined") return true;
  try {
    if (window.localStorage.getItem(INSTALLED_KEY) === "1") return true;
    const raw = window.localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const until = Number(raw);
    return Number.isFinite(until) && Date.now() < until;
  } catch {
    return false;
  }
}

function markDismissed(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      DISMISS_KEY,
      String(Date.now() + DISMISS_TTL_MS)
    );
  } catch {
    // Abaikan jika storage diblokir
  }
}

function markInstalled(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INSTALLED_KEY, "1");
  } catch {
    // Abaikan jika storage diblokir
  }
}

function detectIosSafari(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
  return isIos && isSafari;
}

export function PwaRegister() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const showIosHint = useSyncExternalStore(
    emptySubscribe,
    () =>
      !isEmbeddedInIframe() &&
      !isStandalonePwa() &&
      !shouldSuppressPrompt() &&
      detectIosSafari(),
    () => false
  );

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    if (isEmbeddedInIframe() || isStandalonePwa() || shouldSuppressPrompt()) {
      return;
    }

    const onBeforeInstall = (e: Event) => {
      if (shouldSuppressPrompt()) return;
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      markInstalled();
      setDeferredPrompt(null);
      setDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if ((!deferredPrompt && !showIosHint) || dismissed) return null;

  const handleClose = () => {
    markDismissed();
    setDismissed(true);
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      markInstalled();
      setDeferredPrompt(null);
    } else {
      markDismissed();
      setDismissed(true);
    }
  };

  return (
    <div
      suppressHydrationWarning
      className="no-print fixed bottom-3 left-3 right-3 z-40 mx-auto flex max-w-md items-center justify-between gap-2.5 rounded-xl border border-[#b9d9f3] bg-[#eff6fc]/95 p-3 shadow-md backdrop-blur dark:border-[#297bbf]/40 dark:bg-zinc-900/95 md:bottom-5 md:left-auto md:right-5"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#297bbf] text-white">
          {showIosHint && !deferredPrompt ? (
            <Share className="h-4 w-4" />
          ) : (
            <Download className="h-4 w-4" />
          )}
        </div>
        <div className="min-w-0 text-xs">
          <p className="truncate font-semibold text-slate-900 dark:text-zinc-100">
            Pasang Aplikasi (Install PWA)
          </p>
          {showIosHint && !deferredPrompt ? (
            <p className="text-[11px] leading-snug text-slate-600 dark:text-zinc-400">
              Ketuk <strong>Bagikan</strong> →{" "}
              <strong>Tambahkan ke Layar Utama</strong>
            </p>
          ) : (
            <p className="truncate text-[11px] text-slate-600 dark:text-zinc-400">
              Sesi login lebih awet &amp; kamera QR stabil
            </p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            className="min-h-[36px] rounded-lg bg-[#297bbf] px-3 text-xs font-medium text-white hover:bg-[#21649c]"
          >
            Pasang
          </button>
        )}
        <button
          type="button"
          onClick={handleClose}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#297bbf] hover:bg-[#e0effb] dark:text-[#60a5fa] dark:hover:bg-zinc-800"
          aria-label="Tutup"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
