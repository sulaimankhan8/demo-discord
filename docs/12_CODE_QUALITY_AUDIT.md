# Code Quality Audit & Improvement Plan

*Audited 2026-11-11. Covers `backend/`, `frontend/`, `test/`, and repo hygiene. Each finding is marked **[FIXED]** (done in this pass) or **[TODO]** (recommended, with reasoning).*

---

## 1. What's already good

- **`backend/src/mesh/bridge.js`** is the strongest file in the repo: documented protocol, signature verification, rate limiting, memory bounds, and real tests (`backend/test/meshBridge.test.js`).
- **`frontend/lib/mesh/`** has a serious test suite (166 tests, including fuzzing and multi-node simulations) and clean module boundaries.
- The write-behind architecture (Redis Streams → consumer workers → Postgres, with DLQs and recovery via `XAUTOCLAIM`) is a sound design and mostly well executed.
- The frontend passes `tsc --noEmit` strictly.

---

## 2. Security & correctness (highest priority)

| # | Finding | Status |
|---|---------|--------|
| 2.1 | **Identity spoofing**: `send-message` trusted `userId`/`username` from the client payload, so any client could post as any user. Now taken from the socket's `presence:online` handshake only. | **[FIXED]** `backend/src/socket.js` |
| 2.2 | **Server crash via missing ack callback**: five voice handlers called `callback(...)` unconditionally; a client emitting e.g. `voice:consume` without a callback threw an uncaught exception. All handlers now guard the callback and destructure `{} = {}` so a missing payload can't throw either. | **[FIXED]** `backend/src/voice/voice.socket.js` |
| 2.3 | **Rate limiter disabled**: the `canSendMessage` call was commented out. Re-enabled (20 msgs/sec/user). Also fixed the limiter itself: `INCR` and `EXPIRE` ran as two round trips, so a crash in between left a key with no TTL (user rate-limited forever). Now one `MULTI` with `EXPIRE … NX` (needs Redis ≥ 7, satisfied by `redis:alpine`). | **[FIXED]** `socket.js`, `redis/ratelimiter.js` |
| 2.4 | **No input validation**: message content (type/length), username, reaction emoji, snowflake and channel ids are now validated server-side (content ≤ 2000 chars, emoji from the allowed set, snowflake `^\d{1,20}$`, username ≤ 32). REST routes (`/auth/login`, `/users/register`) validate and trim the username too. | **[FIXED]** |
| 2.5 | **Reaction toggle race**: `SISMEMBER` → `SADD/SREM` check-then-write could double count under concurrent clicks. `SADD`'s return value is now used as an atomic test-and-set. | **[FIXED]** `redis/reactions/reactionService.js` |
| 2.6 | **`health.js` crashed if called**: used `db`, `sql`, `messages` without importing them (and was wired to no route). Fixed the imports and exposed it at `GET /health`. | **[FIXED]** |
| 2.7 | **Duplicate users race**: `username` had no unique constraint, and login was select-then-insert. Schema now has `.unique()` and `loginOrCreate` handles the conflict. **Run `npx drizzle-kit push` to apply; if the table already holds duplicate usernames, dedupe first.** | **[FIXED]** (migration required) |
| 2.8 | **Error detail leaks**: `auth.controller` returned raw `error.message` to clients. Now logs server-side, returns a generic message. | **[FIXED]** |
| 2.9 | **No real auth**: login is username-only — no password, no session/JWT, so "identity" is first-come-first-served. Fine for a demo; add signed session tokens (or at least a server-issued secret per user id checked on `presence:online`) before any public deployment. | **[TODO]** |
| 2.10 | **CORS `origin: "*"`** on both Express and Socket.IO. Acceptable for a LAN demo; tighten to an allowlist for deployment (left a comment in `app.js`). Body size now capped at 64 kb. | **[TODO]** (partly mitigated) |
| 2.11 | **Voice rooms accept any payload shapes** beyond the callback fix (e.g. `rtpParameters` passed straight to mediasoup). mediasoup validates internally and errors are caught, so this is lower risk. | **[TODO]** (low) |

## 3. Bugs

| # | Finding | Status |
|---|---------|--------|
| 3.1 | **BullMQ misconfiguration**: queues and workers shared the main `ioredis` client (`maxRetriesPerRequest: 2`); BullMQ requires `null` and warns/overrides. They now get their own connection options (`redis/bullConnection.js`), letting BullMQ manage its own connections. | **[FIXED]** |
| 3.2 | **Dead client-side listener**: `consumer.on("producerclose")` in `VoiceRoom.tsx` — that event doesn't exist on mediasoup-**client** consumers, so the handler never ran (closure is already handled via the server's `voice:producerClosed`). Surfaced by typing the refs; removed. | **[FIXED]** |
| 3.3 | **`/api/messages` `limit` unvalidated**: `?limit=abc` → `NaN`, negatives accepted. Now clamped to 1–100 with NaN fallback. | **[FIXED]** |
| 3.4 | **Port mismatch**: backend defaulted to `PORT=3000` (collides with Next dev) while README and frontend assume 4000. Default is now 4000. | **[FIXED]** |
| 3.5 | **Flaky test suite**: Argon2/scrypt and 20-node mesh simulations blew vitest's 5 s default timeout under parallel load (10–13 random failures per full run on this machine). `testTimeout: 30_000` makes the suite deterministic (verified: 166/166 twice). | **[FIXED]** `vitest.config.mts` |
| 3.6 | **Notification worker notifies the message's own sender** (`userId` in the payload is the author). Needs a recipients model — product decision, not a one-liner. | **[TODO]** |
| 3.7 | `private.test.ts` "two admins change key at the same time" failed once in ~5 full runs (passes 3/3 standalone) — timing-sensitive convergence test worth a look someday. | **[TODO]** (low) |

