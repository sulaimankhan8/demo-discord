// One mesh session per page, exposed as an external store for useSyncExternalStore.
// Only the /mesh page uses this. It never touches Socket.IO, mediasoup, or localStorage.user
// (it only reads the username to suggest a nickname).

import { isDesktopApp } from "../desktop";
import {
  NAME_COOLDOWN_MS,
  NAME_GRACE_MS,
  loadProfile,
  offlineUser,
  renameProfile,
  type Profile,
  type RenameResult,
} from "../profile";
import { watchBluetooth, type BluetoothWatch } from "./bluetoothWatch";
import { loadIdentityStatus } from "./identity";
import {
  IDLE_SNAPSHOT,
  MeshService,
  type CreateChannelOptions,
  type JoinResult,
  type MeshSnapshot,
} from "./MeshService";
import { cleanNickname } from "./payloads";
import { LINKS_FOR, PowerController, readWebBattery } from "./power";
import { IdbMeshStore, MemoryMeshStore, type MeshStore } from "./store";
import type { BleLinkTransport as BleTransport } from "./transports/BleLinkTransport";
import { KeyVault, SealedMeshStore } from "./vault";
import { BridgeLinkTransport, bridgeUrlFrom } from "./transports/BridgeLinkTransport";
import { CompositeTransport } from "./transports/CompositeTransport";
import { DevLinkTransport } from "./transports/DevLinkTransport";
import type { LinkTransport } from "./transports/LinkTransport";

export type MeshMode = "sim" | "ble";

export interface MeshSessionState extends MeshSnapshot {
  mode: MeshMode | null;
  /** Position in the simulated chain (sim mode only). null = linked to every tab. */
  simPosition: number | null;
  /** This build knows a bridge server address. */
  bridgeAvailable: boolean;
  /** The user hasn't turned the bridge off. */
  bridgeEnabled: boolean;
  /**
   * Limits on changing my name (app only; the simulator's per-tab names are free). Renames are
   * free until graceUntil, then allowed again from lockedUntil on (docs/14).
   */
  nameRules: { graceUntil: number; lockedUntil: number } | null;
  /**
   * Something the user should know about this phone's mesh keys, shown until dismissed: the old
   * identity couldn't be unlocked (so this phone is someone new), or the secure key store was
   * reset (docs/15). Usually after restoring the app from a backup.
   */
  identityNotice: string | null;
}

/** What a rename did. On "cooldown", nextAt says when it's allowed again. */
export type MeshRenameResult = Exclude<RenameResult, { ok: true }> | { ok: true };

const IDLE: MeshSessionState = {
  ...IDLE_SNAPSHOT,
  mode: null,
  simPosition: null,
  bridgeAvailable: false,
  bridgeEnabled: false,
  nameRules: null,
  identityNotice: null,
};

/** Where the identity notice is kept until the user dismisses it (cleared by a wipe too). */
const IDENTITY_NOTICE_KEY = "mesh:identity-notice";

// Simulated phones keep their identity per tab (sessionStorage) so every tab is a different
// "phone". The real app keeps it in localStorage.
const KEYS = {
  sim: { identity: "mesh:sim:identity", nickname: "mesh:sim:nickname", seq: "mesh:sim:seq", bridge: "mesh:sim:bridge" },
  ble: { identity: "mesh:identity", nickname: "mesh:nickname", seq: "mesh:seq", bridge: "mesh:bridge" },
} as const;

/**
 * The internet bridge lives on the backend at /mesh-bridge (docs/10 C5). Override with
 * NEXT_PUBLIC_MESH_BRIDGE_URL; otherwise it's derived from the backend URL. Only the address is
 * read here: the mesh never uses the Socket.IO client.
 */
function bridgeUrl(): string | null {
  const explicit = process.env.NEXT_PUBLIC_MESH_BRIDGE_URL;
  if (explicit) return explicit;
  const backend = process.env.NEXT_PUBLIC_SOCKET_URL;
  return backend ? bridgeUrlFrom(backend) : null;
}

function bridgeEnabledFor(m: MeshMode): boolean {
  return safeGet(storageFor(m), KEYS[m].bridge) !== "off";
}
const SIM_ENABLED_KEY = "mesh:sim:enabled";
const SIM_POSITION_KEY = "mesh:sim:position";

