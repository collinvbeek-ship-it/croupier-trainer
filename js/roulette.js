// Amerikaanse roulette: kleuren, inzetsoorten en een tekening van de tafel met een fiche.

const R = Math.random;
const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
const pick = arr => arr[Math.floor(R() * arr.length)];

/* ---------- kleuren ---------- */
export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
// "0", "00" of een getal 1..36
export const colorOf = n => (n === "0" || n === "00" ? "groen" : RED.has(n) ? "rood" : "zwart");
export const COLORS = ["Rood", "Zwart", "Groen"];
export function colorHint(n) {
  if (n === "0" || n === "00") return "0 en 00 zijn groen.";
  const oddRed = (n >= 1 && n <= 10) || (n >= 19 && n <= 28);
  return oddRed
    ? `${n} valt in 1–10 of 19–28: daar zijn de oneven nummers rood en de even nummers zwart.`
    : `${n} valt in 11–18 of 29–36: daar zijn de even nummers rood en de oneven nummers zwart.`;
}

/* ---------- inzetsoorten ---------- */
export const BETS = [
  { id: "straight", name: "Straight up", fr: "plein", p: 35, inside: true },
  { id: "split", name: "Split", fr: "cheval", p: 17, inside: true },
  { id: "street", name: "Street", fr: "transversale pleine", p: 11, inside: true },
  { id: "corner", name: "Corner", fr: "carré", p: 8, inside: true },
  { id: "five", name: "Top line", fr: "", p: 6, inside: true },
  { id: "six", name: "Six line", fr: "transversale simple", p: 5, inside: true },
  { id: "column", name: "Column", fr: "colonne", p: 2 },
  { id: "dozen", name: "Dozen", fr: "douzaine", p: 2 },
  { id: "color", name: "Red / Black", fr: "rouge / noir", p: 1 },
  { id: "evenodd", name: "Even / Odd", fr: "pair / impair", p: 1 },
  { id: "lowhigh", name: "Low / High", fr: "manque / passe", p: 1 }
];
export const BET = Object.fromEntries(BETS.map(b => [b.id, b]));

/* ---------- tafelgeometrie (horizontaal, zoals vanaf de croupierkant) ---------- */
const M = 4, ZW = 30, W = 24, H = 30, CW = 30, DH = 24, OH = 24;
const T = M, GX = M + ZW;                        // begin van het nummerveld
const X = c => GX + c * W;                       // linkerrand van kolom c (0..11)
const colOf = n => Math.floor((n - 1) / 3);      // 1,2,3 -> 0
const rowOf = n => 2 - ((n - 1) % 3);            // 3 bovenaan (rij 0), 1 onderaan (rij 2)
const cx = n => X(colOf(n)) + W / 2;
const cy = n => T + rowOf(n) * H + H / 2;
const GRID_B = T + 3 * H;                        // onderrand nummerveld
const VW = GX + 12 * W + CW + M, VH = GRID_B + DH + OH + M;
const ZMID = T + 1.5 * H;                        // grens tussen 00 (boven) en 0 (onder)

// Elke inzet: { type, label (wat erop ligt), x, y }
function straight() {
  const r = R();
  if (r < 0.06) return { type: "straight", label: "0", x: M + ZW / 2, y: (ZMID + GRID_B) / 2 };
  if (r < 0.12) return { type: "straight", label: "00", x: M + ZW / 2, y: (T + ZMID) / 2 };
  const n = ri(1, 36);
  return { type: "straight", label: String(n), x: cx(n), y: cy(n) };
}
function split() {
  if (R() < 0.15) {
    return pick([
      { label: "0–00", x: M + ZW / 2, y: ZMID },
      { label: "0–1", x: GX, y: cy(1) },
      { label: "0–2", x: GX, y: ZMID + H * 0.25 },
      { label: "00–2", x: GX, y: ZMID - H * 0.25 },
      { label: "00–3", x: GX, y: cy(3) }
    ]);
  }
  for (;;) {
    const a = ri(1, 36);
    if (R() < 0.5) {               // boven elkaar in dezelfde kolom
      if ((a - 1) % 3 === 2) continue;
      return { label: `${a}–${a + 1}`, x: cx(a), y: T + rowOf(a) * H };
    }
    if (a + 3 > 36) continue;      // naast elkaar
    return { label: `${a}–${a + 3}`, x: X(colOf(a) + 1), y: cy(a) };
  }
}
function street() {
  const c = ri(0, 11), a = c * 3 + 1;
  return { label: `${a}–${a + 2}`, x: X(c) + W / 2, y: GRID_B };
}
function corner() {
  for (;;) {
    const a = ri(1, 32);
    if ((a - 1) % 3 === 2) continue;
    return { label: `${a}–${a + 4}`, x: X(colOf(a) + 1), y: T + rowOf(a) * H };
  }
}
function six() {
  const c = ri(0, 10), a = c * 3 + 1;
  return { label: `${a}–${a + 5}`, x: X(c + 1), y: GRID_B };
}
function five() { return { label: "0–00–1–2–3", x: GX, y: GRID_B }; }
function column() {
  const k = ri(0, 2), r = 2 - k;   // 1e kolom (1, 4, 7 …) ligt onderaan
  return { label: `${["1e", "2e", "3e"][k]} kolom`, x: X(12) + CW / 2, y: T + r * H + H / 2 };
}
function dozen() {
  const k = ri(0, 2);
  return { label: `${k * 12 + 1}–${k * 12 + 12}`, x: X(k * 4) + 4 * W - 14, y: GRID_B + DH / 2 };
}
const OUT = [["lowhigh", "1–18"], ["evenodd", "Even"], ["color", "Rood"], ["color", "Zwart"], ["evenodd", "Oneven"], ["lowhigh", "19–36"]];
function outside(type) {
  const opts = OUT.map((o, i) => [o, i]).filter(([o]) => o[0] === type);
  const [[, label], i] = pick(opts);
  return { label, x: X(i * 2) + 2 * W - 9, y: GRID_B + DH + OH / 2 };
}
const MAKE = { straight, split, street, corner, five, six, column, dozen, color: () => outside("color"), evenodd: () => outside("evenodd"), lowhigh: () => outside("lowhigh") };

