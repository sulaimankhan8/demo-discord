# 13 — Investigation: "Turn on Bluetooth" loop and install failure on Nothing phones

Date: 2026-12-19 · Status: **Issue 1 fixed** (see "Fix applied" below) · Issue 2 waiting for the error text from a Nothing phone

## Fix applied (Issue 1)

| Fix | Change |
|---|---|
| 1 | `BleMeshPlugin.enableBluetooth` resolves `{ enabled: true, alreadyOn: true }` at once if Bluetooth is already on. Otherwise it uses `startActivityForResult` and resolves `{ enabled }` after the user answers. |
| 2 | JS `enableBluetooth()` ([meshSession.ts](../frontend/lib/mesh/meshSession.ts)) restarts the mesh after the button when it was stuck on "Bluetooth is off". |
| 3 | `BleMeshPlugin` registers a Bluetooth on/off receiver in `load()` and sends a `bluetoothState` event even when the mesh isn't running. `BleMeshEngine.isBluetoothOn()` now works before `start()`. |
| 4 | New [bluetoothWatch.ts](../frontend/lib/mesh/bluetoothWatch.ts) restarts the mesh on that event, and re-checks `getState()` when the app comes back to the front. The re-check also covers iOS, the desktop app and older APKs. Tests: [bluetoothWatch.test.ts](../frontend/lib/mesh/__tests__/bluetoothWatch.test.ts). |
| B3 | Peripheral links are only created when a phone subscribes to our characteristic, so headphones and watches no longer show up as links. Their MTU is kept aside in case they turn out to be a phone. |
| B4 | The foreground service is started with `startService` (the app is in front at that point), so a failed `startForeground()` stops the service instead of crashing the app. |

Not done yet: B2 (gentler radio use while headphones stream audio).

Two problems were reported:

1. The app keeps asking to turn Bluetooth on when it is already on (the phone is connected to headphones).
2. On Nothing phones the APK does not install.

---

## Issue 1: the "Turn on Bluetooth" loop

### What the user sees

The mesh screen shows **"Mesh couldn't start: Bluetooth is off"** with a **Turn on Bluetooth** button, or a yellow **"Bluetooth is off… Turn on"** banner. Bluetooth is on (headphones are playing). Tapping the button does nothing, or nothing changes, so the prompt never goes away.

### Root cause (high confidence): the "Bluetooth off" state is never re-checked

The headphones are very likely not the cause; they are just why the user is sure Bluetooth is on. The problem is that once the app decides Bluetooth is off, it never checks again:

| Step | Code | What happens |
|---|---|---|
| 1 | `BleMeshEngine.start()` — [BleMeshEngine.java:164](../frontend/android/app/src/main/java/com/demodiscord/app/mesh/BleMeshEngine.java) | If `adapter.isEnabled()` is false at that moment (Bluetooth was off or still turning on when the mesh page opened), it returns `"BLUETOOTH_OFF"` **before** `registerStateReceiver()` on line 172. So nothing listens for Bluetooth coming back on. |
| 2 | `BleLinkTransport.start()` — [BleLinkTransport.ts:122-130](../frontend/lib/mesh/transports/BleLinkTransport.ts) | On that error it removes all its native listeners (`removeListeners()`), including the `state` listener. |
| 3 | `MeshService` | It enters `status: "error"`, `errorCode: "bluetooth_off"`. It stays there until something calls `restartMesh()`. |
| 4 | User turns Bluetooth on (quick settings, or by connecting headphones) | No receiver and no JS listener exist, so **the UI never updates**. There is no re-check when the app comes back to the foreground either. `useEffect` in [MeshRoom.tsx:61](../frontend/components/mesh/MeshRoom.tsx) only starts the mesh once, when the page mounts. |
| 5 | User taps **Turn on Bluetooth** — [BleMeshPlugin.java:171-184](../frontend/android/app/src/main/java/com/demodiscord/app/mesh/BleMeshPlugin.java) | It always fires `ACTION_REQUEST_ENABLE` without checking `adapter.isEnabled()`. When Bluetooth is already on, Android shows **no dialog** and closes the request at once. It uses `startActivity` (not *for result*) and resolves at once, so the mesh is **never restarted** afterwards. The screen still says "Bluetooth is off". |

