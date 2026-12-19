"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { soundFx } from "@/lib/soundFx";
import DownloadApp from "@/components/DownloadApp";
import { API_URL } from "@/lib/config";
import { installBackButton, useBackClose } from "@/lib/backButton";
import {
  MAX_NAME_LENGTH,
  canRename,
  createProfile,
  formatRenameDate,
  inNameGrace,
  loadProfile,
  nextRenameAt,
  offlineUser,
  renameProfile,
  type Profile,
} from "@/lib/profile";

export default function Page() {
  const [profile, setProfile] = useState<Profile | null>(null);
  /** False until the saved profile has been read (localStorage is only there after mount). */
  const [ready, setReady] = useState(false);
  const [username, setUsername] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The server didn't answer: let the user pick offline instead of switching silently. */
  const [serverDown, setServerDown] = useState<null | "no_internet" | "no_answer">(null);
  /** For "you can change your name on …"; refreshed whenever the page reads the profile. */
  const [now, setNow] = useState(() => Date.now());
  const router = useRouter();

  useEffect(() => {
    // localStorage is only readable after mount (SSR/prerender has none).
    setProfile(loadProfile());
    setNow(Date.now());
    setReady(true);
    void installBackButton();
  }, []);
  useBackClose(renaming, () => {
    setRenaming(false);
    setError(null);
  });

  const getAvatarColor = (name: string) => {
    if (!name) return "var(--avatar-0)";
    const colors = ["var(--avatar-0)", "var(--avatar-1)", "var(--avatar-2)", "var(--avatar-3)", "var(--avatar-4)", "var(--avatar-5)"];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
  };

  /** The saved profile, or a new one from the name typed in (first launch only). */
  const ensureProfile = (): Profile | null => {
    if (profile) return profile;
    const created = createProfile(username);
    if (!created) {
      setError("Please enter a display username.");
      return null;
    }
    setProfile(created);
    return created;
  };

  /** Opens the offline mesh as this device's offline user (same id every time). */
  const enterOffline = () => {
    const p = ensureProfile();
    if (!p) return;
    localStorage.setItem("user", JSON.stringify(offlineUser(p)));
    soundFx.playJoin();
    router.push("/mesh");
  };

  const enterWorkspace = async () => {
    const p = ensureProfile();
    if (!p) return;
    setError(null);
    setServerDown(null);
    soundFx.playPop();

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setServerDown("no_internet");
      return;
    }

    setLoading(true);
    // Don't hang when the backend is unreachable: give up after 4 s and offer the offline mesh.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: p.name }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Status ${res.status}`);
      const user = await res.json();
      localStorage.setItem("user", JSON.stringify(user));
      soundFx.playJoin();
      router.push("/chat");
    } catch (err) {
      console.warn("Backend unreachable:", err);
      setServerDown("no_answer");
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  };

  const startRename = () => {
    if (!profile) return;
    setUsername(profile.name);
    setError(null);
    setNow(Date.now());
    setRenaming(true);
  };

  const saveRename = () => {
    const result = renameProfile(username);
    if (result.ok) {
      setProfile(result.profile);
      // Keep an offline session's name in step; a server account keeps its own name.
      try {
        const current = JSON.parse(localStorage.getItem("user") ?? "null") as { id?: string } | null;
        if (current?.id === result.profile.localId) {
          localStorage.setItem("user", JSON.stringify(offlineUser(result.profile)));
        }
      } catch {
        // No saved session to update.
      }
      setRenaming(false);
      setError(null);
      return;
    }
    if (result.reason === "same") setRenaming(false);
    else if (result.reason === "cooldown") setError(`You can change your name again on ${formatRenameDate(result.nextAt)}.`);
    else setError("Please enter a display username.");
  };

  const shownName = profile && !renaming ? profile.name : username;
  const renameOpen = profile ? canRename(profile, now) : false;
  const grace = profile ? inNameGrace(profile, now) : false;

  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-4 font-sans text-ink select-none relative">
      {/* Get the Android app: first thing on the page */}
      <div className="w-full max-w-[400px] mb-4 relative z-10">
        <DownloadApp />
      </div>

      {/* Studio Hairline Card */}
      <div className="w-full max-w-[400px] panel rounded-[28px] p-8 relative z-10">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div
            className="w-16 h-16 rounded-[20px] flex items-center justify-center text-white text-2xl font-bold font-display mb-4 shadow-lg border border-white/10 transition-colors duration-200"
            style={{ backgroundColor: getAvatarColor(shownName) }}
          >
            {shownName ? shownName.charAt(0).toUpperCase() : (
              <svg className="w-7 h-7 fill-none stroke-current" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            )}
          </div>

          <h1 className="font-display font-semibold text-[26px] md:text-4xl leading-[1.05] tracking-[-0.02em] text-white">
            Realtime Workspace
          </h1>
          <p className="text-xs text-dim mt-1 font-mono">
            SFU WebRTC Voice & Distributed Stream Engine
          </p>
        </div>

        {error && (
          <div className="mb-4 p-2.5 bg-danger/10 border border-danger/30 rounded-lg text-danger text-xs text-center font-medium">
            {error}
          </div>
        )}

        {serverDown && (
          <div role="status" className="mb-4 p-3 bg-warn/10 border border-warn/30 rounded-lg text-warn text-xs">
            <p className="font-medium text-center">
              {serverDown === "no_internet"
                ? "This phone has no internet connection."
                : "The server isn't answering right now."}
            </p>
            <p className="mt-1 text-center text-[11px] opacity-90">The offline mesh still works phone to phone.</p>
            <div className="mt-2.5 flex gap-2">
              <button
                onClick={enterOffline}
                className="flex-1 py-1.5 rounded-md bg-mesh/15 hover:bg-mesh/25 border border-mesh/40 text-mesh font-semibold transition cursor-pointer"
              >
                Use offline mesh
              </button>
              <button
                onClick={() => void enterWorkspace()}
                disabled={loading}
                className="flex-1 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.1] text-ink font-semibold transition cursor-pointer disabled:opacity-50"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {!ready ? (
          <div className="h-[168px]" aria-hidden="true" />
        ) : (
          <div className="space-y-4">
            {profile && !renaming ? (
              // Returning: the name was picked before, so don't ask again.
              <div className="text-center">
                <p className="text-[11px] font-semibold text-dim uppercase tracking-wider">Continue as</p>
                <p className="mt-1 text-lg font-semibold text-white break-words">{profile.name}</p>
                {renameOpen ? (
                  <button
                    onClick={startRename}
                    className="mt-1 text-[11px] text-muted hover:text-ink underline underline-offset-2 cursor-pointer"
                  >
                    Change name
                  </button>
                ) : (
                  <p className="mt-1 text-[11px] text-muted">
                    You can change your name on {formatRenameDate(nextRenameAt(profile, now))}
                  </p>
                )}
              </div>
            ) : (
              <div>
                <label htmlFor="display-name" className="block text-[11px] font-semibold text-dim uppercase tracking-wider mb-2">
                  {renaming ? "New name" : "Pick a name"}
                </label>
                <input
                  id="display-name"
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    if (renaming) saveRename();
                    else void enterWorkspace();
                  }}
                  placeholder="e.g. Alex, Neo, Trinity"
                  maxLength={MAX_NAME_LENGTH}
                  className="w-full px-3.5 py-2.5 well focus:border-accent focus:ring-2 focus:ring-accent/20 rounded-[14px] text-sm text-white placeholder-muted outline-none transition font-medium"
                  autoFocus
                />
                <p className="mt-2 text-[11px] text-muted leading-relaxed">
                  {renaming
                    ? grace
                      ? "Fixing a typo? Changes in your first 10 minutes are free."
                      : "People see “old name is now new name”. After this you can't change it again for 7 days."
                    : "Saved on this device, so you won't be asked again. Changing it later is limited to once a week."}
                </p>
                {renaming && (
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={saveRename}
                      disabled={!username.trim()}
                      className="flex-1 py-2 bg-accent hover:bg-accent-hover brut disabled:opacity-50 text-on-accent font-semibold rounded-lg text-sm transition cursor-pointer"
                    >
                      Save name
                    </button>
                    <button
                      onClick={() => {
                        setRenaming(false);
                        setError(null);
                      }}
                      className="flex-1 py-2 bg-white/[0.06] hover:bg-white/[0.1] text-ink font-semibold rounded-lg text-sm transition cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}

            {!renaming && (
              <>
                <button
                  onClick={() => void enterWorkspace()}
                  disabled={loading || (!profile && !username.trim())}
                  className="w-full py-2.5 bg-accent hover:bg-accent-hover brut disabled:opacity-50 disabled:cursor-not-allowed text-on-accent font-semibold rounded-lg text-sm transition shadow-md shadow-accent/20 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                >
                  {loading ? <span>Connecting...</span> : <span>Enter Workspace →</span>}
                </button>

                <button
                  onClick={enterOffline}
                  disabled={!profile && !username.trim()}
                  className="w-full py-2.5 bg-mesh/10 hover:bg-mesh/15 border border-mesh/40 text-mesh font-semibold rounded-[14px] text-sm transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Enter offline · Bluetooth mesh</span>
                </button>
                <p className="text-[11px] text-muted text-center leading-relaxed">
                  No internet or server? The offline mesh works phone to phone over Bluetooth.
                </p>
              </>
            )}
          </div>
        )}

        {/* Telemetry Footer */}
        <div className="mt-6 pt-4 border-t border-white/[0.05] flex items-center justify-between text-[10px] text-muted font-mono">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-ok" />
            <span>SFU Node Ready</span>
          </div>
          <span>Mediasoup v3 • Redis</span>
        </div>
      </div>
    </div>
  );
}
