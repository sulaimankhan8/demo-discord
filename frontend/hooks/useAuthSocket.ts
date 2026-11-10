"use client";

import { useEffect } from "react";
import { getSocket } from "@/lib/socket";

export function useAuthSocket() {
  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (!stored) return;

    let user: { id?: string; username?: string };
    try {
      user = JSON.parse(stored);
    } catch {
      localStorage.removeItem("user");
      return;
    }
    if (!user?.id || !user?.username) return;

    const socket = getSocket();

    if (!socket.connected) {
      socket.connect();
    }

    socket.emit("presence:online", {
      userId: user.id,
      username: user.username,
    });
  }, []);
}