## 4. Dead code & hygiene

| # | Finding | Status |
|---|---------|--------|
| 4.1 | Removed: `backend/src/gateways/` (empty/unused handlers + empty services), `backend/teach/` (JS practice scratch), `backend/r.txt`, `frontend/scratch_packet.py`, the commented-out duplicate of `mediasoup.js`, the commented WAL block and debug `console.log` in `message.controller.js`, the unused `recentMessages` buffer in `socket.js`, and `tsconfig.tsbuildinfo` from git (now ignored). | **[FIXED]** |
| 4.2 | **Log noise**: metrics loggers printed every 5 s unconditionally (`SERVER_RECEIVED`, `PRODUCER METRICS`), plus per-connection logs. Now opt-in via `DEBUG_METRICS=1`; backpressure warnings stay always-on; intervals are `unref()`ed so they can't hold the process open. | **[FIXED]** |
| 4.3 | **Config scattered**: `process.env` was read ad hoc (`REDIS_URL` in three places). All env access now goes through `utils/env.js` (`ENV.REDIS_URL`, `ENV.DEBUG_METRICS`, …); frontend got `lib/config.ts` (`API_URL`, `SOCKET_URL`) replacing four copies of `process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"` and one unchecked `!` assertion. | **[FIXED]** |
| 4.4 | **`npm test` failed on purpose** in backend. Now runs the mesh-bridge tests. | **[FIXED]** |
| 4.5 | **ESLint linted `android/`, `ios/`, `public/`** → 5+ min runs. Scoped to app code; a full lint is now ~1 min and **clean** (fixed all 24 errors: typed the mediasoup refs/acks in `VoiceRoom.tsx`, presence/ack payloads in `ChatBox.tsx`, `webkitAudioContext` in `soundFx.ts`; two justified `eslint-disable` comments for localStorage hydration). | **[FIXED]** |
| 4.6 | `localStorage` user JSON parsed without guards in `useAuthSocket`/`ChatBox` — now validated, bad values cleared. | **[FIXED]** |
| 4.7 | **No backend linting**. Add ESLint flat config with `eslint:recommended` for `backend/src`. | **[TODO]** |
| 4.8 | **Committed binaries/artifacts**: the APK in `frontend/public/downloads/` (4.5 MB, intentional — it's served by the site) and `test/stress/results/*.txt` bloat history. Consider Git LFS for the APK or building it in CI; results files could move to a gist/release. | **[TODO]** |
| 4.9 | **Commit message discipline**: history is full of `"74 helllllll"`, `"77 … real buillshit begins"`, `"mess"`. Messages like these make `git log`/`git bisect` painful and look bad to anyone reading the repo. Adopt conventional commits (`feat:`, `fix:`, `docs:` — recent commits already do this). | **[TODO]** |
| 4.10 | **No CI**: a GitHub Actions workflow running `tsc`, `eslint`, `vitest run`, and `npm test` (backend) on push would have caught most of §2–§3 automatically. This is the single highest-leverage next step. | **[TODO]** |

## 5. Architecture notes (no action needed now)

- `messageStream.js` still carries an unused `queueMessage`/batch path (socket.js appends directly with a p-limit guard). Either adopt the batch path under load or delete it.
- `test/connection` and `test/load` are standalone harnesses with their own lockfiles — fine, but document how to run them in the root README.
- The consumer worker acks stream entries **after** DB insert but pushes the recent-messages cache afterwards; a crash between insert and cache push only costs cache freshness. Acceptable.
- `snowflake.js` fallback worker-id hashing can collide across hosts (5 bits); fine at this scale.

## 6. Suggested order for the remaining TODOs

1. **CI workflow** (4.10) — locks in today's green state.
2. **Real session auth** (2.9) — prerequisite for any public deployment, enables fixing 3.6.
3. **Backend ESLint** (4.7).
4. **CORS allowlist + production env docs** (2.10).
5. APK/LFS and history hygiene (4.8, 4.9) — whenever convenient.

---

### Verification performed after the changes

- `node --check` on every backend source file: pass.
- Backend tests (`npm test`): 5/5 pass.
- Frontend `tsc --noEmit`: clean.
- Frontend `eslint .`: clean (0 errors, 0 warnings), ~1 min.
- Frontend mesh suite (`npx vitest run`): 166/166, twice.
- Not verified live (needs Redis + Postgres + two browsers): end-to-end chat, reactions, and voice flows. The DB schema change (2.7) needs `npx drizzle-kit push`.
