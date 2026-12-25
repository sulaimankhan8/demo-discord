// The card every day's image sits in: header, progress bar, headline, diagram panel, takeaway.
import { C } from "./lib.mjs";

const logo = `<svg width="30" height="30" viewBox="0 0 30 30"><path d="M7 22 L15 7 L23 22 Z" fill="none" stroke="${C.mint}" stroke-width="2" stroke-opacity=".55"/><circle cx="15" cy="7" r="4.2" fill="${C.mint}"/><circle cx="7" cy="22" r="4.2" fill="${C.mint}"/><circle cx="23" cy="22" r="4.2" fill="${C.lime}"/></svg>`;

export function card({ day, title, sub, stage, takeaway, hl = "" }) {
  const dd = String(day).padStart(2, "0");
  const segs = Array.from({ length: 30 }, (_, i) =>
    `<i style="background:${i + 1 < day ? C.mint : i + 1 === day ? C.lime : "rgba(255,255,255,0.09)"}${i + 1 < day ? ";opacity:.5" : ""}"></i>`
  ).join("");
  const head = hl && title.includes(hl) ? title.replace(hl, `<em>${hl}</em>`) : title;

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>Day ${dd}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;600;700&family=Onest:wght@400;500;600;700&family=Martian+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1350px;overflow:hidden}
body{background:${C.canvas};background-image:radial-gradient(120% 55% at 50% -12%,rgba(110,231,160,0.075),rgba(110,231,160,0) 62%),linear-gradient(180deg,rgba(255,255,255,0.03),rgba(255,255,255,0) 460px);color:${C.body};font-family:'Onest',sans-serif;padding:60px 60px 54px;display:flex;flex-direction:column;gap:26px}
.top{display:flex;justify-content:space-between;align-items:center;font-family:'Martian Mono',monospace;font-size:20px;letter-spacing:.05em;color:${C.muted}}
.top .l{display:flex;align-items:center;gap:14px}
.top b{color:${C.lime};font-weight:500}
.prog{display:grid;grid-template-columns:repeat(30,1fr);gap:5px;margin-top:-8px}
.prog i{height:5px;border-radius:3px;display:block}
h1{font-family:'Unbounded',sans-serif;font-weight:600;font-size:58px;line-height:1.12;letter-spacing:-0.02em;color:${C.ink};text-wrap:balance;margin-top:6px}
h1 em{font-style:normal;color:${C.mint};white-space:nowrap}
td:first-child{white-space:nowrap}
.sub{font-size:28px;line-height:1.4;color:${C.dim};margin-top:-6px;text-wrap:pretty}
.stage{position:relative;flex:1;min-height:0;background-color:${C.s1};background-image:radial-gradient(rgba(255,255,255,0.045) 1.2px,transparent 1.4px);background-size:26px 26px;background-position:13px 13px;border:1px solid rgba(255,255,255,0.09);border-radius:26px;box-shadow:inset 0 1px 0 rgba(255,255,255,0.07),0 24px 48px rgba(6,4,12,.55);overflow:hidden}
.fit{position:absolute;left:30px;top:30px;transform-origin:0 0;display:flex;flex-direction:column;gap:24px}
.foot{display:flex;gap:20px;align-items:stretch;font-size:27px;line-height:1.36;color:${C.ink};font-weight:500}
.foot::before{content:"";width:6px;border-radius:3px;background:linear-gradient(${C.lime},${C.mint});flex:none}
.chips{display:flex;flex-wrap:wrap;gap:12px;justify-content:center}
.chip{font-family:'Martian Mono',monospace;font-size:18px;padding:10px 16px;border-radius:999px;background:${C.s3};border:1px solid rgba(255,255,255,0.1);box-shadow:inset 0 1px 0 rgba(255,255,255,0.06)}
.code{background:${C.s0};border:1px solid ${C.hair};border-radius:16px;overflow:hidden;box-shadow:0 10px 22px rgba(6,4,12,.5)}
.code-title{font-family:'Martian Mono',monospace;font-size:16px;color:${C.muted};padding:13px 20px;border-bottom:1px solid ${C.hair};display:flex;align-items:center;gap:16px;background:rgba(255,255,255,0.02)}
.code-title::before{content:"";width:42px;height:10px;flex:none;background:radial-gradient(circle at 5px 5px,${C.coral} 4px,transparent 4.5px),radial-gradient(circle at 21px 5px,${C.warn} 4px,transparent 4.5px),radial-gradient(circle at 37px 5px,${C.mint} 4px,transparent 4.5px);opacity:.75}
.code-title span{margin-left:auto}
.code pre{font-family:'Martian Mono',monospace;font-size:19px;line-height:1.7;color:${C.body};padding:18px 22px;white-space:pre}
.lbl{font-family:'Martian Mono',monospace;font-size:16px;letter-spacing:.06em;text-transform:uppercase;color:${C.muted}}
table{width:100%;border-collapse:collapse;font-size:22px}
th{font-family:'Martian Mono',monospace;font-size:15px;letter-spacing:.05em;text-transform:uppercase;color:${C.muted};font-weight:500;text-align:left;padding:0 14px 14px}
td{padding:16px 14px;border-top:1px solid ${C.hair};color:${C.body};vertical-align:middle}
.y{color:${C.mint};font-weight:600}.n{color:${C.coral};font-weight:600}
.row{display:flex;gap:22px}
.box{background:linear-gradient(180deg,${C.s3},${C.s2});border:1px solid rgba(255,255,255,0.08);border-radius:16px;padding:22px 24px;font-size:22px;line-height:1.4;box-shadow:inset 0 1px 0 rgba(255,255,255,0.06),0 8px 18px rgba(6,4,12,.35)}
</style></head>
<body>
<div class="top"><span class="l">${logo}<span>${day > 30 ? `BONUS · DAY <b>${dd}</b>` : `DAY <b>${dd}</b> / 30`}</span></span><span>OFFLINE MESH · BUILD LOG</span></div>
<div class="prog">${segs}</div>
<h1>${head}</h1>
${sub ? `<p class="sub">${sub}</p>` : ""}
<div class="stage"><div class="fit">${stage}</div></div>
<div class="foot"><span>${takeaway}</span></div>
<script>
document.fonts.ready.then(() => {
  const st = document.querySelector(".stage"), fit = document.querySelector(".fit"), P = 30;
  const W = st.clientWidth - 2 * P, H = st.clientHeight - 2 * P;
  const hAt = (z) => { fit.style.width = W / z + "px"; return fit.offsetHeight; };
  // Grow the content to fill the panel (up to 1.3x); shrink it if it doesn't fit.
  let z = 1;
  for (let i = 0; i < 10; i++) z = Math.max(0.6, Math.min(1.3, H / hAt(z)));
  // Too wide? (code lines, tables): any element whose content is wider than its box.
  const wide = () => [fit, ...fit.querySelectorAll("pre,table,.box,.chip")].some((el) => el.scrollWidth > el.clientWidth + 1);
  let h = hAt(z);
  while ((h * z > H || wide()) && z > 0.6) { z *= 0.98; h = hAt(z); }
  fit.style.transform = "scale(" + z + ")";
  fit.style.top = P + (H - h * z) / 2 + "px";
  const bad = [];
  if (h * z > H + 2) bad.push("stage");
  for (const el of document.querySelectorAll("h1,.sub,.foot")) if (el.getBoundingClientRect().bottom > 1350) bad.push(el.className || el.tagName);
  document.body.dataset.overflow = bad.join(",") || "none";
  document.body.dataset.zoom = z.toFixed(2);
});
</script>
</body></html>`;
}
