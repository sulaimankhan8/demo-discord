"use client";

// Android's Back button (docs/15). Without this, Capacitor let Android close the whole app,
// even with a panel open. Now Back closes the top panel first, then goes back a page, and on
// the first page puts the app in the background instead of closing it.

import { useEffect, useRef } from "react";

/** Close functions of the open panels, newest last. */
const stack: { close: () => void }[] = [];
let installed = false;

/** Listens for the Back button once, in the phone apps only. */
export async function installBackButton(): Promise<void> {
  if (installed) return;
  const cap = (globalThis as { Capacitor?: { getPlatform?: () => string } }).Capacitor;
  if (cap?.getPlatform?.() !== "android") return;
  installed = true;
  const { App } = await import("@capacitor/app");
  await App.addListener("backButton", ({ canGoBack }) => {
    const top = stack.pop();
    if (top) top.close();
    else if (canGoBack) window.history.back();
    else void App.minimizeApp();
  });
}

/** While `open`, Android's Back button calls `onClose` instead of leaving the page. */
export function useBackClose(open: boolean, onClose: () => void): void {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const entry = { close: () => latest.current() };
    stack.push(entry);
    return () => {
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [open]);
}
