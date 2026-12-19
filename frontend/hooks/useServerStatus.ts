"use client";

// Whether the chat server can be reached right now (docs/15). Before this, the app said
// "ONLINE" and "SFU & Stream Connected" all the time, even with the server down.

import { useSyncExternalStore } from "react";
import { getSocket } from "@/lib/socket";

export type ServerStatus = "connecting" | "online" | "offline";

/** Waiting this long for a first connection counts as "can't reach the server". */
const FIRST_CONNECT_MS = 5000;

let status: ServerStatus = "connecting";
let watching = false;
const listeners = new Set<() => void>();

function set(next: ServerStatus): void {
  if (next === status) return;
  status = next;
  for (const l of listeners) l();
}

/** Listens to the shared socket once; it reconnects by itself and these keep the status current. */
function watch(): void {
  if (watching) return;
  watching = true;
  const socket = getSocket();
  if (socket.connected) status = "online";
  socket.on("connect", () => set("online"));
  socket.on("disconnect", () => set("offline"));
  socket.on("connect_error", () => set("offline"));
  setTimeout(() => {
    if (!socket.connected) set("offline");
  }, FIRST_CONNECT_MS);
}

function subscribe(listener: () => void): () => void {
  watch();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const noSubscribe = () => () => {};

/**
 * "online", "connecting" or "offline" for the chat server. Pass enabled = false on pages that
 * don't use the server (the offline mesh), so they don't open a connection just for this.
 */
export function useServerStatus(enabled = true): ServerStatus {
  return useSyncExternalStore(
    enabled ? subscribe : noSubscribe,
    () => (enabled ? status : "offline"),
    () => "connecting",
  );
}

export const SERVER_STATUS_LABEL: Record<ServerStatus, string> = {
  online: "Online",
  connecting: "Connecting…",
  offline: "Can't reach server",
};

/** For the narrow phone header. */
export const SERVER_STATUS_SHORT: Record<ServerStatus, string> = {
  online: "ONLINE",
  connecting: "CONNECTING…",
  offline: "NO SERVER",
};
