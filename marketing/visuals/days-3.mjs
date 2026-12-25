import { C, svg, text, line, path, rect, dot, phone, pill, cross, check, chips, code, k, esc } from "./lib.mjs";

// Chart colours: first three dark slots of the validated dataviz palette, checked on surface #1b1a21.
const S = { before: "#3987e5", rule: "#d95926", final: "#199e70" };

function bars({ x0, w, h, groups, series, max, fmt, title }) {
  const top = 60, base = top + h, gw = w / groups.length, bw = 52, gap = 2;
  let s = text(x0, 24, title, { size: 16, fill: C.muted, font: "mono" });
  [0, 0.5, 1].forEach((t) => {
    const y = base - t * h;
    s += line(x0, y, x0 + w, y, { stroke: t === 0 ? C.line : C.hair, width: t === 0 ? 1.5 : 1 }) +
      text(x0 - 10, y + 6, fmt(max * t, true), { size: 15, anchor: "end", fill: C.muted, font: "mono" });
  });
  groups.forEach((g, gi) => {
    const cx = x0 + gw * gi + gw / 2, total = series.length * bw + (series.length - 1) * gap;
    series.forEach((sr, si) => {
      const v = g.values[si], bh = (v / max) * h, x = cx - total / 2 + si * (bw + gap), y = base - bh;
      s += `<path d="M${x},${base} L${x},${y + 4} Q${x},${y} ${x + 4},${y} L${x + bw - 4},${y} Q${x + bw},${y} ${x + bw},${y + 4} L${x + bw},${base} Z" fill="${sr.color}"/>` +
        text(x + bw / 2, y - 10, fmt(v), { size: 16, anchor: "middle", fill: C.body, font: "mono" });
    });
    s += text(cx, base + 30, g.label, { size: 18, anchor: "middle", fill: C.dim });
  });
  return s;
}

const legend = (items) => `<div style="display:flex;gap:26px;justify-content:center;font-size:19px;color:${C.body}">${items.map(([c, l]) => `<span style="display:flex;align-items:center;gap:10px"><i style="width:16px;height:16px;border-radius:4px;background:${c};display:inline-block"></i>${l}</span>`).join("")}</div>`;

const screen = (inner, caption) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:16px">
<div style="width:100%;height:470px;background:${C.canvas};border:2px solid ${C.line};border-radius:30px;padding:22px 16px;display:flex;flex-direction:column;gap:12px;overflow:hidden">${inner}</div>
<div style="font-size:20px;color:${C.body};text-align:center;line-height:1.3">${caption}</div></div>`;

const bubble = (name, msg, hop, col) => `<div style="background:${C.s2};border-radius:12px;padding:12px 14px;font-size:20px;line-height:1.3"><b style="color:${col}">${name}</b><div style="color:${C.body};margin-top:2px">${msg}</div><div style="font-family:'Martian Mono';font-size:15px;color:${C.mint};margin-top:6px">${hop}</div></div>`;

export default [
  // 21
  {
    title: "Our invite design let any member let anyone in",
    sub: "Security bugs are often about who holds which key, not the maths.",
    takeaway: "Now only admins can invite, each invite lets one person in, and an overheard request is useless.",
    stage: `
<div class="box" style="border-color:rgba(255,143,110,.5)"><div class="lbl" style="color:${C.coral}">Before ✕</div>
<div style="margin-top:10px">Invite secret derived from the channel key → every member holds that key → <span style="color:${C.coral}">any member can mint invites admins auto-approve</span></div></div>
<div class="box" style="border-color:rgba(110,231,160,.5)"><div class="lbl" style="color:${C.mint}">After ✓</div>
${[["Admin", "signs a one-time Ed25519 invite key"], ["Joiner", "signs the join request with that key"], ["Any admin", "checks both signatures, and that the signer is still an admin"]]
        .map(([a, b], i) => `<div style="display:flex;gap:16px;margin-top:14px;align-items:baseline"><span style="font-family:'Martian Mono';color:${C.mint}">${i + 1}</span><span><b style="color:${C.ink}">${a}</b> <span style="color:${C.dim}">${b}</span></span></div>`).join("")}
