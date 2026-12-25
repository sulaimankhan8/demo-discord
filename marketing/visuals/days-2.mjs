import { C, svg, text, line, path, rect, dot, phone, pill, cross, check, chips, code, k, esc } from "./lib.mjs";

const bits = "1011001010010111010001101011001010100110";

export default [
  // 11
  {
    title: "Android's secrets nobody puts in the BLE guide",
    sub: "Long scans get quietly weaker. More than ~7 links gets flaky.",
    takeaway: "Restart the scan every 20 minutes. Cap at 7 links, drop the weakest signal. Keep a foreground service.",
    stage: svg(
      text(40, 30, "SCAN STRENGTH OVER AN HOUR  (illustration, not measured)", { size: 16, fill: C.muted, font: "mono" }) +
      line(80, 250, 800, 250, { stroke: C.line, width: 1.5 }) +
      [0, 20, 40, 60].map((m) => line(80 + m * 12, 250, 80 + m * 12, 258, { stroke: C.line }) + text(80 + m * 12, 284, `${m} min`, { size: 16, anchor: "middle", fill: C.muted, font: "mono" })).join("") +
      path("M80,80 L440,80 L470,200 L800,205", { stroke: C.coral, width: 3 }) +
      path("M80,72 L320,72 L324,96 L330,72 L560,72 L564,96 L570,72 L800,72", { stroke: C.mint, width: 3 }) +
      text(800, 236, "never restarted: quietly weakened", { size: 18, fill: C.coral, anchor: "end" }) +
      text(80, 56, "restarted every 20 min", { size: 18, fill: C.mint }) +
      line(40, 330, 800, 330, { stroke: C.hair, width: 1.5 }) +
      text(40, 372, "MAX 7 LINKS · FULL? DROP THE WEAKEST", { size: 16, fill: C.muted, font: "mono" }) +
      Array.from({ length: 8 }, (_, i) => {
        const a = Math.PI + (i * Math.PI) / 7, x = 420 + 320 * Math.cos(a), y = 560 + 150 * Math.sin(a);
        const weak = i === 7;
        return line(420, 560, x, y, { stroke: weak ? C.coral : C.mint, width: 2.5, dash: weak ? "6 8" : "" }) +
          dot(x, y, 16, { stroke: weak ? C.coral : C.line }) +
          (weak ? text(x, y + 44, "−92 dBm · dropped", { size: 16, anchor: "end", fill: C.coral, font: "mono" }) : "");
      }).join("") +
      dot(420, 560, 30, { label: "me", size: 17, stroke: C.lime }),
      { h: 610 }
    ),
  },
  // 12
  {
    title: "iOS isn't chaotic. It's strict.",
    sub: "Same protocol, two very different personalities.",
    takeaway: "iPhones can't put our node ID in advert data, so they hide it in the device name. Android reads both.",
    stage: `
<div class="row">
<div class="box" style="flex:1"><div class="lbl" style="color:${C.mint}">Android advert</div>
<div style="font-family:'Martian Mono';font-size:17px;line-height:2.1;margin-top:12px">service <span style="color:${C.dim}">f47b…6f01</span><br>data <span style="color:${C.mint}">1a2b3c4d5e6f7a8b</span></div></div>
<div class="box" style="flex:1"><div class="lbl" style="color:${C.lilac}">iPhone advert</div>
<div style="font-family:'Martian Mono';font-size:17px;line-height:2.1;margin-top:12px">service <span style="color:${C.dim}">f47b…6f01</span><br>name <span style="color:${C.lilac}">M1a2b3c4d5e6f7a8b</span></div></div>
</div>
<table>
${[["No custom data in adverts", "node ID goes in the name"], ["Background hides your UUID", "“overflow area”, slower scans"], ["No MAC addresses", "random UUID per device"], ["No MTU request", "iOS picks (~185 bytes)"]]
        .map(([a, b]) => `<tr><td style="color:${C.ink}">${a}</td><td style="color:${C.dim};text-align:right">${b}</td></tr>`).join("")}
</table>`,
  },
  // 13
  {
    title: "We wrote the iPhone engine without a Mac",
    sub: "600+ lines of Swift, on Windows. No compiler. The working Java engine was the spec.",
    takeaway: "Mac day: build, fix a few errors, Run. iPhone in airplane mode → Android in airplane mode: “hello”.",
    stage: code([
      `${k("func", C.lilac)} centralManager(_ c: CBCentralManager,`,
      `    didDiscover p: CBPeripheral,`,
      `    advertisementData ad: [String: Any],`,
      `    rssi: NSNumber) {`,
      `  ${k("guard let", C.lilac)} id = nodeId(from: ad),`,
      `        shouldConnect(to: id) ${k("else", C.lilac)} { ${k("return", C.lilac)} }`,
      `  connect(p)  ${k("// lower ID connects, like Java", C.muted)}`,
      `}`,
    ], `BleMeshEngine.swift <span style="color:${C.coral}">● no compiler on Windows</span>`) +
      svg(
        phone(230, 110, { label: "iPhone ✈", stroke: C.lilac, glow: true }) +
        phone(610, 110, { label: "Android ✈", stroke: C.mint, glow: true }) +
        line(290, 110, 550, 110, { stroke: C.mint, width: 3, dash: "2 10", arrow: "mint" }) +
        pill(420, 80, "hello", { color: C.ink, anchor: "middle", size: 20, font: "sans", fill: C.el }),
        { h: 230 }
      ),
  },
  // 14
  {
    title: "Half of mobile dev is fighting the build",
    sub: "Capacitor 8 + Gradle 8.14 want one Java version. Exactly one.",
    takeaway: "If a step bit you once, script it or write it down. Future-you doesn't remember.",
    stage: `
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">
${[["17", "n", "too old for Capacitor 8"], ["21", "y", "the only one that works"], ["25", "n", "too new for Gradle 8.14 · ships with Android Studio"]]
        .map(([v, c, d]) => `<div class="box" style="text-align:center;${c === "y" ? `border-color:${C.mint}` : ""}"><div class="lbl">JDK</div><div style="font-family:Unbounded;font-size:54px;font-weight:600;color:${c === "y" ? C.mint : C.ink};margin:6px 0">${v}</div><div class="${c}" style="font-size:30px">${c === "y" ? "✓" : "✕"}</div><div style="color:${C.dim};font-size:18px;margin-top:8px">${d}</div></div>`).join("")}
</div>` + code([
        `${k("✕", C.coral)} INSTALL_FAILED_UPDATE_INCOMPATIBLE  ${k("signed on another PC", C.muted)}`,
        `${k("✕", C.coral)} old web code in the app            ${k("URL baked in at build", C.muted)}`,
        `${k("✕", C.coral)} static export broke the website    ${k("app build only", C.muted)}`,
        `${k("✓", C.mint)} npm run apk                         ${k("finds a JDK 21 itself", C.muted)}`,
      ]),
  },
  // 15
  {
    title: "Every byte in the header is a decision",
    sub: "A few KB per second per link. Here's where the bytes go.",
    takeaway: "Full public key in every packet, so each one verifies on its own. Signed with TTL = 0, because relays change it.",
    stage: svg(
      (() => {
        const f = [["version", 1], ["type", 1], ["ttl", 1, C.warn, "not signed: relays change it"], ["flags", 1], ["timestamp", 8], ["message ID", 8], ["sender key", 32, C.lime, "full key, not an 8-byte ID"], ["channel tag", 16], ["recipient", 8], ["length", 2], ["payload", 60, C.dim, "text or ciphertext"], ["signature", 64, C.lilac, "Ed25519, signed with ttl = 0"]];
        return f.map(([n, b, col, note], i) => {
          const y = 18 + i * 44;
          return text(170, y + 22, n, { size: 19, anchor: "end", fill: col && col !== C.dim ? C.ink : C.dim }) +
            rect(190, y + 4, Math.max(6, b * 5), 26, { fill: col || C.el, stroke: "none", r: 5 }) +
            text(200 + Math.max(6, b * 5), y + 23, `${b} B`, { size: 16, fill: C.muted, font: "mono" }) +
            (note ? text(840, y + 23, note, { size: 17, anchor: "end", fill: col }) : "");
        }).join("");
      })(),
      { h: 550 }
    ),
  },
  // 16
  {
    title: "Your friend walks in 10 minutes late",
    sub: "No server to load history from. So the phones remember.",
    takeaway: "On every new link, phones swap a Bloom filter of what they have, then send only what's missing.",
    stage: svg(
      phone(90, 160, { label: "Bob", sub: "has 200 msgs", stroke: C.mint }) +
      phone(750, 160, { label: "Carol", sub: "just arrived", stroke: C.lime }) +
      text(420, 36, "“HERE'S WHAT I HAVE”  ≤ 2 KB", { size: 16, anchor: "middle", fill: C.muted, font: "mono" }) +
      bits.split("").map((b, i) => rect(220 + (i % 20) * 20.5, 56 + Math.floor(i / 20) * 22, 16, 16, { fill: b === "1" ? C.lilac : C.s3, stroke: "none", r: 3 })).join("") +
      line(670, 150, 170, 150, { stroke: C.lilac, width: 2.5, arrow: "lilac" }) +
      line(170, 220, 670, 220, { stroke: C.mint, width: 2.5, arrow: "mint" }) +
      text(420, 256, "only what's missing: #41  #42  #43", { size: 19, anchor: "middle", fill: C.mint, font: "mono" }),
      { h: 330 }
    ) + chips(["~1% false positives", "fresh salt every time", "seq 40 → 44? ask for 41–43"]),
  },
  // 17
  {
    title: "If you create a channel, are you its server?",
    sub: "Instinct says yes. On a mesh, that's a trap.",
    takeaway: "A channel is a tag on packets. Everyone relays everything; history syncs from any member.",
    stage: svg(
      text(200, 30, "OWNER = SERVER", { size: 17, anchor: "middle", fill: C.coral, font: "mono" }) +
      text(630, 30, "CHANNEL = TAG", { size: 17, anchor: "middle", fill: C.mint, font: "mono" }) +
      line(420, 10, 420, 470, { stroke: C.hair, width: 1.5 }) +
      [0, 1, 2, 3, 4].map((i) => {
        const a = (i * 2 * Math.PI) / 5 - Math.PI / 2, x = 200 + 140 * Math.cos(a), y = 230 + 140 * Math.sin(a);
        return line(200, 230, x, y, { stroke: C.coral, width: 2, dash: "6 8" }) + dot(x, y, 20, { stroke: C.line });
      }).join("") +
      dot(200, 230, 32, { stroke: C.coral }) + cross(200, 230, 18, C.coral, 4) +
      text(200, 292, "owner", { size: 18, anchor: "middle", fill: C.coral, font: "mono" }) +
      text(200, 430, "owner leaves → channel dies", { size: 19, anchor: "middle", fill: C.coral }) +
      (() => {
        const n = [[490, 130, 1], [620, 90, 0], [760, 150, 1], [540, 270, 0], [690, 260, 1], [500, 390, 1], [740, 370, 0]];
        const e = [[0, 1], [1, 2], [0, 3], [1, 4], [2, 4], [3, 4], [3, 5], [4, 6], [5, 6]];
        return e.map(([a, b]) => line(n[a][0], n[a][1], n[b][0], n[b][1], { stroke: C.line, width: 2 })).join("") +
          n.map(([x, y, m]) => dot(x, y, 20, { stroke: m ? C.mint : C.muted, fill: m ? C.s3 : C.s1 })).join("") +
          pill(620, 180, "#team", { color: C.mint, anchor: "middle", size: 16 });
      })() +
      `<circle cx="470" cy="440" r="9" fill="${C.s3}" stroke="${C.mint}" stroke-width="2"/>` + text(488, 446, "member", { size: 17, fill: C.dim }) +
      `<circle cx="600" cy="440" r="9" fill="${C.s1}" stroke="${C.muted}" stroke-width="2"/>` + text(618, 446, "not a member, still relays", { size: 17, fill: C.dim }),
      { h: 470 }
    ),
  },
  // 18
  {
    title: "“Show channels near me” is not a 5-minute feature",
    sub: "A Bluetooth advert holds 31 bytes. Total.",
    takeaway: "Discovery moved onto the mesh. Members reset their timer when someone else announces the channel.",
    stage: svg(
      text(40, 30, "ONE BLE ADVERT", { size: 16, fill: C.muted, font: "mono" }) +
      Array.from({ length: 31 }, (_, i) => rect(40 + i * 24.5, 50, 20, 34, { fill: i < 21 ? C.el : C.s3, stroke: "none", r: 4 })).join("") +
      text(40, 118, "already used by flags + service UUID", { size: 17, fill: C.dim }) +
      text(40, 160, "#team  #city  #quiet  #local  #rescue-north …", { size: 20, fill: C.coral, font: "mono" }) +
      text(40, 194, "doesn't fit · iOS can't add data · anyone scanning would see your groups", { size: 17, fill: C.coral }),
      { h: 210 }
    ) + `<div class="box" style="display:flex;align-items:center;gap:30px">
<div style="font-family:Unbounded;font-size:86px;font-weight:600;color:${C.mint};line-height:1">21</div>
<div style="font-size:22px;color:${C.body}">announces in 20 minutes<br><span style="color:${C.dim}">from a channel with 20 members (simulation)</span></div></div>` +
      chips(["announce every 60 s + 0–15 s", "heard it? reset your timer", "private tags change hourly"]),
  },
  // 19
  {
    title: "Group encryption on a mesh",
    sub: "The hardest design call in the project.",
    takeaway: "Rotate the key when someone is removed, not when someone joins. Pick crypto your network can run.",
    stage: `<table>
<tr><th>Option</th><th style="text-align:center">Kick someone</th><th style="text-align:center">Mesh splits &amp; merges</th><th>Cost</th></tr>
${[["One fixed key", 0, 1, "tiny"], ["Sender Keys", 1, 0, "every pair must meet"], ["MLS (RFC 9420)", 1, 0, "needs one order of changes"], ["Epoch keys", 1, 1, "~100 B per member, on change"]]
        .map(([n, a, b, c], i) => `<tr${i === 3 ? ` style="background:rgba(110,231,160,0.08)"` : ""}><td style="color:${C.ink};${i === 3 ? "font-weight:600" : ""}">${n}</td><td class="${a ? "y" : "n"}" style="text-align:center;font-size:28px">${a ? "✓" : "✕"}</td><td class="${b ? "y" : "n"}" style="text-align:center;font-size:28px">${b ? "✓" : "✕"}</td><td style="color:${C.dim};font-size:19px">${c}</td></tr>`).join("")}
</table>
<div class="row"><div class="box" style="flex:1"><div class="lbl" style="color:${C.mint}">Join</div>same epoch + older keys</div><div class="box" style="flex:1"><div class="lbl" style="color:${C.coral}">Kick</div>new epoch for everyone else</div></div>`,
  },
  // 20
  {
    title: "Split-brain, on phones",
    sub: "Two admins change the key on two sides of a split mesh. They meet again. Who wins?",
    takeaway: "Every phone computes the same winner with no server. Then our simulator found two bugs in our own rule.",
    stage: svg(
      path("M40,170 L200,170", { stroke: C.line, width: 4 }) +
      path("M200,170 C250,170 260,80 320,80 L560,80 C620,80 630,170 680,170", { stroke: C.mint, width: 4 }) +
      path("M200,170 C250,170 260,260 320,260 L560,260 C620,260 630,170 680,170", { stroke: C.coral, width: 4, dash: "10 8" }) +
      path("M680,170 L800,170", { stroke: C.mint, width: 4, arrow: "mint" }) +
      text(40, 150, "epoch 4", { size: 18, fill: C.dim, font: "mono" }) +
      pill(440, 80, "side A · epoch 5 · hash 3f…", { anchor: "middle", color: C.mint, size: 17 }) +
      pill(440, 260, "side B · epoch 5 · hash 9c…", { anchor: "middle", color: C.coral, size: 17 }) +
      text(740, 210, "A wins", { size: 19, anchor: "middle", fill: C.mint, weight: 600 }) +
      text(420, 330, "higher epoch wins · tie → lower hash wins", { size: 21, anchor: "middle", fill: C.ink, font: "mono" }),
      { h: 350 }
    ) + `<div class="row">
<div class="box" style="flex:1"><div class="lbl" style="color:${C.coral}">Bug 1</div>same member-list version never agreed<div style="color:${C.mint};margin-top:8px;font-size:19px">→ lower hash wins there too</div></div>
<div class="box" style="flex:1"><div class="lbl" style="color:${C.coral}">Bug 2</div>the loser's change silently vanished<div style="color:${C.mint};margin-top:8px;font-size:19px">→ loser re-applies its last change</div></div></div>`,
  },
];
