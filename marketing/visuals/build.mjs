// Builds one HTML page per day, then screenshots each one to PNG with headless Chrome.
// Usage: node build.mjs [day ...]   (no days = all)
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { card } from "./card.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const days = [];
for (const f of ["days-1.mjs", "days-2.mjs", "days-3.mjs", "days-4.mjs"]) {
  if (existsSync(join(here, f))) days.push(...(await import(pathToFileURL(join(here, f)))).default);
}

// The phrase in each day's headline that's drawn in mint.
const HIGHLIGHT = [
  "the internet dies", "become one", "routing tables", "flooding", "broadcast storm",
  "stupid", "fake phone", "status=133", "twice", "depends on the link",
  "nobody puts in the BLE guide", "strict", "without a Mac", "fighting the build", "a decision",
  "10 minutes late", "its server", "not a 5-minute feature", "on a mesh", "Split-brain",
  "let anyone in", "nearly missed", "rolled back", "became a feature", "almost broke",
  "“online”", "a tool", "hardening", "three platforms", "no internet",
  "a real phone",
];

const htmlDir = join(here, "html"), pngDir = join(here, "png");
mkdirSync(htmlDir, { recursive: true });
mkdirSync(pngDir, { recursive: true });

const chrome = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].find(existsSync);

const want = process.argv.slice(2).map(Number);
const flags = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1080,1350", "--virtual-time-budget=6000"];

days.forEach((d, i) => {
  const day = i + 1;
  if (want.length && !want.includes(day)) return;
  const name = `day-${String(day).padStart(2, "0")}`;
  const file = join(htmlDir, `${name}.html`);
  writeFileSync(file, card({ day, hl: HIGHLIGHT[i], ...d }));
  const url = pathToFileURL(file).href;
  execFileSync(chrome, [...flags, `--screenshot=${join(pngDir, `${name}.png`)}`, url], { stdio: "ignore" });
  const dom = execFileSync(chrome, [...flags, "--dump-dom", url], { encoding: "utf8" });
  const over = /data-overflow="([^"]*)"/.exec(dom)?.[1] ?? "unknown";
  const zoom = /data-zoom="([^"]*)"/.exec(dom)?.[1] ?? "?";
  console.log(`${name}  overflow: ${over}  scale: ${zoom}`);
});