</div>` + chips(["one person per invite", "valid 7 days", "shared as text (QR later)"]),
  },
  // 22
  {
    title: "DMs, and the attack we nearly missed",
    sub: "Someone re-wraps your sealed DM under their own signature. Your words, their name.",
    takeaway: "A second signature inside the sealed box ties the message to its real sender. Bridgefy (2020) taught: sign everything.",
    stage: `
<div style="border:2px solid ${C.line};border-radius:20px;padding:24px;font-size:20px">
<div class="lbl">Packet · outer signature (sender)</div>
<div style="border:2px solid ${C.lilac};border-radius:14px;padding:16px;margin-top:12px">
<div class="lbl" style="color:${C.lilac}">Sealed box · only the recipient can open it</div>
<div style="border:2px dashed ${C.lime};border-radius:12px;padding:14px;margin-top:12px">
<div class="lbl" style="color:${C.lime}">Inner signature · over recipient key + message ID</div>
<div style="background:${C.s3};border-radius:10px;padding:20px;margin-top:14px;font-size:26px;color:${C.ink}">“meet at the north gate”<div style="color:${C.muted};font-family:'Martian Mono';font-size:17px;margin-top:6px">padded to 256 B</div></div>
</div></div></div>
<div style="display:flex;justify-content:space-between;font-family:'Martian Mono';font-size:20px">
<span style="color:${C.dim}">sending…</span><span style="color:${C.muted}">→</span><span style="color:${C.mint}">✓ delivered</span><span style="color:${C.muted}">or</span><span style="color:${C.coral}">not delivered (12 h)</span></div>`,
  },
  // 23
  {
    title: "The optimisation we rolled back",
    sub: "“Cancel your relay if you heard 2 copies” cut traffic ~45%. Then we ran the benchmark.",
    takeaway: "The final rule skips only neighbours who already sent it to you: a third less traffic, same delivery.",
    stage: legend([[S.before, "before"], [S.rule, "≥ 2 copies rule"], [S.final, "final rule"]]) +
      svg(
        bars({
          x0: 60, w: 760, h: 200, max: 100, title: "MESSAGES DELIVERED (%)",
          fmt: (v, axis) => (axis ? `${Math.round(v)}` : v.toFixed(1)),
          series: [{ color: S.before }, { color: S.rule }, { color: S.final }],
          groups: [{ label: "50 phones", values: [99.7, 93.3, 99.7] }, { label: "200 phones", values: [95.0, 85.8, 98.2] }],
        }),
        { h: 310 }
      ) +
      svg(
        bars({
          x0: 60, w: 760, h: 150, max: 600, title: "PACKETS SENT PER PHONE PER MINUTE",
          fmt: (v) => `${Math.round(v)}`,
          series: [{ color: S.before }, { color: S.final }],
          groups: [{ label: "50 phones", values: [566, 370] }, { label: "200 phones", values: [514, 352] }],
        }),
        { h: 255 }
      ),
  },
  // 24
  {
    title: "The bug that became a feature",
    sub: "A phone relayed #team before joining. After joining, it dropped #team's history as “already seen”.",
    takeaway: "Now phones carry a small cache of ciphertext for channels they're not in. Strangers carry your mail, sealed.",
    stage: svg(
      `<ellipse cx="140" cy="200" rx="120" ry="130" fill="none" stroke="${C.hair}" stroke-width="2" stroke-dasharray="6 8"/>` +
      `<ellipse cx="700" cy="200" rx="120" ry="130" fill="none" stroke="${C.hair}" stroke-width="2" stroke-dasharray="6 8"/>` +
      dot(110, 160, 24, { stroke: C.mint, label: "A", size: 17 }) + dot(170, 250, 20, { stroke: C.line }) +
      dot(730, 160, 24, { stroke: C.mint, label: "C", size: 17 }) + dot(670, 250, 20, { stroke: C.line }) +
      text(140, 370, "Alice's group", { size: 19, anchor: "middle", fill: C.dim }) +
      text(700, 370, "Carol's group", { size: 19, anchor: "middle", fill: C.dim }) +
      text(420, 120, "no member in between", { size: 18, anchor: "middle", fill: C.muted, font: "mono" }) +
      path("M190,230 C300,300 540,300 650,230", { stroke: C.lilac, width: 3, dash: "3 9", arrow: "lilac" }) +
      phone(420, 260, { w: 54, h: 92, stroke: C.lilac, label: "stranger in a pocket" }) +
      rect(398, 236, 44, 32, { fill: C.el, stroke: C.lilac, width: 2, r: 4 }) +
      path("M398,238 L420,256 L442,238", { stroke: C.lilac, width: 2 }),
      { h: 400 }
    ) + chips(["carrier cache 1 MB · 6 h", "ciphertext only", "re-checked when you join"]),
  },
  // 25
  {
    title: "The bridge that almost broke our text chat",
    sub: "Two cities, one channel: any phone with internet forwards encrypted packets through a small relay.",
    takeaway: "One line could have taken down a feature it had nothing to do with. Test the old features after every new one.",
    stage: code([
      `${k("// before: rejects every other upgrade, Socket.IO included", C.coral)}`,
      `new WebSocketServer({ ${k("server", C.coral)} })`,
      ``,
      `${k("// after: only claim /mesh-bridge", C.mint)}`,
      `const wss = new WebSocketServer({ ${k("noServer: true", C.mint)} })`,
      `server.on("upgrade", (req, sock, head) => {`,
      `  if (path(req) !== "/mesh-bridge") return   ${k("// leave it", C.muted)}`,
      `  wss.handleUpgrade(req, sock, head, accept)`,
      `})`,
    ], "backend/src/mesh/bridge.js") +
      svg(
        rect(300, 10, 240, 70, { fill: C.el, stroke: C.lilac, width: 2, r: 14 }) +
        text(420, 42, "relay", { size: 20, anchor: "middle", fill: C.ink, weight: 600 }) +
        text(420, 66, "sees ciphertext only", { size: 15, anchor: "middle", fill: C.lilac, font: "mono" }) +
        [[110, "City A"], [730, "City B"]].map(([x, l]) =>
          dot(x - 50, 190, 14, { stroke: C.line }) + dot(x + 50, 190, 14, { stroke: C.line }) + dot(x, 150, 18, { stroke: C.mint }) +
          line(x - 40, 182, x - 12, 160, { stroke: C.line }) + line(x + 40, 182, x + 12, 160, { stroke: C.line }) +
          text(x, 236, l, { size: 18, anchor: "middle", fill: C.dim })).join("") +
        path("M128,138 C180,70 230,50 296,46", { stroke: C.mint, width: 2.5, dash: "3 8" }) +
        path("M712,138 C660,70 610,50 544,46", { stroke: C.mint, width: 2.5, dash: "3 8" }),
        { h: 250 }
      ),
  },
  // 26
  {
    title: "The UX of an app with no “online”",
    sub: "Messages arrive late, out of order, or not at all. The UI has to tell the truth without being scary.",
    takeaway: "In an offline app, the UI is the user's only view of the network. Design it like an instrument panel.",
    stage: `<div class="row" style="gap:18px">