let service: MeshService | null = null;
let store: MeshStore | null = null;
let bleTransport: BleTransport | null = null;
let power: PowerController | null = null;
let simTransport: DevLinkTransport | null = null;
/** Restarts the mesh once Bluetooth is back on after "Bluetooth is off" (docs/13). */
let bluetoothWatch: BluetoothWatch | null = null;
let unsubscribe: (() => void) | null = null;
let mode: MeshMode | null = null;
let state: MeshSessionState = IDLE;
/** The device profile while the app mesh runs, read once at start and after renames. */
let profile: Profile | null = null;
/** Bumped on every start/stop, so a start that is still loading can tell it was cancelled. */
let generation = 0;
const listeners = new Set<() => void>();

function storageFor(m: MeshMode): Storage {
  return m === "sim" ? sessionStorage : localStorage;
}

function safeGet(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage: Storage, key: string, value: string | null): void {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  } catch {
    // Storage blocked: the setting just won't be remembered.
  }
}

function update(snapshot: MeshSnapshot): void {
  state = {
    ...snapshot,
    mode,
    simPosition: simTransport?.getPosition() ?? null,
    bridgeAvailable: !!bridgeUrl(),
    bridgeEnabled: mode ? bridgeEnabledFor(mode) : false,
    nameRules:
      mode === "ble" && profile
        ? {
            graceUntil: profile.createdAt + NAME_GRACE_MS,
            lockedUntil: (profile.nameChangedAt ?? profile.createdAt) + NAME_COOLDOWN_MS,
          }
        : null,
    identityNotice: mode === "ble" ? safeGet(localStorage, IDENTITY_NOTICE_KEY) : null,
  };
  for (const l of listeners) l();
}

/* ---------------- store API ---------------- */

