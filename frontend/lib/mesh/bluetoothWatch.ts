// Brings the mesh back by itself after "Bluetooth is off" (docs/13).
//
// When the mesh fails to start because Bluetooth is off, nothing on the native side is running
// any more, so before this the error stayed on screen even after Bluetooth came back on (and the
// "Turn on Bluetooth" button did nothing, because Android shows no dialog when it's already on).
// This watches for Bluetooth coming back in two ways and restarts the mesh:
//   - the native "bluetoothState" event (Android builds that have it), and
//   - a re-check whenever the app comes back to the front, since the user may have turned
//     Bluetooth on in quick settings or Settings (works on every platform and older builds).

import type { PluginListenerHandle } from "@capacitor/core";
import type { BleMeshPlugin } from "./transports/BleLinkTransport";

type VisibilityDoc = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;

export interface BluetoothWatchOptions {
  plugin: Pick<BleMeshPlugin, "addListener" | "getState">;
  /** True while the mesh is stuck in the "Bluetooth is off" error. */
  isWaitingForBluetooth: () => boolean;
  /** Starts the mesh again. */
  restart: () => Promise<void>;
  /** The page's document by default; there is none outside a browser. */
  doc?: VisibilityDoc | null;
}

export interface BluetoothWatch {
  /**
   * Restarts the mesh if it's waiting for Bluetooth and Bluetooth is on now. Pass knownOn when
   * the caller already knows it's on (e.g. the user just said yes to the dialog).
   */
  check(knownOn?: boolean): Promise<void>;
  stop(): void;
}

export function watchBluetooth(opts: BluetoothWatchOptions): BluetoothWatch {
  const doc = opts.doc === undefined ? (typeof document === "undefined" ? null : document) : opts.doc;
  let stopped = false;
  let busy = false;
  let handle: PluginListenerHandle | null = null;

  async function check(knownOn = false): Promise<void> {
    if (stopped || busy || !opts.isWaitingForBluetooth()) return;
    busy = true;
    try {
      if (!knownOn) {
        const state = await opts.plugin.getState().catch(() => null);
        if (!state?.bluetoothOn) return;
      }
      if (stopped || !opts.isWaitingForBluetooth()) return;
      await opts.restart();
    } finally {
      busy = false;
    }
  }

  const onVisibility = () => {
    if (doc?.visibilityState === "visible") void check();
  };
  doc?.addEventListener("visibilitychange", onVisibility);

  // Builds without the event just never call this; the visibility re-check still works.
  void Promise.resolve()
    .then(() =>
      opts.plugin.addListener("bluetoothState", (e) => {
        if (e?.on) void check(true);
      }),
    )
    .then((h) => {
      if (stopped) void h.remove().catch(() => {});
      else handle = h;
    })
    .catch(() => {});

  return {
    check,
    stop() {
      stopped = true;
      doc?.removeEventListener("visibilitychange", onVisibility);
      void handle?.remove().catch(() => {});
      handle = null;
    },
  };
}