${screen(`<div style="align-self:center;font-family:'Martian Mono';font-size:16px;color:${C.mint};background:${C.s2};padding:9px 14px;border-radius:999px">● 0 links</div>
<div style="flex:1;display:flex;align-items:center;justify-content:center"><div style="width:130px;height:130px;border-radius:50%;border:2px solid rgba(110,231,160,.5);display:flex;align-items:center;justify-content:center"><div style="width:70px;height:70px;border-radius:50%;border:2px solid rgba(110,231,160,.8)"></div></div></div>
<div style="text-align:center;color:${C.body};font-size:20px;line-height:1.3">Looking for phones in range…</div>`, "State, not a blank screen")}
${screen(`<div style="font-family:'Martian Mono';font-size:16px;color:${C.muted}">#team</div>
${bubble("Bob", "anyone at the gate?", "direct", C.lilac)}
${bubble("Carol", "yes, north side", "2 hops", C.lime)}
`, "Every message shows its hops")}
${screen(`<div style="font-size:21px;color:${C.ink};font-weight:600">Reach</div>
${[["Close by", "3 phones away", 0], ["Medium", "5 phones away", 0], ["Whole mesh", "up to 7 phones away", 1]].map(([a, b, on]) => `<div style="border:2px solid ${on ? C.lime : C.hair};border-radius:12px;padding:12px 14px;font-size:19px"><b style="color:${C.ink}">${a}</b><div style="color:${C.dim};font-size:16px">${b}</div></div>`).join("")}
`, "Human words, not protocol")}
</div>`,
  },
  // 27
  {
    title: "Making it look like a tool, not an AI demo",
    sub: "No neon blobs, no cartoon pills, no bouncy springs. One colour means “mesh”.",
    takeaway: "Good design for serious tools is mostly removing things. And testing at 390 px.",
    stage: `<div class="row" style="align-items:flex-end">
