// Picture bets (bijlage 5): vaste combinaties van fiches van 1 stuk rond één nummer.
// Bord zoals op het blaadje: nul links, dikke lijn met de dozens erboven, geen nummers.

const R = Math.random;
const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
const pick = arr => arr[Math.floor(R() * arr.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export const PAY = { six: 5, street: 11, corner: 8, split: 17, straight: 35 };
export const NAME = { six: "six line", street: "street", corner: "corner", split: "split", straight: "straight up" };

// De 14 pictures van het blaadje.
export const PICTURES = [
  { v: 16, b: { street: 1, six: 1 } },
  { v: 13, b: { six: 1, corner: 1 } },
  { v: 19, b: { street: 1, corner: 1 } },
  { v: 22, b: { six: 1, split: 1 } },
  { v: 25, b: { split: 1, corner: 1 } },
  { v: 28, b: { street: 1, split: 1 } },
  { v: 30, b: { six: 1, split: 1, corner: 1 } },
  { v: 33, b: { corner: 2, split: 1 } },
  { v: 40, b: { six: 1, straight: 1 } },
  { v: 43, b: { corner: 1, straight: 1 } },
  { v: 46, b: { street: 1, straight: 1 } },
  { v: 21, b: { six: 2, street: 1 } },
  { v: 52, b: { straight: 1, split: 1 } },
  { v: 69, b: { straight: 1, split: 2 } }
];
const chips = p => Object.values(p.b).reduce((s, x) => s + x, 0);

// Geometrie: kolom c = 0..11 van links (nul) naar rechts, rij r = 0..2 van de dikke lijn af (1, 4, 7 … ligt tegen de lijn).
const W = 64, H = 46, DH = 32, ZW = 48, PAD = 8;
const colOf = n => Math.floor((n - 1) / 3), rowOf = n => (n - 1) % 3;
const X = c => c * W, Y = r => r * H;

// Alle inzetten waar nummer n in zit (zonder de 0).
function betsWith(n) {
  const c = colOf(n), r = rowOf(n), b = [];
  b.push({ type: "straight", x: X(c) + W / 2, y: Y(r) + H / 2 });
  if (c > 0) b.push({ type: "split", x: X(c), y: Y(r) + H / 2 });
  if (c < 11) b.push({ type: "split", x: X(c + 1), y: Y(r) + H / 2 });
  if (r > 0) b.push({ type: "split", x: X(c) + W / 2, y: Y(r) });
  if (r < 2) b.push({ type: "split", x: X(c) + W / 2, y: Y(r + 1) });
  for (const dc of [0, 1]) for (const dr of [0, 1]) {
    const cc = c + dc, rr = r + dr;              // kruispunt rechtsonder/linksboven enz.
    if (cc < 1 || cc > 11 || rr < 1 || rr > 2) continue;
    b.push({ type: "corner", x: X(cc), y: Y(rr) });
  }
  b.push({ type: "street", x: X(c) + W / 2, y: 0 });
  if (c > 0) b.push({ type: "six", x: X(c), y: 0 });
  if (c < 11) b.push({ type: "six", x: X(c + 1), y: 0 });
  return b;
}

export function makePicture(d) {
  const pool = PICTURES.filter(p => d === 2 || chips(p) === (d === 0 ? 2 : 3));
  for (;;) {
    const p = pick(pool), n = ri(1, 36), all = betsWith(n), placed = [];
    let ok = true;
    for (const [type, k] of Object.entries(p.b)) {
      const opts = shuffle(all.filter(b => b.type === type));
      if (opts.length < k) { ok = false; break; }
      placed.push(...opts.slice(0, k));
    }
    if (ok) return { n, v: p.v, bets: placed };
  }
}

export function breakdown(pic) {
  const order = ["six", "street", "corner", "split", "straight"];
  return pic.bets.slice().sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))
    .map(b => `${NAME[b.type]} ${PAY[b.type]}`).join(" + ") + ` = ${pic.v}`;
}

const FELT = "#1f6b45", LINE = "#e9f3ee";
export function pictureSVG(pic) {
  const c = colOf(pic.n), cmin = Math.max(0, Math.min(c - 2, 7)), cmax = cmin + 4;
  const x0 = X(cmin) - (cmin === 0 ? ZW : PAD), x1 = X(cmax + 1) + PAD, y0 = -DH - 4, y1 = Y(3) + PAD;
  let s = `<svg class="pic" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" role="img" aria-label="Rouletteveld met een picture bet">`;
  s += `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${FELT}"/>`;
  const line = (a, b, cc, dd, w = 1.6) => `<line x1="${a}" y1="${b}" x2="${cc}" y2="${dd}" stroke="${LINE}" stroke-width="${w}" stroke-linecap="square"/>`;
  // nul links
  if (cmin === 0) s += `<path d="M0,0 L${-ZW + 14},0 Q${-ZW},0 ${-ZW},${H * 0.6} L${-ZW},${Y(3) - H * 0.6} Q${-ZW},${Y(3)} ${-ZW + 14},${Y(3)} L0,${Y(3)}" fill="none" stroke="${LINE}" stroke-width="1.6"/>`;
  // dozens boven de dikke lijn
  for (let k = 0; k < 3; k++) {
    const a = Math.max(X(k * 4), x0), b = Math.min(X(k * 4 + 4), x1);
    if (b <= a) continue;
    s += line(X(k * 4), -DH, X(k * 4), 0);
    const mid = (a + b) / 2;
    s += `<text x="${mid}" y="${-DH / 2}" fill="#fff" font-size="14" font-weight="700" text-anchor="middle" dominant-baseline="central">${["1st 12", "2nd 12", "3rd 12"][k]}</text>`;
  }
  s += line(x0, -DH, x1, -DH);
  // vakken
  for (let cc = Math.max(0, cmin - 1); cc <= Math.min(11, cmax + 1); cc++) s += line(X(cc), 0, X(cc), Y(3));
  if (cmax === 11) s += line(X(12), 0, X(12), Y(3));
  for (let r = 1; r <= 3; r++) s += line(x0 + (cmin === 0 ? ZW : 0), Y(r), x1, Y(r));
  s += line(x0, 0, x1, 0, 4.5);                       // dikke lijn
  // fiches
  for (const b of pic.bets) {
    s += `<g><circle cx="${b.x}" cy="${b.y}" r="11" fill="#f4c84a" stroke="#6b4a0d" stroke-width="1.6"/>`;
    s += `<circle cx="${b.x}" cy="${b.y}" r="7" fill="none" stroke="#6b4a0d" stroke-width="1.1" stroke-dasharray="2.4 2.2"/></g>`;
  }
  return s + "</svg>";
}
