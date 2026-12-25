import { C, chips } from "./lib.mjs";

// Bonus days after the 30-day series (day 31 onward).

const FIXED = { label: "FIXED", color: C.mint };
const NEXT = { label: "NEXT", color: C.warn };
const OPEN = { label: "OPEN", color: C.coral };

const bugs = [
  ["🔵", "“Turn on Bluetooth”, while it was on", "watches Bluetooth, restarts by itself", FIXED],
  ["🎧", "Headphones listed as mesh peers", "only phones that subscribe become links", FIXED],
  ["🎧", "Music stutters while it searches", "back off the radio while audio plays", NEXT],
  ["🔑", "Backup restore made the phone a new person", "no backups, never overwrite, warn the user", FIXED],
  ["👤", "Asked for a name on every launch", "pick once, rename once a week", FIXED],
  ["📶", "“● ONLINE” with the server down", "“No server” · “Not sent · Retry”", FIXED],
  ["◀", "Back button closed the whole app", "closes the open panel first", FIXED],
  ["⌨", "Tab bar rode up on the keyboard", "hides while you type", FIXED],
  ["📦", "APK won't install on Nothing phones", "need the exact error message", OPEN],
];

const row = ([icon, bug, fix, s]) => `<div style="display:grid;grid-template-columns:44px 1fr auto;gap:16px;align-items:center;padding:13px 4px;border-top:1px solid ${C.hair}">
<span style="font-size:26px;text-align:center">${icon}</span>
<div><div style="font-size:22px;color:${C.ink};font-weight:500;line-height:1.25">${bug}</div><div style="font-size:18px;color:${C.dim};margin-top:3px">→ ${fix}</div></div>
<span style="font-family:'Martian Mono';font-size:15px;letter-spacing:.06em;color:${s.color};border:1.5px solid ${s.color};border-radius:999px;padding:6px 12px;white-space:nowrap">${s.label}</span></div>`;

export default [
  // 31
  {
    title: "We tested it on a real phone. Here's what broke.",
    sub: "One afternoon, one Realme on Android 15, headphones on. 193 tests green the whole time.",
    takeaway: "A simulator proves the protocol. Only a real phone, with real headphones and a real backup history, proves the app.",
    stage: `<div><div class="lbl" style="margin-bottom:6px">Bug board</div>${bugs.map(row).join("")}</div>
${chips(["7 fixed", "1 next", "1 open"])}`,
  },
];