Only the small **Try again** button gets out of this state. Users naturally press the big orange **Turn on Bluetooth** button, which can never fix it. That is the loop.

The same gap exists while the mesh is running, in a smaller way: the yellow banner clears itself when Bluetooth comes back (the receiver is registered then), but its **Turn on** button has the same "fire and forget, no state check" behaviour.

### Related Bluetooth findings (headphones-specific)

| # | Severity | Finding | Where |
|---|---|---|---|
| B2 | Medium | **Audio and the mesh share the radio.** The mesh scans with `SCAN_MODE_LOW_LATENCY` and advertises with `ADVERTISE_MODE_LOW_LATENCY` + `TX_POWER_HIGH` the whole time the page is open. With A2DP headphones streaming, many chipsets stutter the audio and/or fail advertising (`onStartFailure` code 2/4). That shows the "Bluetooth advertising failed" banner. It is a different banner from the "off" one, but users will read both as "Bluetooth is broken". | BleMeshEngine.java:386-388, 565-567 |
| B3 | Low | **The headphones show up as phantom mesh peers.** Android reports *every* BLE connection on the phone to every GATT server. LE Audio earbuds, watches and earbud companion links all hit `serverCallback.onConnectionStateChange`, and each one creates a `"peripheral"` `Link` entry. They never become "up", so messages aren't affected, but the link map fills with devices that aren't phones. | BleMeshEngine.java:446-460 |
| B4 | Medium | **Possible crash when the foreground service can't start.** `MeshForegroundService` catches a failed `startForeground()` and calls `stopSelf()`. A service started with `startForegroundService()` that stops without ever calling `startForeground()` can make Android crash the app ("did not then call startForeground"). This can happen on Android 12+ if the app was backgrounded, or on Android 14+ if the Bluetooth permission was revoked. | MeshForegroundService.java:45-50 |

### Recommended fixes

1. **Native `enableBluetooth`:** if `adapter.isEnabled()` is already true, resolve with `{ alreadyOn: true }` and skip the intent. Otherwise use Capacitor's `startActivityForResult(call, intent, "enableDone")` and resolve with the real result.
2. **JS `enableBluetooth()`** ([meshSession.ts:244](../frontend/lib/mesh/meshSession.ts)): after it resolves, call `restartMesh()` if the mesh is in `error` with `bluetooth_off`.
3. **Watch Bluetooth even when start fails:** register the state receiver in `BleMeshPlugin.load()` (not only in `engine.start()`), and always send a `bluetoothState` event to JS. The JS side auto-restarts when it flips to on while in the `bluetooth_off` error.
4. **Re-check on resume:** on `visibilitychange` → visible (or Capacitor `appStateChange`), call `getState()`. If `bluetoothOn` is true while in the `bluetooth_off` error, restart.
5. **Headphones:** while the mesh is idle (no links for N minutes) or audio is playing, use `SCAN_MODE_BALANCED` / duty-cycled scanning and `ADVERTISE_MODE_BALANCED`. The existing power-mode code (`setPowerMode`) is the natural place.
6. **Phantom peers:** only create a peripheral `Link` when the device writes our CCCD or characteristic, not on any `STATE_CONNECTED`.
7. **Foreground service:** call `startForeground()` first (with a type-0 fallback), and only check permissions/state after that, so the service never stops before it is in the foreground.

---

## Issue 2: APK won't install on Nothing phones

### What I checked

I inspected the published APK (`frontend/public/downloads/demo-discord.apk`) with `aapt2` and `apksigner`:

