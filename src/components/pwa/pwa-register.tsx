"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { isEmbeddedInIframe, isStandalonePwa } from "@/lib/utils/iframe";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaRegister() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    if (isEmbeddedInIframe() || isStandalonePwa()) return;

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  useEffect(() => {
    if (!deferredPrompt || dismissed) return;

    const timer = window.setTimeout(() => {
      setDismissed(true);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [deferredPrompt, dismissed]);

  if (!deferredPrompt || dismissed) return null;

  const handleInstall = async () => {
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
    } else {
      setDismissed(true);
    }
  };

  return (
    <div
      suppressHydrationWarning
      className="no-print fixed bottom-20 left-4 right-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-[#b9d9f3] bg-[#eff6fc]/95 p-3 shadow-md backdrop-blur dark:border-[#297bbf]/40 dark:bg-zinc-900/95 md:bottom-5 md:left-auto md:right-5"
    >
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#297bbf] text-white">
          <Download className="h-4 w-4" />
        </div>
        <div className="text-xs">
          <p className="font-semibold text-slate-900 dark:text-zinc-100">
            Pasang Aplikasi JURNAL
          </p>
          <p className="text-slate-600 dark:text-zinc-400">
            Akses lebih cepat & mendukung draft offline
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={handleInstall}
          className="min-h-[36px] rounded-lg bg-[#297bbf] px-3 text-xs font-medium text-white hover:bg-[#21649c]"
        >
          Pasang
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#297bbf] hover:bg-[#e0effb] dark:text-[#60a5fa] dark:hover:bg-zinc-800"
          aria-label="Tutup"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
