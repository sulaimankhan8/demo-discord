"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import DownloadApp from "@/components/DownloadApp";
import { useServerStatus } from "@/hooks/useServerStatus";

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<{ id?: string; username?: string } | null>(null);

  useEffect(() => {
    const rawUser = localStorage.getItem("user");
    if (!rawUser) {
      router.push("/");
    } else {
      try {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount (SSR/prerender has none), so this hydration must run in an effect.
        setUser(JSON.parse(rawUser));
      } catch {
        router.push("/");
      }
    }
  }, [router]);
  const server = useServerStatus();

  if (!user) return null;

  return (
    <AppShell activeChannel="dashboard" onlineCount={1}>
      <div className="h-full w-full bg-surface-2 text-ink font-sans flex flex-col justify-between p-8 overflow-y-auto select-none">
        {/* TOP BANNER */}
        <header className="max-w-4xl w-full mx-auto flex items-center justify-between pb-6 border-b border-white/[0.05]">
          <div>
            <h1 className="font-display font-semibold text-[26px] md:text-4xl leading-[1.05] tracking-[-0.02em] text-white">
              Welcome back, {user.username}
            </h1>
            <p className="text-xs text-dim mt-0.5 font-mono">
              Realtime Distributed Cluster • Node 01
            </p>
          </div>

          {/* The real server state (docs/15); it used to say "connected" all the time. */}
          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-md text-xs font-mono ${
              server === "online"
                ? "bg-ok/15 border border-ok/30 text-ok"
                : server === "connecting"
                  ? "bg-white/[0.04] border border-white/[0.08] text-dim"
                  : "bg-warn/10 border border-warn/30 text-warn"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                server === "online" ? "bg-ok animate-pulse" : server === "connecting" ? "bg-muted" : "bg-warn"
              }`}
            />
            <span>
              {server === "online" ? "Server connected" : server === "connecting" ? "Connecting…" : "Can't reach the server"}
            </span>
          </div>
        </header>

        {/* Get the Android app */}
        <div className="max-w-4xl w-full mx-auto mt-6">
          <DownloadApp />
        </div>

        {/* CHANNEL SELECTION CARDS */}
        <main className="max-w-4xl w-full mx-auto my-auto py-8">
          <div className="mb-6">
            <h2 className="text-sm font-semibold text-dim uppercase tracking-wider">
              Available Workspaces & Stages
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* TEXT STREAM CARD */}
            <Link
              href="/chat"
              className="group panel hover:border-accent/50 rounded-[26px] p-6 transition-all duration-200 shadow-lg flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="w-10 h-10 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center mb-4 text-accent">
                  <svg className="w-5 h-5 fill-none stroke-current" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <h3 className="text-base font-bold text-white group-hover:text-accent transition-colors flex items-center gap-2">
                  <span># general-chat</span>
                  <span className="text-[10px] bg-accent/20 text-accent font-mono px-2 py-0.5 rounded">
                    Stream Active
                  </span>
                </h3>
                <p className="text-xs text-dim mt-2 leading-relaxed">
                  Real-time distributed messaging with 64-bit Snowflake cursor pagination, typing indicators, and Redis Streams persistence.
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between pt-3 border-t border-white/[0.05] text-xs font-semibold text-accent">
                <span>Enter Chat Stream</span>
                <span className="group-hover:translate-x-1 transition-transform font-mono">→</span>
              </div>
            </Link>

            {/* STAGE VOICE CARD */}
            <Link
              href="/voice"
              className="group panel hover:border-voice/50 rounded-[26px] p-6 transition-all duration-200 shadow-lg flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="w-10 h-10 rounded-lg bg-voice/15 border border-voice/30 flex items-center justify-center mb-4 text-voice">
                  <svg className="w-5 h-5 fill-none stroke-current" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                </div>
                <h3 className="text-base font-bold text-white group-hover:text-voice transition-colors flex items-center gap-2">
                  <span>global-voice</span>
                  <span className="text-[10px] bg-voice/20 text-voice font-mono px-2 py-0.5 rounded">
                    SFU WebRTC
                  </span>
                </h3>
                <p className="text-xs text-dim mt-2 leading-relaxed">
                  Studio multi-peer audio and video routing with Mediasoup C++ worker pool, in-place acoustic active speaker detection, and SVC layers.
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between pt-3 border-t border-white/[0.05] text-xs font-semibold text-voice">
                <span>Connect to Stage</span>
                <span className="group-hover:translate-x-1 transition-transform font-mono">→</span>
              </div>
            </Link>
          </div>
        </main>

        {/* FOOTER */}
        <footer className="max-w-4xl w-full mx-auto text-center text-[11px] text-muted font-mono pt-4 border-t border-white/[0.05]">
          Realtime Architecture • Next.js 16 • React 19 • Mediasoup v3 • Redis Streams
        </footer>
      </div>
    </AppShell>
  );
}