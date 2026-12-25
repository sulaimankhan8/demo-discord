/**
 * Backend endpoints, resolved once.
 *
 * NEXT_PUBLIC_API_URL / NEXT_PUBLIC_SOCKET_URL are baked in at build time
 * (see .env.capacitor.example / .env.desktop.example); local dev falls back
 * to the backend's default port.
 */
export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || API_URL;

/**
 * Optional TURN relay for people whose network blocks the voice ports. The voice server has a
 * public address and accepts UDP and TCP, so calls work without one. These values are public:
 * anyone can read them in the website's code.
 */
const TURN_URL = process.env.NEXT_PUBLIC_TURN_URL;

export const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  ...(TURN_URL
    ? [
        {
          urls: TURN_URL.split(","),
          username: process.env.NEXT_PUBLIC_TURN_USERNAME ?? "",
          credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL ?? "",
        },
      ]
    : []),
];
