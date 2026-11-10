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
