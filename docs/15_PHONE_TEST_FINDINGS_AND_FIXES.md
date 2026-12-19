# 15 — Phone test (Realme RMX3710, Android 15): findings and fixes

Date: 2026-12-19

A full test on a real phone (USB, `adb` + WebView devtools) after the Bluetooth (docs/13) and name (docs/14) fixes. Those two worked. The test found the problems below, all now fixed.

## 1. The phone lost its mesh identity and its own channel (serious)

**What happened.** The app's data (channel #jjjj, joined **Oct 30**) had come back from an Android backup onto an install from **Dec 18** (`android:allowBackup="true"`). The mesh keys are locked with a key from the Android **Keystore**, and Keystore keys are never backed up. So:

1. `SecureKeyStore.getOrCreate` made a new Keystore key, failed to unlock the restored storage key with it, and threw. It did this on **every** start: `getStorageKey` always returned "Couldn't open the secure key store".
2. Without a storage key, `loadIdentity` couldn't open the sealed identity (#e678). It silently **made a new one (#5b44) and overwrote the old one**.
3. The phone still remembered it **owned** #jjjj, but the channel's member list only knew #e678. The owner was shown "Request sent… once an admin lets you in", and the header said "(you)".
4. Everything after that was stored **unencrypted** ("Keys: not sealed").

**Fixes.**

| Fix | Where |
|---|---|
| App data is kept out of cloud backups and phone-to-phone transfers, since it can't be unlocked elsewhere | `AndroidManifest.xml` (`allowBackup="false"`), `res/xml/data_extraction_rules.xml` |
| The key store replaces a storage key that definitely can't be opened (Keystore key missing, wrong key, key invalidated) and reports `reset: true`. A busy or flaky Keystore still throws, so a good key is never thrown away. | `SecureKeyStore.java`, `BleMeshPlugin.getStorageKey` |
| An identity that can't be opened is kept under `mesh:identity:lost`, never overwritten, and reported (`loadIdentityStatus`) | `lib/mesh/identity.ts`, tests in `identityLoss.test.ts` |
| The mesh shows a notice until dismissed: "couldn't unlock its old mesh identity…" or "secure key store was reset…" | `meshSession.ts` (`identityNotice`), `MeshRoom.tsx` |
| A channel this phone made with a lost identity says so, instead of "Request sent" with "(you)". "(you)" now compares the owner with this phone's real identity. | `MeshRoom.tsx` |

On the test phone, after updating: the key store reset itself, the notice showed, and keys were sealed again (identity stored encrypted). #jjjj itself can't be recovered: its old identity's key is gone.

## 2. Chat said "ONLINE" with the server down, and messages stuck on "sending…"

| Fix | Where |
|---|---|
| `useServerStatus()` tracks the real socket state (online / connecting / can't reach server, after 5 s) | `hooks/useServerStatus.ts` |
| Used in the phone header, the user card (the mesh says "Offline mesh"), the voice dock (the fake "18ms" is gone) and the Hub (was always "SFU & Stream Connected") | `AppShell.tsx`, `app/dashboard/page.tsx` |
| A message is marked **"Not sent: can't reach the server" + Retry** if the socket isn't connected, or there's no confirmation within 10 s. It is no longer queued to go out much later (or twice after a Retry). | `ChatBox.tsx` |

## 3. Android's Back button closed the whole app

There was no `@capacitor/app` plugin, so Android closed the app even with a panel open. Now (`lib/backButton.ts`): Back closes the top panel (the mesh drawer, Members, Create channel, Join, Verify, rename), then goes back a page, and on the first page puts the app in the background.

## 4. Smaller things

- The mesh channel drawer drew under the status bar: it now uses `pt-safe`/`pb-safe`.
- The channel header's "public · #5b44 (you)" chip covered the **Leave** button and squeezed the title out on phones. It's hidden below `sm`, since the welcome text says the same thing.
- The floating bottom tab bar rode up on top of the keyboard while typing, covering the message box. It now hides while the keyboard is open (`hooks/useKeyboardOpen.ts`: the window shrinks 800 → 501 px when the keyboard opens).
- Leaving a channel happened on one tap. Now it takes two: "Leave your channel?" / "Tap to leave" on the header, and "Tap again to leave" in Members.

## Not covered by this test

- Online chat and voice end to end: the backend needs Redis (Docker wasn't running), and the APK points at `192.168.1.2`, which isn't this PC's address any more.
- Anything that needs a second phone (messages between phones, DMs, the "is now" line over Bluetooth).
- Installing on Nothing phones (docs/13).
