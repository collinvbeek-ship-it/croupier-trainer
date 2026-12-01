// Lege roulettetafel (verticaal: 0 en 00 bovenaan, 1-2-3 als eerste rij) om aan te tikken waar een inzet ligt.

const R = Math.random;
const pick = arr => arr[Math.floor(R() * arr.length)];

// Van links naar rechts: kansen (1–18 … 19–36), dozens, dan de nummers. Onderaan de columns.
const OX = 4, OW = 32, DX = OX + OW, DW = 36;
const L = DX + DW, T = 4, W = 96, H = 42, ZH = 54, CH = 32;
const G0 = T + ZH;                         // bovenrand van rij 1-2-3
const GB = G0 + 12 * H;                    // onderrand van rij 34-35-36
const VW = L + 3 * W + 6, VH = GB + CH + 6;
const colOf = n => (n - 1) % 3, rowOf = n => Math.floor((n - 1) / 3);
const cx = n => L + colOf(n) * W + W / 2, cy = n => G0 + rowOf(n) * H + H / 2;
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export const TYPE_NAMES = { straight: "Straight up", split: "Split", street: "Street", corner: "Corner", six: "Six line", top: "Top line" };

// Alle plekken waar een fiche kan liggen.
const SPOTS = [];
const add = (type, label, x, y) => SPOTS.push({ id: type + ":" + label, type, label, x, y });
add("straight", "0", L + 0.75 * W, T + ZH / 2);
add("straight", "00", L + 2.25 * W, T + ZH / 2);
for (let n = 1; n <= 36; n++) add("straight", String(n), cx(n), cy(n));
add("split", "0–00", L + 1.5 * W, T + ZH / 2);
add("split", "0–1", L + 0.5 * W, G0);
add("split", "0–2", L + 1.25 * W, G0);
add("split", "00–2", L + 1.75 * W, G0);
add("split", "00–3", L + 2.5 * W, G0);
for (let n = 1; n <= 36; n++) {
  const c = colOf(n), r = rowOf(n);
  if (c < 2) add("split", `${n}–${n + 1}`, L + (c + 1) * W, cy(n));
  if (r < 11) add("split", `${n}–${n + 3}`, cx(n), G0 + (r + 1) * H);
  if (c < 2 && r < 11) add("corner", `${n}–${n + 4}`, L + (c + 1) * W, G0 + (r + 1) * H);
}
for (let r = 0; r < 12; r++) {
  const a = r * 3 + 1;
  add("street", `${a}–${a + 2}`, L, G0 + r * H + H / 2);
  if (r < 11) add("six", `${a}–${a + 5}`, L, G0 + (r + 1) * H);
}
add("top", "0–00–1–2–3", L, G0);
const SPOT = Object.fromEntries(SPOTS.map(s => [s.id, s]));

// Oude notatie (17/20, 14/15/17/18) uit de foutenbak omzetten naar de nieuwe (17–20, 14–18).
export function normId(id) {
  if (!id || SPOT[id]) return id;
  const [type, label = ""] = id.split(":"), p = label.split("/");
  if (type === "top") return "top:0–00–1–2–3";
  if (p.length > 1) return `${type}:${p[0]}–${p[p.length - 1]}`;
  return id;
}
export const spot = id => SPOT[normId(id)];
export const spotName = id => { const s = spot(id); return s ? `${TYPE_NAMES[s.type]} ${s.label}` : "–"; };

// Welke soorten per niveau, met weging.
const POOLS = [
  [["straight", 1]],
  [["split", 3], ["street", 2], ["corner", 3], ["six", 2], ["top", 1]],
  [["straight", 3], ["split", 3], ["street", 2], ["corner", 3], ["six", 2], ["top", 1]]
];
export function randomSpot(d) {
  const pool = POOLS[d] || POOLS[2], tot = pool.reduce((s, x) => s + x[1], 0);
  let r = R() * tot, type = pool[0][0];
  for (const [t, w] of pool) { r -= w; if (r <= 0) { type = t; break; } }
  return pick(SPOTS.filter(s => s.type === type));
}

// Dichtstbijzijnde plek bij een tik (in SVG-coördinaten), of null als je naast de tafel tikt.
export function hitTest(x, y) {
  if (x < L - 20 || x > L + 3 * W + 6 || y < T - 4 || y > GB + 8) return null;
  let best = null, bd = Infinity;
  for (const s of SPOTS) {
    const d = (s.x - x) ** 2 + ((s.y - y) * 1.15) ** 2;
    if (d < bd) { bd = d; best = s; }
  }
  return best && bd < 50 * 50 ? best.id : null;
}

