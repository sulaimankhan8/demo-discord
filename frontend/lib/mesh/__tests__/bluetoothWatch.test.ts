import { describe, expect, it, vi } from "vitest";
import { watchBluetooth, type BluetoothWatchOptions } from "../bluetoothWatch";
import type { BleMeshState } from "../transports/BleLinkTransport";

function fakeDoc() {
  const handlers = new Set<() => void>();
  return {
    visibilityState: "hidden" as DocumentVisibilityState,
    addEventListener: (_: string, h: () => void) => handlers.add(h),
    removeEventListener: (_: string, h: () => void) => handlers.delete(h),
    show() {
      this.visibilityState = "visible";
      for (const h of handlers) h();
    },
    get listeners() {
      return handlers.size;
    },
  };
}

function setup(opts: { bluetoothOn: boolean; waiting?: boolean }) {
  let btListener: ((e: { on: boolean }) => void) | null = null;
  const removed = vi.fn(async () => {});
  const plugin = {
    getState: vi.fn(async () => ({ bluetoothOn: opts.bluetoothOn }) as BleMeshState),
    addListener: vi.fn(async (_event: string, cb: (e: { on: boolean }) => void) => {
      btListener = cb;
      return { remove: removed };
    }),
  };
  let waiting = opts.waiting ?? true;
  const restart = vi.fn(async () => {
    waiting = false;
  });
  const doc = fakeDoc();
  const watch = watchBluetooth({
    plugin: plugin as unknown as BluetoothWatchOptions["plugin"],
    isWaitingForBluetooth: () => waiting,
    restart,
    doc: doc as unknown as BluetoothWatchOptions["doc"],
  });
  const flush = () => new Promise((r) => setTimeout(r, 0));
  return { watch, plugin, restart, doc, removed, flush, emit: (on: boolean) => btListener?.({ on }) };
}

describe("watchBluetooth (docs/13)", () => {
  it("restarts when the native side says Bluetooth turned on", async () => {
    const t = setup({ bluetoothOn: false });
    await t.flush();
    t.emit(true);
    await t.flush();
    expect(t.restart).toHaveBeenCalledTimes(1);
  });

  it("ignores Bluetooth turning off", async () => {
    const t = setup({ bluetoothOn: false });
    await t.flush();
    t.emit(false);
    await t.flush();
    expect(t.restart).not.toHaveBeenCalled();
  });

  it("re-checks when the app comes back to the front, and restarts only if Bluetooth is on", async () => {
    const off = setup({ bluetoothOn: false });
    off.doc.show();
    await off.flush();
    expect(off.plugin.getState).toHaveBeenCalled();
    expect(off.restart).not.toHaveBeenCalled();

    const on = setup({ bluetoothOn: true });
    on.doc.show();
    await on.flush();
    expect(on.restart).toHaveBeenCalledTimes(1);
  });

  it("does nothing when the mesh isn't stuck on 'Bluetooth is off'", async () => {
    const t = setup({ bluetoothOn: true, waiting: false });
    await t.flush();
    t.emit(true);
    t.doc.show();
    await t.watch.check(true);
    expect(t.restart).not.toHaveBeenCalled();
  });

  it("check(true) restarts without asking the native side (the user said yes to the dialog)", async () => {
    const t = setup({ bluetoothOn: false });
    await t.watch.check(true);
    expect(t.plugin.getState).not.toHaveBeenCalled();
    expect(t.restart).toHaveBeenCalledTimes(1);
  });

  it("check() asks the native side when there's no answer (iOS, desktop, older builds)", async () => {
    const t = setup({ bluetoothOn: true });
    await t.watch.check();
    expect(t.plugin.getState).toHaveBeenCalledTimes(1);
    expect(t.restart).toHaveBeenCalledTimes(1);
  });

  it("restarts once when the event and the resume check arrive together", async () => {
    const t = setup({ bluetoothOn: true });
    await t.flush();
    t.emit(true);
    t.doc.show();
    await t.flush();
    expect(t.restart).toHaveBeenCalledTimes(1);
  });

  it("stop() removes both listeners and ignores later events", async () => {
    const t = setup({ bluetoothOn: true });
    await t.flush();
    t.watch.stop();
    expect(t.doc.listeners).toBe(0);
    expect(t.removed).toHaveBeenCalled();
    t.emit(true);
    await t.watch.check(true);
    expect(t.restart).not.toHaveBeenCalled();
  });

  it("keeps working on builds whose plugin has no bluetoothState event", async () => {
    const doc = fakeDoc();
    const restart = vi.fn(async () => {});
    watchBluetooth({
      plugin: {
        getState: async () => ({ bluetoothOn: true }) as BleMeshState,
        addListener: () => Promise.reject(new Error("not implemented")),
      } as unknown as BluetoothWatchOptions["plugin"],
      isWaitingForBluetooth: () => true,
      restart,
      doc: doc as unknown as BluetoothWatchOptions["doc"],
    });
    doc.show();
    await new Promise((r) => setTimeout(r, 0));
    expect(restart).toHaveBeenCalledTimes(1);
  });
});