export function subscribeMesh(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getMeshState(): MeshSessionState {
  return state;
}

export function getServerMeshState(): MeshSessionState {
  return IDLE;
}

/* ---------------- environment ---------------- */

/** True inside the phone apps (Capacitor) or the desktop app (Wails): real Bluetooth is available. */
export function isNativeApp(): boolean {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return cap?.isNativePlatform?.() === true || isDesktopApp();
}

export function isSimRemembered(): boolean {
  return safeGet(sessionStorage, SIM_ENABLED_KEY) === "1";
}

/* ---------------- actions ---------------- */

export async function startMesh(nextMode: MeshMode): Promise<void> {
  if (service) return;
  const gen = ++generation;
  mode = nextMode;

  let transport: LinkTransport;
  if (nextMode === "ble") {
    update({ ...IDLE_SNAPSHOT, status: "starting" });
    // Loaded only in the app, and only when the mesh starts.
    const { BleLinkTransport, getBleMeshPlugin } = await import("./transports/BleLinkTransport");
    if (gen !== generation) return; // stopped while loading
    bleTransport = new BleLinkTransport();
    transport = bleTransport;
    bluetoothWatch = watchBluetooth({
      plugin: getBleMeshPlugin(),
      isWaitingForBluetooth,
      restart: restartMesh,
    });
  } else {
    safeSet(sessionStorage, SIM_ENABLED_KEY, "1");
    const savedPos = safeGet(sessionStorage, SIM_POSITION_KEY);
    const position = savedPos !== null && savedPos !== "" && !Number.isNaN(Number(savedPos)) ? Number(savedPos) : null;
    simTransport = new DevLinkTransport(position);
    transport = simTransport;
  }

  const storage = storageFor(nextMode);
  const keys = KEYS[nextMode];
  profile = nextMode === "ble" ? loadProfile() : null;
  // In the app, seal secrets with the Keystore/Keychain storage key (C7). Builds whose plugin
  // doesn't have it yet keep working unsealed, as before.
  const keyInfo = bleTransport ? await bleTransport.storageKeyInfo() : null;
  if (gen !== generation) return;
  const vault = keyInfo ? new KeyVault(keyInfo.key) : null;
  const { identity, lostOld } = loadIdentityStatus(storage, keys.identity, vault);
  if (nextMode === "ble") {
    const tag = identity.fingerprint.slice(0, 4);
    if (lostOld) {
      safeSet(
        localStorage,
        IDENTITY_NOTICE_KEY,
        `This phone couldn't unlock its old mesh identity, so it's someone new on the mesh now (#${tag}). ` +
          "People and channels that knew the old one won't recognise this phone. This usually happens after " +
          "restoring the app from a backup or moving to a new phone.",
      );
    } else if (keyInfo?.reset) {
      safeSet(
        localStorage,
        IDENTITY_NOTICE_KEY,
        "This phone's secure key store was reset, usually after the app was restored from a backup. " +
          "Messages and channel keys locked with the old key can't be opened any more. Your keys are locked " +
          "again from now on.",
      );
    }
  }
  const url = bridgeUrl();
  const bridge =
    url && bridgeEnabledFor(nextMode) ? new BridgeLinkTransport({ url, onStatus: () => service?.refresh() }) : undefined;
  service = new MeshService({
    transport: bridge ? new CompositeTransport(transport, [bridge]) : transport,
    bridge,
    identity,
    nickname: nicknameFor(nextMode, identity.fingerprint),
    // Simulated phones keep history in memory, so reloading a tab shows catch-up sync working.
    store: (store = nextMode === "sim" ? new MemoryMeshStore() : vault ? new SealedMeshStore(new IdbMeshStore(), vault) : new IdbMeshStore()),
    keysProtected: !!vault,
    seqStorage: {
      // Older builds stored one number; newer ones a JSON map of per-channel counters.
      load: () => {
        const raw = safeGet(storage, keys.seq) ?? "";
        try {
          const v: unknown = JSON.parse(raw);
          if (typeof v === "number" && Number.isInteger(v) && v >= 0) return v;
          if (v && typeof v === "object") {
            const out: Record<string, number> = {};
            for (const [k, n] of Object.entries(v)) if (Number.isInteger(n) && (n as number) >= 0) out[k] = n as number;
            return out;
          }
        } catch {
          // Missing or corrupt: start again.
        }
        return {};
      },
      save: (seqs) => safeSet(storage, keys.seq, JSON.stringify(seqs)),
    },
  });
  unsubscribe = service.subscribe(update);
  update(service.getSnapshot());
  await service.start();
  if (gen !== generation) return;
  // Power modes (C7): visibility and battery decide how hard the radio works.
  const ble = bleTransport;
  power = new PowerController({
    apply: (m) => {
      service?.setPowerMode(m);
      void ble?.setPowerMode(m, LINKS_FOR[m]);
    },
    readBattery: async () => (ble ? ((await ble.readBattery()) ?? (await readWebBattery())) : readWebBattery()),
  });
  await power.start();
}

export async function stopMesh(options: { forget?: boolean } = {}): Promise<void> {
  generation++;
  const current = service;
  service = null;
  power?.stop();
  power = null;
  bluetoothWatch?.stop();
  bluetoothWatch = null;
  bleTransport = null;
  unsubscribe?.();
  unsubscribe = null;
  simTransport = null;
  if (options.forget) safeSet(sessionStorage, SIM_ENABLED_KEY, null);
  mode = null;
  state = IDLE;
  for (const l of listeners) l();
  await current?.stop();
}

/** Stops and starts again in the same mode (e.g. after turning Bluetooth on). */
export async function restartMesh(): Promise<void> {
  const m = mode;
  if (!m) return;
  await stopMesh();
  await startMesh(m);
}

/** Hides the identity / key store notice for good. */
export function dismissMeshIdentityNotice(): void {
  safeSet(localStorage, IDENTITY_NOTICE_KEY, null);
  update(service ? service.getSnapshot() : IDLE);
}

/** True while the app's mesh is stuck on "Bluetooth is off". */
function isWaitingForBluetooth(): boolean {
  return mode === "ble" && state.status === "error" && state.errorCode === "bluetooth_off";
}

/**
 * Shows Android's "Turn on Bluetooth?" dialog (app only; iOS and the desktop open Settings),
 * then starts the mesh again if it was waiting for Bluetooth. If Bluetooth was already on,
 * Android shows no dialog, and this just restarts the mesh.
 */
export async function enableBluetooth(): Promise<void> {
  if (!isNativeApp()) return;
  const { getBleMeshPlugin } = await import("./transports/BleLinkTransport");
  const result = await getBleMeshPlugin()
    .enableBluetooth()
    .catch(() => undefined);
  // Without an answer (iOS, desktop, older builds) check the real state before restarting.
  await bluetoothWatch?.check(!!result?.enabled);
}

export function sendMeshText(text: string): void {
  service?.sendText(text);
}

/** Creates a channel and opens it. Returns its ID, or null if the mesh isn't running. */
export async function createMeshChannel(opts: CreateChannelOptions): Promise<string | null> {
  return service ? service.createChannel(opts) : null;
}

export async function joinMeshChannel(id: string, password?: string, note?: string): Promise<JoinResult> {
  return service ? service.joinChannel(id, password, note) : "unknown";
}

export async function joinMeshChannelWithInvite(text: string, note?: string): Promise<JoinResult> {
  return service ? service.joinWithInvite(text, note) : "unknown";
}

/** Admin actions on a private channel. Throw if not allowed. */
export const meshChannelAdmin = {
  approve: (id: string, key: string) => service?.approveJoin(id, key),
  decline: (id: string, key: string) => service?.declineJoin(id, key),
  remove: (id: string, key: string) => service?.removeMember(id, key),
  setRole: (id: string, key: string, role: number) => service?.setMemberRole(id, key, role as 0 | 1 | 2 | 3),
  rotate: (id: string) => service?.rotateChannelKey(id),
  invite: (id: string) => service?.createInvite(id) ?? null,
};

/** Opens a direct conversation with someone (hex public key). */
export function openMeshDirect(peerKey: string): void {
  service?.openDirect(peerKey);
}

export function setMeshContactVerified(peerKey: string, verified: boolean): void {
  service?.setContactVerified(peerKey, verified);
}

/**
 * Panic wipe (docs/10 C6): deletes everything the mesh keeps on this device (mesh-db and every
 * "mesh:" key, including the identity), then starts again as a new identity. Text Chat and
 * Voice data aren't touched.
 */
export async function panicWipeMesh(): Promise<void> {
  const m = mode;
  const s = store;
  const ble = bleTransport;
  await stopMesh();
  // Destroys the Keystore/Keychain key first: anything sealed with it is unreadable from here on.
  await ble?.deleteStorageKey().catch(() => {});
  store = null;
  await s?.destroy().catch(() => {});
  if (!s && (!m || m === "ble")) {
    // Also covers a wipe before the mesh ever started on this device.
    await new IdbMeshStore().destroy().catch(() => {});
  }
  for (const storage of [localStorage, sessionStorage]) {
    try {
      const keys: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        // Keep only the simulator's own switches, so a simulated tab comes back as a new phone.
        if (k?.startsWith("mesh:") && k !== SIM_ENABLED_KEY && k !== SIM_POSITION_KEY) keys.push(k);
      }
      for (const k of keys) storage.removeItem(k);
    } catch {
      // Storage blocked: nothing saved there to wipe.
    }
  }
  if (m) await startMesh(m);
}

