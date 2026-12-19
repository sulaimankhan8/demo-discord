// The person using this device: one name, asked for once (docs/14).
//
// Before this, the login page asked for a name on every launch, and the name typed in became
// the account, the offline user (with a new random id each time) and the mesh nickname. Now
// the name lives here, in one place, and is reused everywhere. Changing it is rare: free for
// the first few minutes (to fix a typo), then at most once every 7 days.

export const PROFILE_KEY = "profile";
export const MAX_NAME_LENGTH = 24;
/** Changes in the first 10 minutes after picking a name are free (typos). */
export const NAME_GRACE_MS = 10 * 60_000;
/** After that, one change every 7 days. */
export const NAME_COOLDOWN_MS = 7 * 24 * 60 * 60_000;

export interface Profile {
  name: string;
  /** Stable id for this device's offline user (it was a new random id on every entry before). */
  localId: string;
  createdAt: number;
  /** Last change after the grace period, or null if never changed. */
  nameChangedAt: number | null;
}

export type RenameResult =
  | { ok: true; profile: Profile }
  | { ok: false; reason: "invalid" | "same" | "no_profile" }
  | { ok: false; reason: "cooldown"; nextAt: number };

type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

interface Options {
  storage?: KeyValueStore | null;
  now?: number;
}

function storageOf(opts?: Options): KeyValueStore | null {
  if (opts?.storage !== undefined) return opts.storage;
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** Trims, collapses spaces and caps the length. Empty means "not a name". */
export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH).trim();
}

function newLocalId(): string {
  return "usr-" + Math.random().toString(36).substring(2, 11);
}

function save(storage: KeyValueStore | null, profile: Profile): void {
  try {
    storage?.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Storage blocked: the profile lasts until the app closes.
  }
}

function parse(raw: string | null): Profile | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<Profile>;
    const name = typeof p.name === "string" ? cleanName(p.name) : "";
    if (!name || typeof p.localId !== "string" || typeof p.createdAt !== "number") return null;
    return {
      name,
      localId: p.localId,
      createdAt: p.createdAt,
      nameChangedAt: typeof p.nameChangedAt === "number" ? p.nameChangedAt : null,
    };
  } catch {
    return null;
  }
}

function read(storage: KeyValueStore | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/**
 * The saved profile, or null if this device has never picked a name. Devices from before
 * profiles existed get one made from the name they already used (mesh name first, as that's
 * what people nearby know them by), with a fresh grace period.
 */
export function loadProfile(opts?: Options): Profile | null {
  const storage = storageOf(opts);
  const saved = parse(read(storage, PROFILE_KEY));
  if (saved) return saved;

  let legacyName = cleanName(read(storage, "mesh:nickname") ?? "");
  let legacyId: string | null = null;
  try {
    const user = JSON.parse(read(storage, "user") ?? "null") as { id?: unknown; username?: unknown } | null;
    if (!legacyName && typeof user?.username === "string") legacyName = cleanName(user.username);
    if (typeof user?.id === "string" && user.id.startsWith("usr-")) legacyId = user.id;
  } catch {
    // No usable old login.
  }
  if (!legacyName) return null;
  const profile: Profile = {
    name: legacyName,
    localId: legacyId ?? newLocalId(),
    createdAt: opts?.now ?? Date.now(),
    nameChangedAt: null,
  };
  save(storage, profile);
  return profile;
}

/** Picks the name for the first time. Returns null if the name is empty. */
export function createProfile(name: string, opts?: Options): Profile | null {
  const clean = cleanName(name);
  if (!clean) return null;
  const profile: Profile = { name: clean, localId: newLocalId(), createdAt: opts?.now ?? Date.now(), nameChangedAt: null };
  save(storageOf(opts), profile);
  return profile;
}

/** When the name can next be changed (in the past or now = it can be changed now). */
export function nextRenameAt(profile: Profile, now = Date.now()): number {
  if (now < profile.createdAt + NAME_GRACE_MS) return now;
  return (profile.nameChangedAt ?? profile.createdAt) + NAME_COOLDOWN_MS;
}

export function canRename(profile: Profile, now = Date.now()): boolean {
  return nextRenameAt(profile, now) <= now;
}

/** True while changes are still free (the first minutes after picking a name). */
export function inNameGrace(profile: Profile, now = Date.now()): boolean {
  return now < profile.createdAt + NAME_GRACE_MS;
}

export function renameProfile(name: string, opts?: Options): RenameResult {
  const storage = storageOf(opts);
  const now = opts?.now ?? Date.now();
  const profile = loadProfile({ storage, now });
  if (!profile) return { ok: false, reason: "no_profile" };
  const clean = cleanName(name);
  if (!clean) return { ok: false, reason: "invalid" };
  if (clean === profile.name) return { ok: false, reason: "same" };
  if (!canRename(profile, now)) return { ok: false, reason: "cooldown", nextAt: nextRenameAt(profile, now) };
  const next: Profile = {
    ...profile,
    name: clean,
    nameChangedAt: inNameGrace(profile, now) ? profile.nameChangedAt : now,
  };
  save(storage, next);
  return { ok: true, profile: next };
}

/** The user record for the offline mesh: same id every time, so it's always the same person. */
export function offlineUser(profile: Profile): { id: string; username: string; offline: true } {
  return { id: profile.localId, username: profile.name, offline: true };
}

/** "Dec 26" style date for "you can change it again on …". */
export function formatRenameDate(at: number): string {
  return new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
