// An identity that can't be unlocked any more (e.g. restored from a backup without its key)
// must not be overwritten silently (docs/15).

import { describe, expect, it } from "vitest";
import { randomBytes } from "../bytes";
import { loadIdentity, loadIdentityStatus } from "../identity";
import { KeyVault } from "../vault";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

describe("identity loss (docs/15)", () => {
  it("reports nothing lost on first start or a normal start", () => {
    const s = memoryStorage();
    const vault = new KeyVault(randomBytes(32));
    const first = loadIdentityStatus(s, "id", vault);
    expect(first.lostOld).toBe(false);
    const again = loadIdentityStatus(s, "id", vault);
    expect(again.lostOld).toBe(false);
    expect(again.identity.fingerprint).toBe(first.identity.fingerprint);
  });

  it("keeps a sealed identity it can't open instead of overwriting it, and says so", () => {
    const s = memoryStorage();
    const oldVault = new KeyVault(randomBytes(32));
    const old = loadIdentity(s, "id", oldVault);
    const sealedOld = s.getItem("id")!;

    // The key store came back with a different key (a backup restore).
    const result = loadIdentityStatus(s, "id", new KeyVault(randomBytes(32)));
    expect(result.lostOld).toBe(true);
    expect(result.identity.fingerprint).not.toBe(old.fingerprint);
    expect(s.getItem("id:lost")).toBe(sealedOld);

    // If the old key turns up again, the old identity can still be opened from the copy.
    expect(loadIdentity(withItem(s, "id", sealedOld), "id", oldVault).fingerprint).toBe(old.fingerprint);
  });

  it("treats 'no key at all' the same way (the key store failed)", () => {
    const s = memoryStorage();
    loadIdentity(s, "id", new KeyVault(randomBytes(32)));
    const result = loadIdentityStatus(s, "id", null);
    expect(result.lostOld).toBe(true);
    expect(s.getItem("id:lost")).not.toBeNull();
  });

  it("seals an unsealed identity once a key exists, without calling it lost", () => {
    const s = memoryStorage();
    const plain = loadIdentity(s, "id"); // no key store yet
    const vault = new KeyVault(randomBytes(32));
    const result = loadIdentityStatus(s, "id", vault);
    expect(result.lostOld).toBe(false);
    expect(result.identity.fingerprint).toBe(plain.fingerprint);
    expect(s.getItem("id")!.length).toBeGreaterThan(64); // sealed now
  });
});

function withItem(s: Storage, key: string, value: string): Storage {
  s.setItem(key, value);
  return s;
}
