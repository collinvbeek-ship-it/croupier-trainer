// Uitbetalingsvolgorde: bord zoals in het lesboek (0 boven, streets/six lines op de dikke lijn rechts,
// dozens en kansen rechts daarvan). Gekleurde fiches van verschillende spelers rond het winnende nummer.

const R = Math.random;
const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const GX = 4, W = 90, H = 52, ZH = 52, T = 4, DW = 40, OW = 40, CH = 34;
const G0 = T + ZH, GB = G0 + 12 * H, SX = GX + 3 * W;            // SX: dikke lijn voor streets en six lines
const VW = SX + DW + OW + 4;
const colOf = n => (n - 1) % 3, rowOf = n => Math.floor((n - 1) / 3);
const cxN = n => GX + colOf(n) * W + W / 2, cyN = n => G0 + rowOf(n) * H + H / 2;
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export const PAYS = { six: 5, street: 11, corner: 8, split: 17, straight: 35 };
export const TYPE_NL = { six: "Six line", street: "Street", corner: "Corner", split: "Split", straight: "Straight up" };

// Volgorde uit bijlage 3. De cilinder staat aan de kant van de 0 (boven), de dealer aan de kant van kolom 1 (links).
// Eerst de dikke lijn, goedkoopste eerst (six lines, dan street). Dan corners, dan splits, dan straight up.
// Binnen een groep eerst het verst van de cilinder (onder), dan het verst van de dealer (rechts).
export function betsAround(n) {
  const c = colOf(n), r = rowOf(n), x0 = GX + c * W, y0 = G0 + r * H, b = [];
  const add = (rank, type, label, x, y) => b.push({ rank, type, label, x, y });
  if (r < 11) add(1, "six", `${r * 3 + 1}–${r * 3 + 6}`, SX, y0 + H);
  if (r > 0) add(2, "six", `${r * 3 - 2}–${r * 3 + 3}`, SX, y0);
  add(3, "street", `${r * 3 + 1}–${r * 3 + 3}`, SX, y0 + H / 2);
  if (r < 11 && c < 2) add(4, "corner", `${n}–${n + 4}`, x0 + W, y0 + H);
  if (r < 11 && c > 0) add(5, "corner", `${n - 1}–${n + 3}`, x0, y0 + H);
  if (r > 0 && c < 2) add(6, "corner", `${n - 3}–${n + 1}`, x0 + W, y0);
  if (r > 0 && c > 0) add(7, "corner", `${n - 4}–${n}`, x0, y0);
  if (r < 11) add(8, "split", `${n}–${n + 3}`, x0 + W / 2, y0 + H);
  if (c < 2) add(9, "split", `${n}–${n + 1}`, x0 + W, y0 + H / 2);
  if (c > 0) add(10, "split", `${n - 1}–${n}`, x0, y0 + H / 2);
  if (r > 0) add(11, "split", `${n - 3}–${n}`, x0 + W / 2, y0);
  add(12, "straight", String(n), x0 + W / 2, y0 + H / 2);
  return b;
}

export const PLAYER_COLORS = [
  { name: "Oranje", c: "#f08c00", ink: "#fff" }, { name: "Blauw", c: "#1c7ed6", ink: "#fff" },
  { name: "Paars", c: "#7048e8", ink: "#fff" }, { name: "Roze", c: "#e64980", ink: "#fff" },
  { name: "Geel", c: "#fcc419", ink: "#2b2100" }, { name: "Wit", c: "#f8f9fa", ink: "#1d1f21" },
  { name: "Bruin", c: "#8d5524", ink: "#fff" }, { name: "Turquoise", c: "#15aabf", ink: "#fff" }
];

// Niveaus: [aantal kleuren], [aantal inzetten], max stukken per fiche
const LEVELS = [{ p: [2, 2], k: [3, 3], st: 1 }, { p: [3, 3], k: [4, 5], st: 2 }, { p: [3, 5], k: [5, 8], st: 3 }];

export function makeRound(d) {
  const L = LEVELS[d] || LEVELS[1];
  const n = ri(4, 36), all = betsAround(n);
  const k = Math.min(all.length, ri(L.k[0], L.k[1]));
  const p = Math.min(k, ri(L.p[0], L.p[1]));
  const bets = shuffle(all).slice(0, k).map(b => ({ ...b, count: ri(1, L.st) }));
  const colors = shuffle(PLAYER_COLORS).slice(0, p);
  // elke kleur minstens één inzet, de rest willekeurig verdeeld
  const owner = shuffle(bets.map((_, i) => (i < p ? i : ri(0, p - 1))));
  bets.forEach((b, i) => { b.player = owner[i]; });
  const players = colors.map((col, i) => {
    const mine = bets.filter(b => b.player === i);
    return { name: col.name, color: col.c, ink: col.ink, first: Math.min(...mine.map(b => b.rank)), pay: mine.reduce((s, b) => s + b.count * PAYS[b.type], 0),
      bets: mine.map(b => ({ type: b.type, label: b.label, count: b.count })) };
  });
  [...players].sort((a, b) => a.first - b.first).forEach((pl, i) => { pl.order = i + 1; });
  return { n, bets, players };
}

