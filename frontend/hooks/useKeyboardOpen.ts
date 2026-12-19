"use client";

// True while the phone's on-screen keyboard is open. The app's window shrinks to make room for
// it (800 → 501 px on the test phone), so a big drop from the tallest height seen at this width
// means "keyboard". Used to hide the bottom tab bar while typing, which otherwise rode up on top
// of the keyboard and covered the message box.

import { useSyncExternalStore } from "react";

/** A shrink bigger than this is the keyboard, not a browser bar or a rounding change. */
const KEYBOARD_MIN_PX = 150;

/** Tallest window height seen per width (so turning the phone doesn't count as a keyboard). */
const tallest = new Map<number, number>();

function measure(): boolean {
  if (typeof window === "undefined") return false;
  const width = window.innerWidth;
  const height = window.visualViewport?.height ?? window.innerHeight;
  const max = Math.max(tallest.get(width) ?? 0, height);
  tallest.set(width, max);
  return max - height > KEYBOARD_MIN_PX;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("resize", onChange);
  window.visualViewport?.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("resize", onChange);
    window.visualViewport?.removeEventListener("resize", onChange);
  };
}

export function useKeyboardOpen(): boolean {
  return useSyncExternalStore(subscribe, measure, () => false);
}
