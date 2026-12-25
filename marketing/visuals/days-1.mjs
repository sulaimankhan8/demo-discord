import { C, svg, text, line, path, rect, dot, phone, pill, cross, check, chips, code, k, esc } from "./lib.mjs";

const cloud = (cx, cy, s, stroke) =>
  path(`M${cx - 70 * s},${cy + 30 * s} a${32 * s},${32 * s} 0 0 1 ${6 * s},${-62 * s} a${44 * s},${44 * s} 0 0 1 ${84 * s},${-14 * s} a${34 * s},${34 * s} 0 0 1 ${58 * s},${30 * s} a${24 * s},${24 * s} 0 0 1 ${-6 * s},${46 * s} z`, { stroke, width: 3, fill: C.s2 });

export default [
  // 1
  {
    title: "What happens to your chat app when the internet dies?",
    sub: "It stops. So we built a channel that doesn't need it.",
    takeaway: "Phones relay messages for each other over Bluetooth. No internet, no server, no SIM.",
    stage: svg(
      cloud(420, 120, 1, C.muted) + cross(424, 118, 26, C.coral, 6) +
      text(420, 214, "no internet · no server · no SIM", { size: 22, anchor: "middle", fill: C.dim, font: "mono" }) +
      [[90, 400], [255, 330], [420, 400], [585, 330], [750, 400]].map(([x, y], i, a) =>
        (i < a.length - 1 ? line(x + 36, y, a[i + 1][0] - 36, a[i + 1][1], { stroke: C.mint, width: 3, dash: "2 10" }) +
          text((x + a[i + 1][0]) / 2, 270, `hop ${i + 1}`, { size: 17, anchor: "middle", fill: C.mint, font: "mono" }) : "") +
        phone(x, y, {
          stroke: i === 0 ? C.lime : i === 4 ? C.mint : C.line,
          glow: i === 0 || i === 4,
          label: ["you", "stranger", "stranger", "stranger", "your friend"][i],
          sub: i === 0 ? "" : i === 4 ? "~80 m away" : "~20 m",
        })
      ).join(""),
      { h: 540 }
    ),
  },
  // 2
  {
    title: "A browser can connect to a heart-rate strap. It can't become one.",
    sub: "A mesh phone has to advertise and scan at the same time.",
    takeaway: "So: the same Next.js app, wrapped in Capacitor, with a native radio plugin per platform.",
    stage: `<table>
<tr><th>Needed for a mesh</th><th style="text-align:center">Web Bluetooth</th><th style="text-align:center">App + native plugin</th></tr>
${[["Advertise: “I’m here”"], ["Accept incoming connections"], ["Keep running, screen off"], ["Work on iPhone"]]
        .map(([r]) => `<tr><td>${r}</td><td class="n" style="text-align:center;font-size:30px">✕</td><td class="y" style="text-align:center;font-size:30px">✓</td></tr>`).join("")}
</table>
<div class="box" style="display:flex;justify-content:space-between;align-items:center;gap:20px">
<span style="font-size:22px">Rule #1 from day one</span>
<span style="font-family:'Martian Mono';font-size:19px;color:${C.lime}">Text Chat &amp; Voice stay untouched</span></div>`,
  },
  // 3
  {
    title: "We built routing tables for a crowd of moving phones",
    sub: "Route discovery, A → B → C → D, ack every hop. Very TCP.",
    takeaway: "We spent more bytes maintaining the map than delivering the mail. So we rolled it back.",
    stage: svg(
      text(200, 40, "THE WHITEBOARD", { size: 17, anchor: "middle", fill: C.muted, font: "mono" }) +
      text(630, 40, "THE ROOM, 20 s LATER", { size: 17, anchor: "middle", fill: C.muted, font: "mono" }) +
      line(420, 20, 420, 520, { stroke: C.hair, width: 1.5 }) +
      // left: neat path
      [[60, 170], [150, 170], [240, 170], [330, 170]].map(([x, y], i, a) =>
        (i < 3 ? line(x + 26, y, a[i + 1][0] - 30, y, { stroke: C.lime, width: 3, arrow: "lime" }) : "") +
        dot(x, y, 26, { label: "ABCD"[i], stroke: C.lime })).join("") +
      rect(40, 260, 320, 200, { fill: C.s0 }) +
      text(60, 300, "route table @ A", { size: 17, fill: C.muted, font: "mono" }) +
      text(60, 345, "D → via B   3 hops", { size: 19, fill: C.body, font: "mono" }) +
      text(60, 385, "C → via B   2 hops", { size: 19, fill: C.body, font: "mono" }) +
      text(60, 425, "B → direct  1 hop", { size: 19, fill: C.body, font: "mono" }) +
      // right: chaos
      [[480, 120], [700, 110], [560, 290], [760, 330], [500, 440], [660, 470]].map(([x, y], i) =>
        dot(x, y, 26, { label: "ABCDEF"[i], stroke: i < 4 ? C.line : C.muted })).join("") +
      line(506, 125, 674, 112, { stroke: C.coral, width: 2.5, dash: "8 8" }) + cross(590, 118, 11) +
      line(690, 136, 580, 266, { stroke: C.coral, width: 2.5, dash: "8 8" }) + cross(635, 200, 11) +
      line(585, 300, 734, 324, { stroke: C.mint, width: 2.5 }) +
      line(515, 418, 548, 314, { stroke: C.mint, width: 2.5 }) +
      line(526, 446, 634, 466, { stroke: C.mint, width: 2.5 }) +
      pill(630, 380, "route stale", { color: C.coral, size: 18, anchor: "middle" }) +
      text(630, 530, "re-discovery traffic > the message", { size: 19, anchor: "middle", fill: C.dim }),
      { h: 550 }
    ),
  },
  // 4
  {
    title: "The dumb algorithm that won: flooding",
    sub: "No map. No routes. Every phone relays everything.",
    takeaway: "Meshtastic and Bitchat flood too. In a mesh, dumb and everywhere beats smart and fragile.",
    stage: code([
      `${k("seen", C.lilac)}(packet.id)      ${k("→ drop", C.muted)}`,
      `${k("!verify", C.lilac)}(signature)   ${k("→ drop", C.muted)}`,
      `${k("for me?", C.lilac)}              ${k("→ show it", C.muted)}`,
      `${k("ttl > 1", C.lilac)}              ${k("→ send to every other link, ttl − 1", C.mint)}`,
    ], "router.ts · the whole idea") +
      svg(
        // rings
        `<circle cx="420" cy="170" r="105" fill="none" stroke="${C.hair}" stroke-width="2" stroke-dasharray="4 8"/>` +
        `<circle cx="420" cy="170" r="200" fill="none" stroke="${C.hair}" stroke-width="2" stroke-dasharray="4 8"/>` +
        (() => {
          const p1 = (a) => { const r = (a * Math.PI) / 180; return [420 + 105 * Math.cos(r), 170 + 105 * Math.sin(r) * 0.7]; };
          const p2 = (a) => { const r = (a * Math.PI) / 180; return [420 + 200 * Math.cos(r), 170 + 200 * Math.sin(r) * 0.6]; };
          const ring2 = [[-120, -90], [-60, -90], [0, 30], [60, 30], [120, 150], [180, 150]];
          let s = "";
          [-90, 30, 150].forEach((a) => { const [x, y] = p1(a); s += line(420, 170, x, y, { stroke: C.mint, width: 2.5 }); });
          ring2.forEach(([a, from]) => { const [fx, fy] = p1(from), [x, y] = p2(a); s += line(fx, fy, x, y, { stroke: C.mint, width: 2, dash: "3 7" }); });
          { const [fx, fy] = p1(-90), [x, y] = p2(0); s += line(fx, fy, x, y, { stroke: C.coral, width: 2, dash: "3 7" }); }
          [-90, 30, 150].forEach((a) => { const [x, y] = p1(a); s += dot(x, y, 20, { label: "1", size: 17, stroke: C.mint }); });
          ring2.forEach(([a], i) => { const [x, y] = p2(a); s += dot(x, y, 20, { label: "2", size: 17, stroke: i === 2 ? C.coral : C.line }); });
          return s;
        })() +
        dot(420, 170, 26, { label: "A", stroke: C.lime }) +
        text(780, 290, "2nd copy → dropped", { size: 17, fill: C.coral, font: "mono", anchor: "end" }),
        { h: 330 }
      ) +
      chips(["TTL 7", "seen-cache 10,000 IDs · 15 min", "random 8-byte IDs"]),
  },
  // 5
  {
    title: "Flooding's classic failure: the broadcast storm",
    sub: "Five neighbours hear a message in the same millisecond, and relay in the same millisecond.",
    takeaway: "80 ms is nothing to a human. To a radio it's the difference between a conversation and a crowd shouting.",
    stage: svg(
      text(40, 40, "WITHOUT JITTER", { size: 17, fill: C.muted, font: "mono" }) +
      [0, 1, 2, 3, 4].map((i) => rect(150 + i * 4, 70 + i * 22, 90, 16, { fill: C.coral, stroke: "none", r: 4 })).join("") +
      text(290, 130, "all relay at t = 0 → collisions", { size: 20, fill: C.coral }) +
      line(40, 200, 800, 200, { stroke: C.hair, width: 1.5 }) +
      text(40, 260, "WITH 10–80 ms RANDOM JITTER", { size: 17, fill: C.muted, font: "mono" }) +
      [[22, 0], [61, 1], [38, 2], [77, 3], [12, 4]].map(([ms, i]) =>
        rect(110 + ms * 8.4, 290 + i * 26, 70, 18, { fill: C.mint, stroke: "none", r: 4 })).join("") +
      line(110, 440, 782, 440, { stroke: C.line, width: 1.5 }) +
      [0, 20, 40, 60, 80].map((ms) => line(110 + ms * 8.4, 440, 110 + ms * 8.4, 450, { stroke: C.line }) +
        text(110 + ms * 8.4, 478, `${ms} ms`, { size: 16, anchor: "middle", fill: C.muted, font: "mono" })).join(""),
      { h: 500 }
    ) + chips(["+ token bucket: ≤ 20 packets / s per phone"], C.mint),
  },
  // 6
  {
    title: "The best decision: make the native code stupid",
    sub: "One shared brain in TypeScript. Thin radio drivers underneath.",
    takeaway: "TypeScript is the post office. Native code is the delivery van. The van doesn't read the letters.",
    stage: `
<div class="box" style="text-align:center;padding:16px;color:${C.dim}">UI · Next.js (same on every platform)</div>
<div class="box" style="border-color:${C.mint};padding:26px">
  <div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-family:Unbounded;font-weight:600;font-size:26px;color:${C.ink}">TypeScript mesh core</b><span class="lbl" style="color:${C.mint}">the post office</span></div>
  <div class="chips" style="justify-content:flex-start;margin-top:18px">${["packets", "routing", "dedup", "signatures", "encryption", "sync", "storage"].map((t) => `<span class="chip">${t}</span>`).join("")}</div>
</div>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">
${[["Java", "Android"], ["Swift", "iPhone"], ["Go", "Windows"]].map(([l, p]) => `<div class="box" style="text-align:center;padding:18px"><div style="font-family:Unbounded;font-size:22px;color:${C.ink}">${l}</div><div style="color:${C.muted};font-size:18px;margin-top:6px">${p}</div></div>`).join("")}
</div>
<div style="display:flex;justify-content:space-between;align-items:center;margin-top:-6px">
<span style="font-family:'Martian Mono';font-size:18px;color:${C.dim}">find phones · keep links · move bytes</span><span class="lbl" style="color:${C.lilac}">the delivery van</span></div>
<div class="box" style="text-align:center;padding:14px;color:${C.muted};font-family:'Martian Mono';font-size:17px">Bluetooth radio · 11 functions + 4 events, identical on all three</div>`,
  },
  // 7
  {
    title: "Every browser tab became a fake phone",
    sub: "We built the mesh before we touched a real phone.",
    takeaway: "When real phones arrived, routing, sync and signing had passed 28 tests. Only the radio was left to debug.",
    stage: svg(
      [0, 1, 2].map((i) => {
        const x = 30 + i * 275;
        return rect(x, 20, 240, 200, { fill: C.s0 }) +
          rect(x, 20, 240, 36, { fill: C.s3, stroke: "none", r: 10 }) +
          [0, 1, 2].map((d) => `<circle cx="${x + 20 + d * 18}" cy="38" r="5" fill="${C.muted}"/>`).join("") +
          text(x + 120, 100, `Phone ${"ABC"[i]}`, { size: 24, anchor: "middle", fill: C.ink, weight: 600 }) +
          text(x + 120, 130, `position ${i + 1}`, { size: 16, anchor: "middle", fill: C.muted, font: "mono" }) +
          (i === 2 ? pill(x + 120, 180, "hello · 2 hops", { color: C.mint, anchor: "middle", size: 17 }) : "") +
          (i === 0 ? pill(x + 120, 180, "sent: hello", { color: C.lime, anchor: "middle", size: 17 }) : "") +
          (i === 1 ? pill(x + 120, 180, "relayed 1", { color: C.dim, anchor: "middle", size: 17 }) : "");
      }).join("") +
      line(272, 120, 302, 120, { stroke: C.mint, width: 3, arrow: "mint" }) +
      line(547, 120, 577, 120, { stroke: C.mint, width: 3, arrow: "mint" }) +
      text(420, 262, "A only “sees” B · B sees C · BroadcastChannel between tabs", { size: 18, anchor: "middle", fill: C.dim }),
      { h: 280 }
    ) + `<div class="box"><div class="lbl" style="margin-bottom:16px">One interface: LinkTransport</div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:21px">
${[["DevLink", "browser tabs"], ["BLE", "real phones"], ["Bridge", "internet relay"], ["Composite", "BLE + bridge"]].map(([a, b]) => `<div style="background:${C.s3};border-radius:12px;padding:14px 18px"><b style="color:${C.ink}">${a}</b> <span style="color:${C.muted}">· ${b}</span></div>`).join("")}
</div></div>`,
  },
  // 8
  {
    title: "status=133",
    sub: "Android Bluetooth's most famous error. No message, no reason, years of Stack Overflow threads.",
    takeaway: "We didn't fix 133. Nobody does. We designed a retry policy that makes failure normal.",
    stage: code([
      `${k("D BleMesh", C.muted)}  connect c:5A:1F:··:22`,
      `${k("E BleMesh", C.coral)}  onConnectionStateChange ${k("status=133", C.coral)}`,
      `${k("D BleMesh", C.muted)}  close gatt · cooldown 10 s`,
      `${k("D BleMesh", C.muted)}  connect c:7C:09:··:E1`,
      `${k("D BleMesh", C.muted)}  mtu 517 · services ok · notify on`,
      `${k("I BleMesh", C.mint)}  linkUp c:7C:09:··:E1 ${k("maxFrame=514", C.mint)}`,
    ], "adb logcat -s BleMesh") +
      `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:21px">
${["1 connection attempt at a time", "give up after 12 s", "10 s cooldown per failed phone", "always clean up on failure", "every callback on one thread"].map((t, i) => `<div class="box" style="padding:16px 20px${i === 4 ? ";grid-column:span 2;text-align:center" : ""}"><span style="color:${C.mint};font-family:'Martian Mono';margin-right:10px">${i + 1}</span>${t}</div>`).join("")}
</div>`,
  },
  // 9
  {
    title: "Two phones. Two links. Every message twice.",
    sub: "Every phone advertises and scans, so A connects to B while B connects to A.",
    takeaway: "Lower ID connects; the other waits 15 s, then connects anyway. Leader election for two phones.",
    stage: svg(
      text(200, 30, "BEFORE", { size: 17, anchor: "middle", fill: C.muted, font: "mono" }) +
      text(630, 30, "AFTER", { size: 17, anchor: "middle", fill: C.muted, font: "mono" }) +
      phone(90, 130, { label: "A" }) + phone(310, 130, { label: "B" }) +
      path("M130,105 C180,80 230,80 270,105", { stroke: C.coral, width: 3, arrow: "coral" }) +
      path("M270,160 C230,185 180,185 130,160", { stroke: C.coral, width: 3, arrow: "coral" }) +
      text(200, 262, "2 links · messages twice", { size: 19, anchor: "middle", fill: C.coral }) +
      phone(520, 130, { label: "A", sub: "id 3a91…", stroke: C.lime }) + phone(740, 130, { label: "B", sub: "id c0d2…" }) +
      line(560, 130, 696, 130, { stroke: C.mint, width: 3, arrow: "mint" }) +
      text(630, 62, "lower ID connects", { size: 17, anchor: "middle", fill: C.mint, font: "mono" }) +
      line(420, 10, 420, 280, { stroke: C.hair, width: 1.5 }) +
      text(40, 345, "THE HELLO FRAME, SENT RIGHT AFTER CONNECTING", { size: 17, fill: C.muted, font: "mono" }) +
      ["FF", "3a", "91", "0c", "77", "e2", "5d", "10", "b4"].map((b, i) =>
        rect(40 + i * 86, 370, 76, 64, { fill: i === 0 ? C.el : C.s2, stroke: i === 0 ? C.lime : C.line, width: 2 }) +
        text(78 + i * 86, 412, b, { size: 22, anchor: "middle", fill: i === 0 ? C.lime : C.body, font: "mono" })).join("") +
      text(78, 470, "hello", { size: 17, anchor: "middle", fill: C.lime, font: "mono" }) +
      text(470, 470, "node ID · 8 random bytes", { size: 17, anchor: "middle", fill: C.dim, font: "mono" }) +
      text(40, 520, "Real mesh frames start with 00 or 01, so a hello is never mistaken for data.", { size: 19, fill: C.dim }),
      { h: 540 }
    ),
  },
  // 10
  {
    title: "How big is a Bluetooth packet? It depends on the link.",
    sub: "20 bytes, or ~182, or 514. Every link in the mesh can differ.",
    takeaway: "Each phone rebuilds the whole packet, then re-splits it for every outgoing link's own size.",
    stage: svg(
      text(40, 34, "ONE 420-BYTE PACKET, THREE LINKS", { size: 17, fill: C.muted, font: "mono" }) +
      [["MTU 517 · Android", 1, C.mint], ["MTU 185 · iPhone", 3, C.lilac], ["MTU 23 · default", 21, C.warn]].map(([l, n, col], r) => {
        const y = 62 + r * 104, W = 760;
        const seg = W / n;
        return text(40, y + 6, l, { size: 20, fill: C.body }) +
          text(800, y + 6, `${n} frame${n > 1 ? "s" : ""}`, { size: 20, fill: col, anchor: "end", font: "mono" }) +
          Array.from({ length: n }, (_, i) => rect(40 + i * seg, y + 24, seg - (n > 1 ? 4 : 0), 44, { fill: col, stroke: "none", r: n > 10 ? 3 : 8 })).join("");
      }).join("") +
      rect(40, 376, 760, 112, { fill: C.s0 }) +
      text(64, 418, "[0] [packet]", { size: 21, fill: C.mint, font: "mono" }) +
      text(400, 418, "fits in one write", { size: 19, fill: C.dim }) +
      text(64, 464, "[1] [group] [index] [total] [chunk]", { size: 21, fill: C.lilac, font: "mono" }) +
      text(640, 464, "fragment", { size: 19, fill: C.dim }),
      { h: 500 }
    ) + chips(["drop half-built packets after 30 s", "messages ≤ 2 KB", "one queue per link"]),
  },
];