/* ---------- tekening ---------- */
const FELT = "#1f6b45", LINE = "#e9f3ee", NUM_RED = "#c62828", NUM_BLACK = "#1d1f21";
export function payoutSVG(round) {
  const { n, bets, players } = round, r = rowOf(n);
  const rmin = Math.max(0, r - 2), rmax = Math.min(11, r + 2);
  const y1 = rmin === 0 ? 0 : G0 + rmin * H - 2, y2 = rmax === 11 ? GB + CH + 4 : G0 + (rmax + 1) * H + 10;
  // Extra rand: links de dealer, bovenaan de cilinder (aan de kant van de 0).
  const DL = 34, CT = 34, vx = -DL, vy = y1 - CT, vw = VW + DL, vh = y2 - y1 + CT;
  let s = `<svg class="pay" viewBox="${vx} ${vy} ${vw} ${vh}" role="img" aria-label="Rouletteveld met fiches rond nummer ${n}, cilinder boven, dealer links">`;
  s += `<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#163f2b"/>`;
  s += `<rect x="0" y="0" width="${VW}" height="${GB + CH + 8}" fill="${FELT}"/>`;
  const box = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${LINE}" stroke-width="1.4"/>`;
  const txt = (x, y, t, size = 16, fill = "#fff") => `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="700" text-anchor="middle" dominant-baseline="central">${t}</text>`;
  const vtxt = (x, y, t, size = 13) => `<text x="${x}" y="${y}" fill="#fff" font-size="${size}" font-weight="700" text-anchor="middle" dominant-baseline="central" transform="rotate(-90 ${x} ${y})">${t}</text>`;
  s += box(GX, T, 1.5 * W, ZH) + txt(GX + 0.75 * W, T + ZH / 2, "0") + box(GX + 1.5 * W, T, 1.5 * W, ZH) + txt(GX + 2.25 * W, T + ZH / 2, "00");
  for (let m = 1; m <= 36; m++) {
    const x = GX + colOf(m) * W, y = G0 + rowOf(m) * H;
    s += box(x, y, W, H);
    if (m === n) s += `<rect x="${x + 3}" y="${y + 3}" width="${W - 6}" height="${H - 6}" rx="5" fill="rgba(255,255,255,.18)" stroke="#ffe066" stroke-width="2.5"/>`;
    s += `<rect x="${x + W / 2 - 16}" y="${y + 12}" width="32" height="${H - 24}" rx="4" fill="${RED.has(m) ? NUM_RED : NUM_BLACK}" opacity=".85"/>`;
    s += txt(x + W / 2, y + H / 2, m, 14);
  }
  ["1st 12", "2nd 12", "3rd 12"].forEach((l, k) => { const y = G0 + k * 4 * H; s += box(SX, y, DW, 4 * H) + vtxt(SX + DW / 2, y + 2 * H, l, 14); });
  ["1–18", "EVEN", "RED", "BLACK", "ODD", "19–36"].forEach((l, k) => {
    const x = SX + DW, y = G0 + k * 2 * H, mx = x + OW / 2, my = y + H;
    s += box(x, y, OW, 2 * H);
    if (l === "RED" || l === "BLACK") s += `<path d="M${mx},${my - 24} L${mx + 11},${my} L${mx},${my + 24} L${mx - 11},${my} Z" fill="${l === "RED" ? NUM_RED : NUM_BLACK}" stroke="${LINE}" stroke-width="1"/>`;
    else s += vtxt(mx, my, l, 13);
  });
  for (let c = 0; c < 3; c++) s += box(GX + c * W, GB, W, CH) + txt(GX + c * W + W / 2, GB + CH / 2, "2 to 1", 12);
  const thick = (a, b, c, d) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${LINE}" stroke-width="4" stroke-linecap="square"/>`;
  s += thick(SX, G0, SX, GB) + thick(GX, GB, SX, GB) + thick(GX, G0 + 4 * H, SX + DW, G0 + 4 * H) + thick(GX, G0 + 8 * H, SX + DW, G0 + 8 * H);
  // cilinder en dealer
  const midY = (Math.max(y1, G0) + y2) / 2, cyl = vy + CT / 2;
  s += `<rect x="${vx}" y="${vy}" width="${vw}" height="${CT - 4}" fill="#0f2f20"/>`;
  s += `<circle cx="${GX + 1.5 * W - 52}" cy="${cyl - 2}" r="11" fill="#7a4b22" stroke="#e0b25a" stroke-width="2"/><circle cx="${GX + 1.5 * W - 52}" cy="${cyl - 2}" r="4" fill="#e0b25a"/>`;
  s += `<text x="${GX + 1.5 * W - 34}" y="${cyl - 2}" fill="#ffe8a3" font-size="15" font-weight="800" dominant-baseline="central">CILINDER ▲</text>`;
  s += `<rect x="${vx}" y="${vy + CT - 4}" width="${DL - 4}" height="${vh - CT + 4}" fill="#0f2f20"/>`;
  s += `<circle cx="${vx + (DL - 4) / 2}" cy="${midY - 58}" r="7" fill="#ffe8a3"/><path d="M${vx + (DL - 4) / 2 - 10},${midY - 38} a10,10 0 0 1 20,0 z" fill="#ffe8a3"/>`;
  s += `<text x="${vx + (DL - 4) / 2}" y="${midY + 10}" fill="#ffe8a3" font-size="14" font-weight="800" text-anchor="middle" dominant-baseline="central" transform="rotate(-90 ${vx + (DL - 4) / 2} ${midY + 10})">DEALER</text>`;
  // fiches
  for (const b of bets) {
    const pl = players[b.player];
    s += `<g><circle cx="${b.x}" cy="${b.y}" r="14" fill="${pl.color}" stroke="#1d1f21" stroke-width="1.6"/>`;
    s += `<circle cx="${b.x}" cy="${b.y}" r="10" fill="none" stroke="${pl.ink}" stroke-opacity=".7" stroke-width="1.3" stroke-dasharray="3 2.5"/>`;
    s += txt(b.x, b.y + 0.5, b.count, 13, pl.ink) + "</g>";
  }
  return s + "</svg>";
}
