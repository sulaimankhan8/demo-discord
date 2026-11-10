import { io, Socket } from "socket.io-client";
import { SOCKET_URL } from "./config";

export function getVoiceSocket(): Socket {
  return io(`${SOCKET_URL}/voice`, {
    transports: ["websocket"],
    upgrade: false,
    forceNew: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });
}