<div style="flex:1;text-align:center"><div style="height:300px;width:220px;margin:0 auto;border:2px solid ${C.line};border-radius:24px;display:flex;overflow:hidden">
<div style="width:41px;background:${C.s0}"></div><div style="width:137px;background:${C.s2};border-left:1px solid ${C.hair}"></div><div style="flex:1;background:rgba(255,143,110,.25);border-left:2px solid ${C.coral}"></div></div>
<div style="margin-top:14px;font-family:'Martian Mono';font-size:16px;color:${C.coral}">72 + 240 px → chat gets 78 px</div></div>
<div style="flex:1;text-align:center"><div style="height:300px;width:220px;margin:0 auto;border:2px solid ${C.line};border-radius:24px;padding:16px;display:flex;flex-direction:column;gap:10px;overflow:hidden">
<div style="font-size:20px;color:${C.ink};text-align:left">☰ <span style="font-size:15px;color:${C.dim}">#team</span></div>
${[70, 90, 60, 80].map((w) => `<div style="height:22px;width:${w}%;background:${C.s3};border-radius:8px"></div>`).join("")}</div>
<div style="margin-top:14px;font-family:'Martian Mono';font-size:16px;color:${C.mint}">&lt; 768 px → list becomes a drawer</div></div></div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">
${[[C.lime, "lime", "act"], [C.lilac, "lilac", "voice"], [C.mint, "mint", "mesh"], [C.coral, "coral", "alerts"]].map(([c, n, u]) => `<div style="background:${C.s2};border-radius:12px;overflow:hidden;border:1px solid ${C.hair}"><div style="height:44px;background:${c}"></div><div style="padding:12px 14px;font-size:20px"><b style="color:${C.ink}">${u}</b><div style="font-family:'Martian Mono';font-size:15px;color:${C.muted}">${c}</div></div></div>`).join("")}
</div>
<div style="display:flex;justify-content:space-between;align-items:baseline;color:${C.dim}"><span style="font-family:Unbounded;font-size:24px;color:${C.ink}">Unbounded</span><span style="font-size:22px;color:${C.ink}">Onest for text</span><span style="font-family:'Martian Mono';font-size:17px">Martian Mono 0123</span></div>`,
  },
  // 28
  {
    title: "Battery and hardening",
    sub: "A mesh that drains your battery gets uninstalled. One that leaks keys is worse.",
    takeaway: "166 mesh tests, because nobody can debug “it didn't arrive, somewhere in a field”.",
    stage: svg(
      [["Foreground", "continuous scan · 7 links", 1, C.mint], ["Background", "scan 5 s in every 15 s · 7 links", 3, C.lilac], ["Low battery < 20%", "duty cycle · 3 links · no relaying for others", 3, C.warn]].map(([n, d, mode, col], r) => {
        const y = 20 + r * 110;
        let bars = "";
        if (mode === 1) bars = rect(40, y + 48, 760, 22, { fill: col, stroke: "none", r: 5 });
        else for (let t = 0; t < 60; t += 15) bars += rect(40 + t * 12.67, y + 48, 5 * 12.67 - 3, 22, { fill: col, stroke: "none", r: 5 });
        return text(40, y + 28, n, { size: 21, fill: C.ink, weight: 600 }) + text(800, y + 28, d, { size: 19, anchor: "end", fill: C.dim }) + bars;
      }).join("") +
      [0, 15, 30, 45, 60].map((s) => text(40 + s * 12.67, 352, `${s}s`, { size: 14, anchor: "middle", fill: C.muted, font: "mono" })).join(""),
      { h: 365 }
    ) + `<div class="box"><div class="lbl" style="margin-bottom:14px">Keys sealed by the OS's own safe</div>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;text-align:center;font-size:20px">${["Android Keystore", "iOS Keychain", "Windows DPAPI"].map((t) => `<div style="background:${C.s3};border-radius:12px;padding:14px;color:${C.ink}">${t}</div>`).join("")}</div></div>` +
      chips(["panic wipe: key first", "every decoder fuzzed, up to 2,000 inputs", "router survives 3,000 garbage packets"]),
  },
  // 29
  {
    title: "Shipping to three platforms",
    sub: "Same Next.js frontend. Three native shells. One TypeScript mesh brain.",
    takeaway: "The desktop app needed a new radio driver, not a new app. That's the payoff of thin native code.",
    stage: svg(
      phone(140, 110, { stroke: C.mint, label: "Android" }) +
      phone(420, 110, { stroke: C.lilac, label: "iPhone" }) +
      rect(620, 60, 160, 100, { fill: C.s2, stroke: C.lime, width: 2.5, r: 10 }) + path("M600,172 L800,172", { stroke: C.lime, width: 5 }) +
      text(700, 214, "Windows", { size: 22, anchor: "middle", fill: C.body, weight: 500 }) +
      [[140, "APK button on the site", "one npm script → Vercel"], [420, "AltStore", "free · refresh every 7 days"], [700, "Wails, ~14 MB", "Go Bluetooth layer"]].map(([x, a, b]) =>
        text(x, 252, a, { size: 18, anchor: "middle", fill: C.ink, font: "mono" }) + text(x, 280, b, { size: 16, anchor: "middle", fill: C.muted })).join("") +
      [140, 420, 700].map((x) => path(`M${x},300 C${x},350 420,340 420,380`, { stroke: C.line, width: 2, arrow: "dim" })).join("") +
      rect(220, 388, 400, 76, { fill: C.el, stroke: C.mint, width: 2.5, r: 16 }) +
      text(420, 434, "one TypeScript mesh core", { size: 22, anchor: "middle", fill: C.ink, weight: 600 }),
      { h: 480 }
    ) + `<div style="text-align:center;color:${C.dim};font-size:19px">A PC connects <i>to</i> phones only. Two PCs talk through a phone or the internet bridge.</div>`,
  },
  // 30
  {
    title: "30 days later: it works with no internet",
    sub: "What we'd tell anyone starting a peer-to-peer project.",
    takeaway: "Next: Noise XX for DMs, QR invites, real battery numbers. And LoRa, for when 2.4 GHz is jammed.",
    stage: `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;text-align:center">
${[["3", "platforms"], ["7", "hops"], ["166", "mesh tests"], ["0", "changes to chat & voice"]].map(([n, l]) => `<div class="box" style="padding:18px 10px"><div style="font-family:Unbounded;font-weight:600;font-size:52px;color:${C.mint};line-height:1.1">${n}</div><div style="color:${C.dim};font-size:19px;margin-top:6px;line-height:1.25">${l}</div></div>`).join("")}
</div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px 28px;font-size:20px">
${["The network is the unstable part", "Dumb and everywhere > smart and fragile", "Keep native code thin", "Build the simulator first", "Design retry policies, not fixes", "Pick crypto your network can run", "Benchmarks beat clever ideas", "The UI is the user's view of the network"].map((t, i) => `<div style="display:flex;gap:12px;padding:10px 0;border-top:1px solid ${C.hair}"><span style="font-family:'Martian Mono';color:${C.lime};font-size:16px">${String(i + 1).padStart(2, "0")}</span><span>${t}</span></div>`).join("")}
</div>`,
  },
];
