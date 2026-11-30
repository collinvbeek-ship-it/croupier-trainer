// Inhoud: onderwerpen met vraaggeneratoren, winkelartikelen en voorbeeldtoetsen.

export let R = Math.random;
export const setRng = f => { R = f || Math.random; };
export const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
export const pick = arr => arr[Math.floor(R() * arr.length)];
export const range = n => Array.from({ length: n }, (_, i) => i + 1);

// Voorspelbare random op basis van tekst (voor de dagelijkse uitdaging).
export function seeded(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let s = h >>> 0;
  return () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

/* ---------- winkel ---------- */
// Binnen elke categorie kost elk volgend item 50 munten meer.
const step = (list, from) => list.map((x, i) => ({ ...x, price: x.free ? 0 : from + 50 * (i - list.filter(y => y.free).length) }));

export const THEMES = step([
  { id: "casino", name: "Casino", l: "#1b7a4b", d: "#3ccf8a", free: true },
  { id: "blauw", name: "Blauw", l: "#1f6feb", d: "#4c8dff", free: true },
  { id: "oceaan", name: "Oceaan", l: "#0a7c86", d: "#2cc5d1" },
  { id: "bos", name: "Bos", l: "#2b7a3d", d: "#5cc46f" },
  { id: "kers", name: "Kers", l: "#c92a2a", d: "#ff6b6b" },
  { id: "zonsondergang", name: "Zonsondergang", l: "#c2410c", d: "#ff8a4c" },
  { id: "framboos", name: "Framboos", l: "#c2255c", d: "#ff6b9a" },
  { id: "munt", name: "Munt", l: "#087f5b", d: "#38d9a9" },
  { id: "paars", name: "Paars", l: "#6741d9", d: "#9b7bff" },
  { id: "koffie", name: "Koffie", l: "#7c4a1e", d: "#d9a066" },
  { id: "leisteen", name: "Leisteen", l: "#475569", d: "#94a3b8" },
  { id: "goud", name: "Goud", l: "#a15c00", d: "#ffc233" },
  { id: "olijf", name: "Olijf", l: "#5c6b0a", d: "#b5cf3a" },
  { id: "middernacht", name: "Middernacht", l: "#2f3b8f", d: "#8c9cff" },
  { id: "aubergine", name: "Aubergine", l: "#862e9c", d: "#e599f7" },
  { id: "robijn", name: "Robijn", l: "#a61e4d", d: "#f06595" },
  { id: "grafiet", name: "Grafiet", l: "#343a40", d: "#ced4da" }
], 150);

// Avatars worden op volgorde vrijgespeeld: van gewone dieren naar magische figuren.
export const AVATARS = step([
  { id: "fox", e: "🦊", free: true }, { id: "panda", e: "🐼", free: true }, { id: "frog", e: "🐸", free: true }, { id: "cat", e: "🐱", free: true },
  { id: "dog", e: "🐶" }, { id: "hamster", e: "🐹" }, { id: "rabbit", e: "🐰" }, { id: "chick", e: "🐥" },
  { id: "pig", e: "🐷" }, { id: "cow", e: "🐮" }, { id: "bear", e: "🐻" }, { id: "koala", e: "🐨" },
  { id: "hedgehog", e: "🦔" }, { id: "owl", e: "🦉" }, { id: "penguin", e: "🐧" }, { id: "turtle", e: "🐢" },
  { id: "monkey", e: "🐵" }, { id: "sloth", e: "🦥" }, { id: "giraffe", e: "🦒" }, { id: "zebra", e: "🦓" },
  { id: "elephant", e: "🐘" }, { id: "flamingo", e: "🦩" }, { id: "parrot", e: "🦜" }, { id: "bee", e: "🐝" },
  { id: "butterfly", e: "🦋" }, { id: "lion", e: "🦁" }, { id: "tiger", e: "🐯" }, { id: "wolf", e: "🐺" },
  { id: "dolphin", e: "🐬" }, { id: "whale", e: "🐳" }, { id: "octopus", e: "🐙" }, { id: "shark", e: "🦈" },
  { id: "unicorn", e: "🦄" }, { id: "dino", e: "🦖" }, { id: "dragon", e: "🐲" }, { id: "robot", e: "🤖" },
  { id: "ghost", e: "👻" }, { id: "alien", e: "👽" }, { id: "pumpkin", e: "🎃" }, { id: "cowboy", e: "🤠" },
  { id: "ninja", e: "🥷" }, { id: "wizard", e: "🧙" }, { id: "fairy", e: "🧚" }, { id: "mermaid", e: "🧜" },
  { id: "vampire", e: "🧛" }, { id: "hero", e: "🦸" }, { id: "crown", e: "👑" }
], 100);
export const FREE_AVATARS = AVATARS.filter(a => !a.price).map(a => a.id);

export const FRAMES = step([
  { id: "none", name: "Standaard", css: "var(--accent)", free: true },
  { id: "brons", name: "Brons", css: "linear-gradient(135deg,#8b4513,#e0a96d,#a0522d)" },
  { id: "zilver", name: "Zilver", css: "linear-gradient(135deg,#868e96,#f1f3f5,#8e9aa6)" },
  { id: "goud", name: "Goud", css: "linear-gradient(135deg,#b8860b,#ffe066,#c99700)" },
  { id: "smaragd", name: "Smaragd", css: "linear-gradient(135deg,#087f5b,#63e6be,#0ca678)" },
  { id: "robijn", name: "Robijn", css: "linear-gradient(135deg,#a61e4d,#ff8787,#c2255c)" },
  { id: "saffier", name: "Saffier", css: "linear-gradient(135deg,#1c3faa,#74c0fc,#364fc7)" },
  { id: "vuur", name: "Vuur", css: "linear-gradient(135deg,#c92a2a,#ffd43b,#e8590c)" },
  { id: "regenboog", name: "Regenboog", css: "conic-gradient(#ff6b6b,#ffd43b,#69db7c,#4dabf7,#9775fa,#ff6b6b)" },
  { id: "galaxy", name: "Galaxy", css: "conic-gradient(#3b2a7a,#b197fc,#1c1452,#e599f7,#3b2a7a)" }
], 300);

export const POWERUPS = step([
  { id: "time", name: "Extra tijd", desc: "+15 seconden tijdens een race." },
  { id: "joker", name: "Joker", desc: "Sla een lastige som over. Je reeks op rij blijft heel." },
  { id: "freeze", name: "Reeksbeschermer", desc: "Mis je een dag? Dan blijft je dagreeks toch staan." },
  { id: "boost", name: "Muntenbooster", desc: "Dubbele munten tijdens je volgende toets, race of uitdaging. Gaat vanzelf." }
], 50);

/* ---------- voorbeeldtoetsen ---------- */
export const PRESETS = [
  { name: "Alle tafels t/m ×20", parts: [{ cat: "tafels", d: 1, tables: TABLES.slice() }], count: 50, limit: 0 },
  { name: "Snelle tafels: 5 seconden per som", parts: [{ cat: "tafels", d: 1, tables: TABLES.slice() }], count: 25, limit: 5 },
  { name: "Alleen 17 en 35", parts: [{ cat: "tafels", d: 1, tables: [17, 35] }], count: 25, limit: 0 },
  { name: "Alle tafels t/m ×10", parts: [{ cat: "tafels", d: 0, tables: TABLES.slice() }], count: 25, limit: 0 }
];
