import { describe, expect, it } from "vitest";
import {
  NAME_COOLDOWN_MS,
  NAME_GRACE_MS,
  PROFILE_KEY,
  canRename,
  cleanName,
  createProfile,
  loadProfile,
  nextRenameAt,
  offlineUser,
  renameProfile,
} from "../profile";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

const T0 = 1_700_000_000_000;

describe("profile (docs/14)", () => {
  it("has no profile until a name is picked, then keeps it", () => {
    const storage = memoryStorage();
    expect(loadProfile({ storage })).toBeNull();
    const p = createProfile("  Alex  ", { storage, now: T0 });
    expect(p?.name).toBe("Alex");
    expect(loadProfile({ storage })).toEqual(p);
  });

  it("refuses empty names and cleans spaces and length", () => {
    expect(createProfile("   ", { storage: memoryStorage() })).toBeNull();
    expect(cleanName("  a   b  ")).toBe("a b");
    expect(cleanName("x".repeat(40))).toHaveLength(24);
  });

  it("keeps the same offline id every time", () => {
    const storage = memoryStorage();
    const p = createProfile("Alex", { storage, now: T0 })!;
    expect(offlineUser(loadProfile({ storage })!).id).toBe(p.localId);
    expect(offlineUser(loadProfile({ storage })!).id).toBe(p.localId);
  });

  it("makes a profile from an older install's mesh name, else its login name", () => {
    const fromMesh = memoryStorage({
      "mesh:nickname": "MeshAlex",
      user: JSON.stringify({ id: "usr-abc", username: "LoginAlex" }),
    });
    const p = loadProfile({ storage: fromMesh, now: T0 })!;
    expect(p.name).toBe("MeshAlex");
    expect(p.localId).toBe("usr-abc");
    expect(fromMesh.data.has(PROFILE_KEY)).toBe(true);

    const fromLogin = memoryStorage({ user: JSON.stringify({ id: "server-uuid", username: "LoginAlex" }) });
    const q = loadProfile({ storage: fromLogin, now: T0 })!;
    expect(q.name).toBe("LoginAlex");
    expect(q.localId.startsWith("usr-")).toBe(true); // server ids aren't reused as the offline id
  });

  it("lets the name be fixed freely in the first 10 minutes", () => {
    const storage = memoryStorage();
    createProfile("Alx", { storage, now: T0 });
    const a = renameProfile("Alex", { storage, now: T0 + 60_000 });
    const b = renameProfile("Alexa", { storage, now: T0 + 120_000 });
    expect(a.ok && b.ok).toBe(true);
    expect(loadProfile({ storage })!.nameChangedAt).toBeNull();
  });

  it("then allows one change every 7 days", () => {
    const storage = memoryStorage();
    createProfile("Alex", { storage, now: T0 });
    const afterGrace = T0 + NAME_GRACE_MS + 1;

    const early = renameProfile("Sam", { storage, now: afterGrace });
    expect(early).toEqual({ ok: false, reason: "cooldown", nextAt: T0 + NAME_COOLDOWN_MS });

    const t1 = T0 + NAME_COOLDOWN_MS;
    const first = renameProfile("Sam", { storage, now: t1 });
    expect(first.ok).toBe(true);
    expect(loadProfile({ storage })!.nameChangedAt).toBe(t1);

    const again = renameProfile("Max", { storage, now: t1 + 1000 });
    expect(again).toEqual({ ok: false, reason: "cooldown", nextAt: t1 + NAME_COOLDOWN_MS });
    expect(renameProfile("Max", { storage, now: t1 + NAME_COOLDOWN_MS }).ok).toBe(true);
  });

  it("reports when the next change is possible", () => {
    const p = createProfile("Alex", { storage: memoryStorage(), now: T0 })!;
    expect(canRename(p, T0 + 1)).toBe(true);
    expect(canRename(p, T0 + NAME_GRACE_MS)).toBe(false);
    expect(nextRenameAt(p, T0 + NAME_GRACE_MS)).toBe(T0 + NAME_COOLDOWN_MS);
  });

  it("ignores no-op and empty renames", () => {
    const storage = memoryStorage();
    createProfile("Alex", { storage, now: T0 });
    expect(renameProfile(" Alex ", { storage, now: T0 })).toEqual({ ok: false, reason: "same" });
    expect(renameProfile("  ", { storage, now: T0 })).toEqual({ ok: false, reason: "invalid" });
    expect(renameProfile("Sam", { storage: memoryStorage(), now: T0 })).toEqual({ ok: false, reason: "no_profile" });
  });

  it("treats a corrupt saved profile as none", () => {
    const storage = memoryStorage({ [PROFILE_KEY]: "{not json" });
    expect(loadProfile({ storage })).toBeNull();
  });
});