// Welke inzetsoorten per niveau, met weging.
const POOLS = [
  [["straight", 3], ["split", 3], ["street", 2], ["corner", 3], ["six", 2], ["five", 1]],
  [["column", 2], ["dozen", 2], ["color", 1], ["evenodd", 1], ["lowhigh", 1]],
  [["straight", 3], ["split", 3], ["street", 2], ["corner", 3], ["six", 2], ["five", 1], ["column", 1], ["dozen", 1], ["color", 1], ["evenodd", 1], ["lowhigh", 1]]
];
export function randomBet(d) {
  const pool = POOLS[d] || POOLS[2], tot = pool.reduce((s, x) => s + x[1], 0);
  let r = R() * tot, type = pool[0][0];
  for (const [t, w] of pool) { r -= w; if (r <= 0) { type = t; break; } }
  return { type, ...MAKE[type]() };
}

/* ---------- tekening ---------- */
const NUM_RED = "#c62828", NUM_BLACK = "#1d1f21", FELT = "#1f6b45", LINE = "#e9f3ee";
export function tableSVG(chip) {
  let s = `<svg class="rt" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Amerikaanse roulettetafel met een fiche">`;
  s += `<rect x="0" y="0" width="${VW}" height="${VH}" rx="8" fill="${FELT}"/>`;
  const txt = (x, y, t, size = 11, fill = "#fff") => `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="700" text-anchor="middle" dominant-baseline="central">${t}</text>`;
  const box = (x, y, w, h, fill = "none") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${LINE}" stroke-width="1"/>`;
  // 00 en 0
  s += box(M, T, ZW, 1.5 * H) + txt(M + ZW / 2, (T + ZMID) / 2, "00");
  s += box(M, ZMID, ZW, 1.5 * H) + txt(M + ZW / 2, (ZMID + GRID_B) / 2, "0");
  // nummers
  for (let n = 1; n <= 36; n++) {
    const x = X(colOf(n)), y = T + rowOf(n) * H;
    s += box(x, y, W, H);
    s += `<rect x="${x + 3}" y="${y + 5}" width="${W - 6}" height="${H - 10}" rx="3" fill="${RED.has(n) ? NUM_RED : NUM_BLACK}"/>`;
    s += txt(x + W / 2, y + H / 2, n, 10.5);
  }
  // kolommen
  for (let r = 0; r < 3; r++) s += box(X(12), T + r * H, CW, H) + txt(X(12) + CW / 2, T + r * H + H / 2, "2 to 1", 7.5);
  // dozijnen
  ["1st 12", "2nd 12", "3rd 12"].forEach((l, k) => { s += box(X(k * 4), GRID_B, 4 * W, DH) + txt(X(k * 4) + 1.6 * W, GRID_B + DH / 2, l, 9.5); });
  // buiten-inzetten
  OUT.forEach(([, l], i) => {
    const x = X(i * 2), y = GRID_B + DH;
    s += box(x, y, 2 * W, OH);
    if (l === "Rood" || l === "Zwart") {
      const mx = x + 15, my = y + OH / 2;
      s += `<path d="M${mx - 12},${my} L${mx},${my - 7.5} L${mx + 12},${my} L${mx},${my + 7.5} Z" fill="${l === "Rood" ? NUM_RED : NUM_BLACK}" stroke="${LINE}" stroke-width=".8"/>`;
    } else s += txt(x + 15, y + OH / 2, { "1–18": "1–18", "19–36": "19–36", Even: "EVEN", Oneven: "ODD" }[l], 9);
  });
  // dikke lijnen: begin van een nieuw dozijn, en de grens tussen inside en outside bets
  const thick = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${LINE}" stroke-width="3" stroke-linecap="square"/>`;
  s += thick(X(4), T, X(4), GRID_B + DH) + thick(X(8), T, X(8), GRID_B + DH);
  s += thick(GX, GRID_B, X(12), GRID_B) + thick(X(12), T, X(12), GRID_B);
  // fiche
  if (chip) {
    s += `<g><circle cx="${chip.x}" cy="${chip.y}" r="8.5" fill="#f4c84a" stroke="#6b4a0d" stroke-width="1.4"/>`;
    s += `<circle cx="${chip.x}" cy="${chip.y}" r="5.6" fill="none" stroke="#6b4a0d" stroke-width="1" stroke-dasharray="2 2"/></g>`;
  }
  return s + "</svg>";
}