export function leaveMeshChannel(id: string): void {
  service?.leaveChannel(id);
}

/** Opens a channel, or the Lobby with "". */
export function setMeshActiveChannel(id: string): void {
  service?.setActiveChannel(id);
}

/** Turns the internet bridge on or off (restarts the mesh). */
export async function setMeshBridgeEnabled(enabled: boolean): Promise<void> {
  if (!mode) return;
  safeSet(storageFor(mode), KEYS[mode].bridge, enabled ? null : "off");
  await restartMesh();
}

/**
 * Changes my name. In the app this is the device profile's name, so it's limited: free in the
 * first minutes, then once every 7 days (docs/14). The simulator's per-tab names stay free.
 */
export function setMeshNickname(nickname: string): MeshRenameResult {
  if (!service || !mode) return { ok: false, reason: "no_profile" };
  if (mode === "sim") {
    const clean = cleanNickname(nickname);
    if (!clean) return { ok: false, reason: "invalid" };
    safeSet(sessionStorage, KEYS.sim.nickname, clean);
    service.setNickname(clean);
    return { ok: true };
  }
  const result = renameProfile(nickname);
  if (!result.ok) return result;
  profile = result.profile;
  service.setNickname(result.profile.name);
  // An offline session shows the same name in the app header.
  try {
    const current = JSON.parse(localStorage.getItem("user") ?? "null") as { id?: string } | null;
    if (current?.id === result.profile.localId) localStorage.setItem("user", JSON.stringify(offlineUser(result.profile)));
  } catch {
    // No saved session to update.
  }
  update(service.getSnapshot());
  return { ok: true };
}

export function setSimPosition(position: number | null): void {
  if (!simTransport || !service) return;
  safeSet(sessionStorage, SIM_POSITION_KEY, position === null ? null : String(position));
  simTransport.setPosition(position);
  update(service.getSnapshot());
}

/**
 * App: the device profile's name, the one picked on the start page (docs/14).
 * Simulator: a per-tab name, or the profile name plus a tag so the tabs can be told apart.
 */
function nicknameFor(m: MeshMode, fingerprint: string): string {
  const tag = fingerprint.slice(0, 4);
  if (m === "sim") {
    const saved = safeGet(sessionStorage, KEYS.sim.nickname);
    if (saved) return saved;
    const name = loadProfile()?.name;
    return name ? `${name}-${tag}` : `anon-${tag}`;
  }
  return profile?.name ?? `anon-${tag}`;
}
