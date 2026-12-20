"use client";

import { useSyncExternalStore } from "react";

export function isEmbeddedInIframe(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean(nav.standalone)
  );
}

const emptySubscribe = () => () => {};

export function useIframeMode(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => isEmbeddedInIframe(),
    () => false
  );
}
