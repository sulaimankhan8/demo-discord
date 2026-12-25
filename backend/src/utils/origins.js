import { ENV } from "./env.js";

// The phone and desktop apps serve their pages from these fixed addresses.
const APP_ORIGINS = [
  "https://localhost", // Android
  "http://localhost", // Android, development builds
  "capacitor://localhost", // iOS
  "http://wails.localhost", // Windows desktop
  "wails://wails", // macOS and Linux desktop
];

/** Requests without an Origin header don't come from a web page, so there is nothing to block. */
export function isAllowedOrigin(origin) {
  if (!origin || ENV.CORS_ORIGINS.includes("*")) return true;
  return ENV.CORS_ORIGINS.includes(origin) || APP_ORIGINS.includes(origin);
}
