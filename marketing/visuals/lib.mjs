// Shared card template and drawing helpers for the 30-day series visuals.
// Colours and fonts follow the app's "Dusk" theme (frontend/app/globals.css).

export const C = {
  canvas: "#131217",
  s0: "#17161c",
  s1: "#1b1a21",
  s2: "#1f1e26",
  s3: "#26252e",
  el: "#2b2a35",
  ink: "#f3f1ec",
  body: "#e4e1e8",
  dim: "#a9a6b3",
  muted: "#8c8997",
  lime: "#d4f94c",
  lilac: "#b8a4ff",
  mint: "#6ee7a0",
  coral: "#ff8f6e",
  warn: "#f7c873",
  hair: "rgba(255,255,255,0.08)",
  line: "rgba(255,255,255,0.16)",
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export { esc };

// ---------- SVG helpers ----------

export function svg(body, { w = 840, h = 600 } = {}) {
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="display:block;overflow:visible" xmlns="http://www.w3.org/2000/svg">
<defs>${["mint", "lime", "coral", "dim", "lilac", "warn"].map(
    (k) => `<marker id="ar-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C[k]}"/></marker>`
  ).join("")}
<linearGradient id="orb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34333e"/><stop offset="1" stop-color="#1d1c24"/></linearGradient>
<linearGradient id="screen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2b36"/><stop offset="1" stop-color="#18171d"/></linearGradient>
<filter id="lift" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#06040c" flood-opacity="0.6"/></filter>
</defs>${body}</svg>`;
}

export function text(x, y, s, o = {}) {
  const { fill = C.body, anchor = "start", weight = 400, font = "sans", italic = false } = o;
  const size = Math.max(17, o.size ?? 22); // nothing smaller than 17px, so it stays readable in a feed
  const fam = font === "mono" ? "'Martian Mono', monospace" : font === "display" ? "'Unbounded', sans-serif" : "'Onest', sans-serif";
  return `<text x="${x}" y="${y}" font-family="${fam}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${italic ? ' font-style="italic"' : ""}>${esc(s)}</text>`;
}

export function line(x1, y1, x2, y2, o = {}) {
  const { stroke = C.line, width = 2, dash = "", arrow = "" } = o;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ""}${arrow ? ` marker-end="url(#ar-${arrow})"` : ""}/>`;
}

export function path(d, o = {}) {
  const { stroke = C.line, width = 2, fill = "none", dash = "", arrow = "" } = o;
  return `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ""}${arrow ? ` marker-end="url(#ar-${arrow})"` : ""}/>`;
}

export function rect(x, y, w, h, o = {}) {
  const { fill = C.s2, stroke = C.hair, width = 1.5, r = 10, dash = "" } = o;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
}

export function dot(x, y, r, o = {}) {
  const { fill = "url(#orb)", stroke = C.line, width = 2, label = "", labelFill = C.ink, size = 20 } = o;
  const halo = stroke !== C.line && stroke !== C.muted ? `<circle cx="${x}" cy="${y}" r="${r + 7}" fill="${stroke}" fill-opacity="0.10"/>` : "";
  return halo + `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill === C.s3 ? "url(#orb)" : fill}" stroke="${stroke}" stroke-width="${width}" filter="url(#lift)"/>` +
    (label ? text(x, y + size * 0.36, label, { size, fill: labelFill, anchor: "middle", weight: 600 }) : "");
}

// A phone outline centred on (x, y).
export function phone(x, y, o = {}) {
  const { w = 64, h = 112, stroke = C.line, fill = "url(#screen)", label = "", sub = "", glow = false, labelFill = C.body } = o;
  const x0 = x - w / 2, y0 = y - h / 2;
  return (glow ? `<rect x="${x0 - 9}" y="${y0 - 9}" width="${w + 18}" height="${h + 18}" rx="21" fill="${stroke}" fill-opacity="0.10"/>` : "") +
    `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="13" fill="${fill === C.s2 ? "url(#screen)" : fill}" stroke="${stroke}" stroke-width="2.5" filter="url(#lift)"/>` +
    `<rect x="${x0 + 6}" y="${y0 + 20}" width="${w - 12}" height="${h - 32}" rx="6" fill="${stroke}" fill-opacity="0.06"/>` +
    line(x - 10, y0 + 10, x + 10, y0 + 10, { stroke, width: 3 }) +
    (label ? text(x, y0 + h + 34, label, { size: 22, anchor: "middle", fill: labelFill, weight: 500 }) : "") +
    (sub ? text(x, y0 + h + 62, sub, { size: 18, anchor: "middle", fill: C.muted, font: "mono" }) : "");
}

export function pill(x, y, s, o = {}) {
  const { size = 19, fill = C.s3, color = C.body, stroke = C.hair, anchor = "start", font = "mono" } = o;
  const w = Math.round(s.length * size * (font === "mono" ? 0.66 : 0.56) + size * 1.4);
  const h = Math.round(size * 1.9);
  const x0 = anchor === "middle" ? x - w / 2 : anchor === "end" ? x - w : x;
  return rect(x0, y - h / 2, w, h, { fill, stroke, r: h / 2 }) + text(x0 + w / 2, y + size * 0.36, s, { size, fill: color, anchor: "middle", font, weight: 500 });
}

export function cross(x, y, s = 14, color = C.coral, width = 4) {
  return line(x - s, y - s, x + s, y + s, { stroke: color, width }) + line(x - s, y + s, x + s, y - s, { stroke: color, width });
}

export function check(x, y, s = 14, color = C.mint, width = 4) {
  return path(`M${x - s},${y} L${x - s / 3},${y + s * 0.7} L${x + s},${y - s * 0.8}`, { stroke: color, width });
}

// ---------- HTML helpers ----------

export const chips = (items, color = C.body) =>
  `<div class="chips">${items.map((t) => `<span class="chip" style="color:${color}">${t}</span>`).join("")}</div>`;

export const code = (lines, title = "") =>
  `<div class="code">${title ? `<div class="code-title">${title}</div>` : ""}<pre>${lines.join("\n")}</pre></div>`;

// span helper for coloured code tokens
export const k = (s, color) => `<span style="color:${color}">${esc(s)}</span>`;
