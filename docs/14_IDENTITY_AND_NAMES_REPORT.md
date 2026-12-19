# 14 — Report: confusing sign-in, offline entry and name changes

Date: 2026-12-19 · Status: **Phase 1 done** (see below) · Phases 2–3 not started

## Phase 1 — what was built

| Item | Where |
|---|---|
| One device profile `{ name, localId, createdAt, nameChangedAt }`. Old installs are converted from their saved mesh name or login. | [lib/profile.ts](../frontend/lib/profile.ts), tests in [profile.test.ts](../frontend/lib/__tests__/profile.test.ts) |
| Start page asks for the name once, then shows **"Continue as …"**. A slow or missing server shows **"Use offline mesh / Try again"** instead of switching silently. | [app/page.tsx](../frontend/app/page.tsx) |
| Offline entry uses the same `localId` every time. "Guest" is gone: with no name yet, the mesh sends you to the start page. | page.tsx, [AppShell.tsx](../frontend/components/AppShell.tsx) |
| The app mesh name comes from the profile. Renames are free for 10 min, then once every 7 days. The simulator's per-tab names stay free. | [meshSession.ts](../frontend/lib/mesh/meshSession.ts) |
| Rename on the start page (the only place on phones, since the mesh sidebar is desktop-only) and in the mesh sidebar, with the rules shown. | page.tsx, [MeshSidebar.tsx](../frontend/components/mesh/MeshSidebar.tsx) |
| "Alex #a1b2 is now Sam" line in each chat where that person wrote. Old messages, DMs and the peer list show the newest name. An older packet caught up later can't bring back an old name. Rename lines aren't counted as unread. | [MeshService.ts](../frontend/lib/mesh/MeshService.ts), [MeshMessageList.tsx](../frontend/components/mesh/MeshMessageList.tsx), tests in [names.test.ts](../frontend/lib/mesh/__tests__/names.test.ts) |

Limits: rename lines aren't saved, so after a restart they're gone, but old messages still show the new name. A modified app can still rename freely on its own screen (Phase 3). A rename still makes a new server account the next time you sign in online (Phase 2).

Reported problem: the offline sign-in bypass is confusing. The app **asks for a name every time**, even on the same phone and network. There are several different "names" around the app. People can change their name as often as they like in the same chat, which makes conversations hard to follow.

---

## 1. What happens today

There is no real identity in the app. A name is typed in, and the app treats that name as the account.

| # | Where | What it does | Why it's confusing |
|---|---|---|---|
| F1 | Login page — [app/page.tsx](../frontend/app/page.tsx) | Always shows an empty **Username** box. It never checks the `user` already saved in `localStorage`. | Every app launch asks for the name again, even though it's already saved on the phone. |
| F2 | Backend login — [auth.service.js](../backend/src/services/auth.service.js) `loginOrCreate(username)` | Typing a name that exists **logs you in as that user**. A new name **creates a new account**. There is no password, token or device check. | Typing a slightly different name ("alex" vs "Alex ") makes a brand-new account, so your history disappears. Anyone can type someone else's name and become them. |
| F3 | Chat socket — [socket.js:143-151](../backend/src/socket.js) | Accepts whatever `userId` and `username` the client sends. | Same as F2: nothing proves who is connected. **This is a security hole**, not only a UX one. |
| F4 | Offline entry — `enterOffline()` in [page.tsx:24](../frontend/app/page.tsx) | Makes a **new random id** (`usr-xxxx`) on every offline entry. It also kicks in automatically if the server takes longer than 4 s. | You become a "different user" every time you go offline. A slow server sends you offline without you asking. |
| F5 | Mesh name — `defaultNickname()` in [meshSession.ts:373](../frontend/lib/mesh/meshSession.ts) | The mesh name is copied from the login name **every time the mesh starts**, unless you once edited it in the mesh sidebar (`mesh:nickname`). | Your mesh name silently changes whenever you log in with a different spelling. |
| F6 | Mesh sidebar — [MeshSidebar.tsx:39-42](../frontend/components/mesh/MeshSidebar.tsx) | A text box that renames you as soon as it loses focus. No limit, no confirmation, no notice to others. | People can rename freely mid-conversation. |
| F7 | Mesh messages — [payloads.ts](../frontend/lib/mesh/payloads.ts) (MESSAGE v2) | Each message carries the sender's name **at the moment it was sent**. The peer list shows the latest name. | One person shows up under several names in the same chat. The only link between them is the small `#a1b2` tag. |
| F8 | AppShell — [AppShell.tsx:57-61](../frontend/components/AppShell.tsx) | If there's no saved user, the mesh page opens as **"Guest"**. | Yet another name, different from the login and mesh names. |
| F9 | (none) | The app never uses the IP address for identity. | Same IP or Wi-Fi doesn't help, and it shouldn't: IPs are shared (same Wi-Fi) and change (mobile data). |