/* ---------- tekening ---------- */
const FELT = "#1f6b45", LINE = "#e9f3ee", NUM_RED = "#c62828", NUM_BLACK = "#1d1f21";
// marks: { tapped, correct, reveal }
export function blankSVG(marks = {}) {
  let s = `<svg class="blank" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Lege roulettetafel">`;
  s += `<rect x="0" y="0" width="${VW}" height="${VH}" rx="10" fill="${FELT}"/>`;
  const box = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${LINE}" stroke-width="1.4"/>`;
  const txt = (x, y, t, fill = "#fff", size = 17) => `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="700" text-anchor="middle" dominant-baseline="central">${t}</text>`;
  const vtxt = (x, y, t, size = 12) => `<text x="${x}" y="${y}" fill="#fff" font-size="${size}" font-weight="700" text-anchor="middle" dominant-baseline="central" transform="rotate(-90 ${x} ${y})">${t}</text>`;
  // dozens: elk 4 rijen hoog
  ["1st 12", "2nd 12", "3rd 12"].forEach((l, k) => { const y = G0 + k * 4 * H; s += box(DX, y, DW, 4 * H) + vtxt(DX + DW / 2, y + 2 * H, l, 13); });
  // kansen: elk 2 rijen hoog
  ["1–18", "EVEN", "RED", "BLACK", "ODD", "19–36"].forEach((l, k) => {
    const y = G0 + k * 2 * H, mx = OX + OW / 2, my = y + H;
    s += box(OX, y, OW, 2 * H);
    if (l === "RED" || l === "BLACK") s += `<path d="M${mx},${my - 22} L${mx + 10},${my} L${mx},${my + 22} L${mx - 10},${my} Z" fill="${l === "RED" ? NUM_RED : NUM_BLACK}" stroke="${LINE}" stroke-width="1"/>`;
    else s += vtxt(mx, my, l, 12);
  });
  // columns onderaan
  for (let c = 0; c < 3; c++) s += box(L + c * W, GB, W, CH) + txt(L + c * W + W / 2, GB + CH / 2, "2 to 1", "#fff", 12);
  s += box(L, T, 1.5 * W, ZH) + box(L + 1.5 * W, T, 1.5 * W, ZH);
  for (let n = 1; n <= 36; n++) s += box(L + colOf(n) * W, G0 + rowOf(n) * H, W, H);
  if (marks.reveal) {
    s += txt(L + 0.75 * W, T + ZH / 2, "0") + txt(L + 2.25 * W, T + ZH / 2, "00");
    for (let n = 1; n <= 36; n++) {
      const x = L + colOf(n) * W, y = G0 + rowOf(n) * H;
      s += `<rect x="${x + W / 2 - 17}" y="${y + 8}" width="34" height="${H - 16}" rx="4" fill="${RED.has(n) ? NUM_RED : NUM_BLACK}" opacity=".9"/>`;
      s += txt(x + W / 2, y + H / 2, n, "#fff", 15);
    }
  }
  // dikke lijnen: begin van een nieuw dozijn, en de grens tussen inside en outside bets
  const thick = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${LINE}" stroke-width="3.5" stroke-linecap="square"/>`;
  s += thick(DX, G0 + 4 * H, L + 3 * W, G0 + 4 * H) + thick(DX, G0 + 8 * H, L + 3 * W, G0 + 8 * H);
  s += thick(L, G0, L, GB) + thick(L, GB, L + 3 * W, GB);
  const chip = (id, kind) => {
    const p = spot(id); if (!p) return "";
    const ring = kind === "good" ? "#2fbf71" : kind === "bad" ? "#ff5c63" : "#6b4a0d";
    const fill = kind === "bad" ? "#f6b1ad" : "#f4c84a";
    return `<g><circle cx="${p.x}" cy="${p.y}" r="12" fill="${fill}" stroke="${ring}" stroke-width="${kind ? 4 : 1.5}"/>` +
      `<circle cx="${p.x}" cy="${p.y}" r="7.5" fill="none" stroke="#6b4a0d" stroke-width="1.2" stroke-dasharray="2.5 2.5"/></g>`;
  };
  if (marks.tapped && marks.tapped !== normId(marks.correct)) s += chip(marks.tapped, "bad");
  if (marks.correct) s += chip(marks.correct, marks.tapped ? "good" : "");
  return s + "</svg>";
}
