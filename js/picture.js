// Picture bets (bijlage 5): vaste combinaties van fiches van 1 stuk rond één nummer.
// Bord zoals op het blaadje: nul links, dikke lijn met de dozens erboven, geen nummers.

const R = Math.random;
const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
const pick = arr => arr[Math.floor(R() * arr.length)];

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

// Vaste vormen zoals op het blaadje. a = de kolom waar het plaatje om draait; posities als [soort, x, y].
const L1 = a => X(a), MID = a => X(a) + W / 2, L2 = a => X(a + 1);
const TOP = 0, R1 = Y(1), C1 = Y(1) + H / 2, C0 = Y(0) + H / 2;
const SHAPES = {
  13: a => [["six", L1(a), TOP], ["corner", L1(a), R1]],
  30: a => [["six", L1(a), TOP], ["split", L1(a), C0], ["corner", L1(a), R1]],
  52: a => [["split", L1(a), C1], ["straight", MID(a), C1]],
  19: a => [["street", MID(a), TOP], ["corner", L1(a), R1]],
  40: a => [["six", L1(a), TOP], ["straight", MID(a), C1]],
  16: a => [["six", L1(a), TOP], ["street", MID(a), TOP]],
  21: a => [["six", L1(a), TOP], ["street", MID(a), TOP], ["six", L2(a), TOP]],
  25: a => [["corner", L1(a), R1], ["split", MID(a), R1]],
  69: a => [["split", L1(a), C1], ["straight", MID(a), C1], ["split", L2(a), C1]],
  22: a => [["six", L1(a), TOP], ["split", MID(a), R1]],
  33: a => [["corner", L1(a), R1], ["split", MID(a), R1], ["corner", L2(a), R1]],
  28: a => [["street", MID(a), TOP], ["split", MID(a), R1]],
  43: a => [["corner", L1(a), R1], ["straight", MID(a), C1]],
  46: a => [["street", MID(a), TOP], ["straight", MID(a), C1]]
};

export function makePicture(d) {
  const pool = PICTURES.filter(p => d === 2 || chips(p) === (d === 0 ? 2 : 3));
  const p = pick(pool), a = 1;                      // altijd op dezelfde plek als op het blaadje
  const bets = SHAPES[p.v](a).map(([type, x, y]) => ({ type, x, y }));
  return { n: a * 3 + 2, v: p.v, bets };
}

export function breakdown(pic) {
  const order = ["six", "street", "corner", "split", "straight"];
  return pic.bets.slice().sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))
    .map(b => `${NAME[b.type]} ${PAY[b.type]}`).join(" + ") + ` = ${pic.v}`;
}

const FELT = "#1f6b45", LINE = "#e9f3ee";
export function pictureSVG(pic) {
  const cmin = 0, cmax = 3;                          // uitsnede van het blaadje: nul + eerste 4 kolommen
  const x0 = X(cmin) - (cmin === 0 ? ZW : PAD), x1 = X(cmax + 1) + PAD, y0 = -DH - 4, y1 = Y(3) + PAD;
  let s = `<svg class="pic" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" role="img" aria-label="Rouletteveld met een picture bet">`;
  s += `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${FELT}"/>`;
  const line = (a, b, cc, dd, w = 1.6) => `<line x1="${a}" y1="${b}" x2="${cc}" y2="${dd}" stroke="${LINE}" stroke-width="${w}" stroke-linecap="square"/>`;
  // nul links
  if (cmin === 0) s += `<path d="M0,0 L${-ZW + 14},0 Q${-ZW},0 ${-ZW},${H * 0.6} L${-ZW},${Y(3) - H * 0.6} Q${-ZW},${Y(3)} ${-ZW + 14},${Y(3)} L0,${Y(3)}" fill="none" stroke="${LINE}" stroke-width="1.6"/>`;
  // dozens boven de dikke lijn
  for (let k = 0; k < 1; k++) {
    const a = Math.max(X(k * 4), x0), b = Math.min(X(k * 4 + 4), x1);
    if (b <= a) continue;
    s += line(X(k * 4), -DH, X(k * 4), 0);
    const mid = (a + b) / 2;
    s += `<text x="${mid}" y="${-DH / 2}" fill="#fff" font-size="14" font-weight="700" text-anchor="middle" dominant-baseline="central" transform="rotate(180 ${mid} ${-DH / 2})">${["1st 12", "2nd 12", "3rd 12"][k]}</text>`;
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