So one person can have up to **four different names**: the login username, the offline local user (new id each time), the mesh nickname, and "Guest". **Three things** can create a new identity: retyping the name, going offline, and reinstalling.

---

## 2. Proposed solution

The fix is to make the device the identity, ask for the name once, and treat changing it as a rare event that everyone can see.

### 2.1 One identity per device (no more "asks every time")

- **Use the mesh key pair as the identity everywhere.** It already exists: [identity.ts](../frontend/lib/mesh/identity.ts) creates a key pair with a fingerprint, and on phones it's sealed with the Android Keystore / iOS Keychain ([SecureKeyStore](../frontend/android/app/src/main/java/com/demodiscord/app/mesh/SecureKeyStore.java)). Create it on first launch and use it online and offline.
- **Store one profile:** `{ fingerprint, displayName, nameChangedAt }` in a single place. Delete the separate `user` / `mesh:nickname` / "Guest" sources.
- **First-run screen only:** "Pick a name", once. After that, `/` shows **"Continue as Alex #a1b2"** with a small "Not you? / Switch" link, or skips straight to the last screen used.
- **Offline is a mode, not a login:** opening the mesh never asks for a name if a profile exists. Going offline (by choice or because the server is slow) keeps the same identity. Replace the silent 4-second switch with a banner: "Server not answering — [Use offline mesh] [Keep trying]".

### 2.2 Real sign-in for the online chat (fixes F2/F3)

- **Device-key login:** the server sends a random challenge, the app signs it with the identity key, and the server checks the signature. On first sign-in the server stores `publicKey → userId`. The server then issues a **session token**, and the socket handshake requires that token instead of trusting `userId`/`username` from the client.
- **The display name is not the account.** Drop the `unique` constraint on `users.username`. Accounts are identified by key and id, and names are shown as **Alex #a1b2** so two people called Alex can be told apart.
- **New phone:** add a "Link a device" step later (scan a QR code from the old phone). Until then, a new phone is a new identity, which is the honest default.

### 2.3 Stopping frequent name changes in the same chat

| Rule | Online chat | Offline mesh |
|---|---|---|
| **Cooldown** — one rename per 7 days (first change free for 10 min after setup, to fix typos) | Enforced on the server: `users.name_changed_at`; the API refuses early renames. | Enforced in the app. Peers also check it (below), since there's no server. |
| **Visible renames** — a line in the chat: *"Alex #a1b2 is now Sam"* | Server posts a system message. | Rename announcement is a signed packet; each phone shows the system line. |
| **Show history under the current name** — render old messages by **who** sent them (userId / fingerprint), not the name saved in each message | Join messages to `users` at read time, or update the stored name on rename. | Resolve `fingerprint → latest name` when showing messages. The sent name stays only as a fallback. |
| **Always show the tag** — `Alex #a1b2` in message headers, member lists and DMs | New | Already in message headers; add it to the peer list and DM header. |
| **Same-name warning** — "2 people nearby are called Alex" | Shown next to the name when there are duplicates. | Shown when two fingerprints use the same name. |
| **Peers enforce the cooldown** | — | Each phone remembers `fingerprint → (name, lastChange)`. A rename sooner than the cooldown is ignored: the old name stays, marked "(tried to rename)". A modified app can't force a fast rename onto other people's screens. |
| **Optional per-channel lock** | Channel setting: "names are locked in this channel". | Channel manifest flag, set by the channel owner. |

The main points: **who** a person is comes from the key (it never changes), the **name** is only a label, a label change is **rare and announced**, and old messages **follow the person** instead of keeping old labels.

---

## 3. Suggested order

| Phase | What | Effort | Fixes |
|---|---|---|---|
| 1 — UX quick wins (frontend only) | Remember the profile and show "Continue as…"; one name source (drop Guest, copy the name into mesh only once); "server not answering" banner instead of the silent switch; rename confirmation + 7-day cooldown in the UI; "X is now Y" line in the mesh; render mesh history by fingerprint | ~1–2 days | F1, F4, F5, F6, F7, F8 |
| 2 — Security (backend + frontend) | Device-key challenge login, session token, socket requires the token, username no longer unique, server-side rename cooldown + system message | ~3–4 days | F2, F3 |
| 3 — Mesh enforcement | Signed rename announcements, peers apply the cooldown, same-name warning, optional per-channel lock | ~2 days | F6, F7 against modified apps |

**Note on priority:** F2/F3 mean anyone who can reach the server can impersonate any user by typing their name. Phase 1 makes the app feel right, but Phase 2 is what actually secures it. Phase 2 should not wait long if the server is public.