| Check | Result | Problem? |
|---|---|---|
| Package / version | `com.demodiscord.app`, versionCode **1**, versionName 1.0 | see below |
| minSdk / targetSdk | 24 / 36 | ✅ fine for every Nothing phone (Android 12–16) |
| Native libraries (`.so`) | none | ✅ no CPU-type or 16 KB page-size problems |
| Signature | valid, **v2 only**, cert `CN=Android Debug` | ⚠️ see below |
| `debuggable` | **true** (debug build) | ⚠️ see below |
| `testOnly` | not set | ✅ |
| Manifest | `exported` set, FGS permission present | ✅ |

So the file is **not corrupt or malformed**. It installs on a clean device. The failure has to come from the phone's state or its install policy. In order of likelihood:

### Likely causes

1. **Signature conflict with an older install (most likely if the phone ever had the app).** The APK is signed with the *debug keystore of whichever PC built it* (`~/.android/debug.keystore`). If the Nothing phone once got the app from a different PC, Android Studio on another machine, or a teammate's build, the signatures differ. Android then refuses with **"App not installed as package conflicts with an existing package"**. Nothing OS often shows just **"App not installed"**. Every build uses versionCode 1, so there is also no clean way to tell versions apart.
   *Fix now:* uninstall the old app from the phone first, then install. *Fix properly:* create one release keystore, sign every build with it, and bump `versionCode` on each build.

2. **Google Play Protect blocking a debug-signed sideload.** Nothing OS ships Play Protect, which is stricter on Android 14/15. A **debuggable APK with the generic "Android Debug" certificate** that asks for camera, microphone, Bluetooth scan/advertise and a foreground service is a common target for **"App blocked to protect your device"** / **"Unsafe app blocked"**. Some versions show nothing but a failed install. Pixel/Samsung phones the developer tested on may already have Play Protect relaxed (developer mode, earlier "install anyway").
   *Fix:* ship a **release** build (`assembleRelease`, `debuggable=false`) signed with your own key. Until then, testers tap **More details → Install anyway**, or pause Play Protect scanning while installing.

3. **"Install unknown apps" granted to the wrong app.** Nothing OS asks per source app. If the APK was opened from WhatsApp/Telegram/Instagram's in-app browser, or from the Files app instead of Chrome, that app needs the permission. In-app browsers often can't hand off an APK at all.

4. **Incomplete download.** The download is 4.4 MB. On a flaky connection Chrome can save a truncated file, which gives **"There was a problem parsing the package"**.

### Also found

- **The APK on the website is stale.** It was built on **2026-10-30** (commit `acfe8f5`). The web code inside it predates the **2026-11-11** security/crash-fix audit (`5700cc2`), so phone users are running the old version.
- `apk.mjs` only ever builds **debug** (`assembleDebug`, `"build": "debug"` in apk.json). There is no release path for the website download.

### What's needed to confirm

The exact cause needs the **error text the Nothing phone shows**, or better, the output of installing over USB:

```powershell
adb install -r frontend\public\downloads\demo-discord.apk
```

That prints the real reason (e.g. `INSTALL_FAILED_UPDATE_INCOMPATIBLE` = signature conflict, `INSTALL_FAILED_VERIFICATION_FAILURE` = Play Protect, `INSTALL_PARSE_FAILED_*` = bad download).

### Recommended fixes

1. Add a release signing config (keystore kept out of git; passwords from env vars) and switch `npm run apk` to `assembleRelease`.
2. Auto-increment `versionCode` on every `npm run apk` (e.g. from a timestamp or the commit count).
3. Rebuild and republish the APK so the website ships current code.
4. On the download page, add a one-line hint: "If it says 'App not installed', uninstall the old version first; if Play Protect warns, tap More details → Install anyway."

---

## Priority

| Priority | Item |
|---|---|
| P0 | Bluetooth loop: fixes 1–4 (state check in `enableBluetooth`, auto-restart, receiver always on, re-check on resume) |
| P0 | Get the real install error from a Nothing phone (`adb install` or a screenshot) |
| P1 | Release-signed APK + versionCode bump + republish |
| P1 | Foreground-service crash guard (B4) |
| P2 | Gentler radio use while headphones are streaming (B2), phantom peers (B3) |
