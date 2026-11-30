// Inhoud: onderwerpen met vraaggeneratoren en voorbeeldtoetsen.

const R = Math.random;
export const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
export const pick = arr => arr[Math.floor(R() * arr.length)];
export const range = n => Array.from({ length: n }, (_, i) => i + 1);

// Getal in Nederlandse notatie: komma als decimaalteken, echt minteken.
export function fmt(n) {
  const r = Math.round(n * 1000) / 1000;
  return (r < 0 ? "−" : "") + String(Math.abs(r)).replace(".", ",");
}

export const DIFFS = ["Makkelijk", "Gemiddeld", "Moeilijk"];
// De uitbetalingstafels van roulette. Per niveau gaat de vermenigvuldiger verder.
export const TABLES = [5, 8, 11, 17, 35];
export const TBL = [{ list: TABLES, mult: 10 }, { list: TABLES, mult: 20 }, { list: TABLES, mult: 30 }];

function Q(cat, q, a, hint, extra = {}) {
  const t = extra.t || q;
  return { cat, q, t, a, hint: hint || "", key: cat + ":" + t, ...extra };
}

// Rekentrucs per uitbetalingstafel.
function tafelHint(t, m) {
  switch (t) {
    case 35: return `${m} × 30 + ${m} × 5 = ${m * 30} + ${m * 5}`;
    case 17: return `${m} × 20 − ${m} × 3 = ${m * 20} − ${m * 3}`;
    case 11: return `${m} × 10 + ${m} = ${m * 10} + ${m}`;
    case 8: return `drie keer verdubbelen: ${m * 2}, ${m * 4}, ${m * 8}`;
    case 5: return `${m} × 10 : 2 = ${m * 10} : 2`;
  }
  return "";
}

const tafelItem = (t, m) => Q("tafels", `${m} × ${t}`, t * m, tafelHint(t, m), { fk: `${t}x${m}` });

function tableItems(make) {
  return (d, tables) => {
    const T = TBL[d], ts = tables && tables.length ? tables : T.list;
    return ts.flatMap(t => range(T.mult).map(m => make(t, m)));
  };
}
function tableGen(make) {
  return (d, tables) => {
    const T = TBL[d];
    return make(tables && tables.length ? pick(tables) : pick(T.list), ri(1, T.mult));
  };
}

// Nieuwe onderwerpen komen in deze lijst, vóór "Alles door elkaar".
export const CATS = [
  {
    id: "tafels", name: "Uitbetalingstafels", sym: "×", color: "#1b7a4b", tables: true,
    desc: "De tafels van 5, 8, 11, 17 en 35. Kies zelf welke tafels je wilt oefenen.",
    levels: ["Tot en met ×10", "Tot en met ×20", "Tot en met ×30"],
    items: tableItems(tafelItem), gen: tableGen(tafelItem)
  },
  {
    id: "mix", name: "Alles door elkaar", sym: "?", color: "#c9a227", wide: true,
    desc: "Vragen uit alle onderwerpen door elkaar. Nieuwe onderwerpen komen er vanzelf bij.",
    levels: ["Makkelijk", "Gemiddeld", "Moeilijk"],
    gen(d) { return CAT[pick(MIXABLE)].gen(d); }
  }
];
export const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
export const MIXABLE = CATS.filter(c => c.id !== "mix").map(c => c.id);

/* ---------- voorbeeldtoetsen ---------- */
export const PRESETS = [
  { name: "Alle tafels t/m ×20", parts: [{ cat: "tafels", d: 1, tables: TABLES.slice() }], count: 50, limit: 0 },
  { name: "Snelle tafels: 5 seconden per som", parts: [{ cat: "tafels", d: 1, tables: TABLES.slice() }], count: 25, limit: 5 },
  { name: "Alleen 17 en 35", parts: [{ cat: "tafels", d: 1, tables: [17, 35] }], count: 25, limit: 0 },
  { name: "Alle tafels t/m ×10", parts: [{ cat: "tafels", d: 0, tables: TABLES.slice() }], count: 25, limit: 0 }
];
