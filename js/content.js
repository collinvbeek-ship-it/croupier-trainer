// Inhoud: onderwerpen met vraaggeneratoren en voorbeeldtoetsen.
import { colorOf, colorHint, COLORS, BETS, BET, randomBet, tableSVG } from "./roulette.js";
import { randomSpot, TYPE_NAMES } from "./blank.js";
import { makeRound, payoutSVG, betsAround, TYPE_NL, PAYS } from "./payout.js";
import { makePicture, pictureSVG, breakdown } from "./picture.js";

const R = Math.random;
export const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
export const pick = arr => arr[Math.floor(R() * arr.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const range = n => Array.from({ length: n }, (_, i) => i + 1);

// Getal in Nederlandse notatie: komma als decimaalteken, echt minteken.
export function fmt(n) {
  const r = Math.round(n * 1000) / 1000;
  return (r < 0 ? "−" : "") + String(Math.abs(r)).replace(".", ",");
}

export const DIFFS = ["Makkelijk", "Gemiddeld", "Moeilijk"];
// De uitbetalingstafels van roulette. Per niveau gaat de vermenigvuldiger verder.
export const TABLES = [5, 8, 11, 17, 35];
// Niveau 0 = t/m ×10, niveau 1 = t/m ×20. Index 2 vangt oude opgeslagen toetsen op.
export const TBL = [{ list: TABLES, mult: 10 }, { list: TABLES, mult: 20 }, { list: TABLES, mult: 20 }];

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
    const T = TBL[d], own = (tables || []).filter(t => T.list.includes(t)), ts = own.length ? own : T.list;
    return ts.flatMap(t => range(T.mult).map(m => make(t, m)));
  };
}
function tableGen(make) {
  return (d, tables) => {
    const T = TBL[d];
    const own = (tables || []).filter(t => T.list.includes(t));
    return make(pick(own.length ? own : T.list), ri(1, T.mult));
  };
}

/* ---------- kleuren ---------- */
const KLEUR_SETS = [range(12).map(String), range(24).map(String), ["0", "00", ...range(36).map(String)]];
function kleurItem(n) {
  const num = n === "0" || n === "00" ? n : +n, c = colorOf(num);
  return Q("kleuren", n, c, colorHint(num), {
    t: `Kleur van ${n}`, fk: "k" + n, noEq: true,
    choices: COLORS, ai: COLORS.findIndex(x => x.toLowerCase() === c), answerText: c.charAt(0).toUpperCase() + c.slice(1), choiceStyle: "colors"
  });
}

/* ---------- inzetten ---------- */
const BET_NAMES = BETS.map(b => b.name);
function betItem(d) {
  const bet = randomBet(d), B = BET[bet.type];
  return Q("inzetten", "", B.p, `${B.name}${B.fr ? ` (${B.fr})` : ""} op ${bet.label}: ${B.p} tegen 1`, {
    t: `${B.name}: ${bet.label}`, visual: tableSVG(bet), noEq: true,
    steps: [
      { kind: "choice", name: "inzet", label: "Welke inzet ligt hier?", choices: BET_NAMES, a: BETS.indexOf(B) },
      { kind: "num", name: "uitbetaling", label: "Wat is de uitbetaling?", unit: "tegen 1", a: B.p }
    ],
    answerText: `${B.name}, ${B.p} tegen 1`
  });
}

/* ---------- waar ligt het? ---------- */
function plekItem(d) {
  const s = randomSpot(d), name = TYPE_NAMES[s.type];
  return Q("plaatsen", s.label, s.id, `${s.label} is een ${name.toLowerCase()}. De groene chip laat zien waar hij ligt.`, {
    t: `Waar ligt ${s.label}`, noEq: true,
    steps: [{ kind: "tap", name: "plek", a: s.id }],
    answerText: `${name} ${s.label}`
  });
}

/* ---------- uitbetalingsvolgorde ---------- */
const VOLGORDE_UITLEG = "Eerst de dikke lijn, goedkoopste eerst: six lines, dan de street. Dan de corners, dan de splits en als laatste de straight up. Binnen een groep eerst wat het verst van de cilinder ligt, dan wat het verst van de dealer ligt. Een kleur met meer inzetten krijgt alles bij zijn eerste inzet.";
function volgordeItem(d) {
  const rd = makeRound(d), pl = rd.players;
  const sorted = [...pl].sort((a, b) => a.order - b.order);
  return Q("volgorde", `Nummer ${rd.n} valt`, 0, VOLGORDE_UITLEG, {
    t: `Nummer ${rd.n} · ${pl.length} kleuren`, visual: payoutSVG(rd), noEq: true,
    steps: [{ kind: "form", name: "volgorde", label: `Nummer ${rd.n} valt`, parts: pl.length * 2,
      rows: pl.map(p => ({ name: p.name, color: p.color, ink: p.ink, order: p.order, pay: p.pay,
        detail: p.bets.map(b => `${b.count}× ${TYPE_NL[b.type].toLowerCase()} ${b.label} = ${b.count * PAYS[b.type]}`).join(", ") })) }],
    answerText: sorted.map(p => `${p.order}. ${p.name} ${p.pay}`).join(" · ")
  });
}

/* ---------- wissels ---------- */
// Eén stack = 20 kleurenchips. Losse chips: 5 t/m 13 via cutting, 14 t/m 19 via sliding off.
const CHIP_VALUES = [2.5, 5, 10, 20, 50];
const fv = n => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","));   // 2.5 -> "2,50"
const eur = n => `€ ${fv(n)}`;
const box = html => `<div class="wprompt">${html}</div>`;
// Annoncering zoals in het boek: per stack 20 erbij, daarna losse chips in vijftallen (cutting), dan de rest.
function annonce(chips, v) {
  const out = [];
  let c = 0;
  while (c + 20 <= chips) { c += 20; out.push(c); }
  while (chips - c >= 5) { c += 5; out.push(c); }
  if (chips > c) out.push(chips);
  return `${out.join(", ")} à ${fv(v)} maakt ${eur(chips * v)}, voor ${eur(chips * v)}`;
}
function wisselItem(d) {
  const kinds = d === 0 ? ["waarde", "waarde", "terug"] : d === 1 ? ["tellen", "annonce", "annonce", "methode", "controle"] : ["waarde", "terug", "tellen", "annonce", "methode", "controle"];
  const kind = pick(kinds), v = pick(CHIP_VALUES);
  if (kind === "waarde")
    return Q("wissels", `Stack à ${fv(v)}`, 20 * v, `Een stack is 20 chips: 20 × ${fv(v)} = ${fv(20 * v)}.`, {
      t: `Stack à ${fv(v)}`, noEq: true, steps: [{ kind: "num", name: "waarde", label: `Een stack à ${fv(v)} is … waard`, unit: "euro", a: 20 * v }], answerText: eur(20 * v) });
  if (kind === "terug")
    return Q("wissels", `Stack van ${eur(20 * v)}`, v, `${fv(20 * v)} : 20 = ${fv(v)}.`, {
      t: `Stack van ${eur(20 * v)}`, noEq: true, visual: box(`Een stack is <b>${eur(20 * v)}</b> waard`),
      steps: [{ kind: "num", name: "chipwaarde", label: "Wat is één chip waard?", unit: "euro", a: v }], answerText: eur(v) });
  if (kind === "methode") {
    const n = ri(5, 19), cut = n <= 13, opts = ["Cutting", "Sliding off"];
    return Q("wissels", `${n} losse chips`, opts[cut ? 0 : 1], "5 t/m 13 losse chips: cutting. 14 t/m 19 losse chips: sliding off.", {
      t: `${n} losse chips`, noEq: true, visual: box(`<b>${n}</b> losse kleurenchips vormen`),
      steps: [{ kind: "choice", style: "duo", name: "methode", label: "Hoe vorm je ze?", choices: opts, a: cut ? 0 : 1 }], answerText: opts[cut ? 0 : 1] });
  }
  if (kind === "controle") {
    const yes = v >= 20, opts = ["Ja", "Nee"];
    return Q("wissels", `Stack à ${fv(v)}`, opts[yes ? 0 : 1], "Een stack met kleurenchips van € 20 of meer per chip wordt op aantal gecontroleerd (4 fracties van 5 chips of checkstack).", {
      t: `Controle stack à ${fv(v)}`, noEq: true, visual: box(`Je wisselt een stack à <b>${fv(v)}</b>`),
      steps: [{ kind: "choice", style: "duo", name: "controle", label: "Controleer je de stack op aantal?", choices: opts, a: yes ? 0 : 1 }], answerText: opts[yes ? 0 : 1] });
  }
  // tellen en annonce: een bedrag dat in chips van v uitkomt
  const wv = pick(CHIP_VALUES);
  let chips;
  if (kind === "annonce") { const st = ri(1, 3), loose = pick([0, 5, 6, 7, 8, 9, 10, 11, 12, 13]); chips = st * 20 + loose; }
  else chips = ri(21, 79);
  const amount = chips * wv, prompt = box(`<b>${eur(amount)}</b> wisselen in kleurenchips van ${eur(wv)}`);
  if (kind === "tellen") {
    const st = Math.floor(chips / 20), loose = chips % 20;
    return Q("wissels", `${eur(amount)} à ${fv(wv)}`, chips, `${fv(amount)} : ${fv(wv)} = ${chips} chips = ${st} ${st === 1 ? "stack" : "stacks"} van 20 + ${loose} losse chips.`, {
      t: `${eur(amount)} in chips van ${fv(wv)}`, noEq: true, visual: prompt,
      steps: [{ kind: "num", name: "stacks", label: "Hoeveel stacks?", unit: "stacks", a: st }, { kind: "num", name: "losse chips", label: "En hoeveel losse chips?", unit: "chips", a: loose }],
      answerText: `${st} ${st === 1 ? "stack" : "stacks"} en ${loose} losse chips` });
  }
  const good = annonce(chips, wv);
  const wrong = new Set();
  wrong.add(annonce(chips, wv).replace(/maakt € \d+, voor € \d+/, `maakt ${eur((chips + 5) * wv)}, voor ${eur((chips + 5) * wv)}`));
  wrong.add(annonce(chips + (chips % 20 ? 1 : 5), wv).replace(/maakt € \d+, voor € \d+/, `maakt ${eur(amount)}, voor ${eur(amount)}`));
  const other = pick(CHIP_VALUES.filter(x => x !== wv));
  wrong.add(good.replace(`à ${fv(wv)} `, `à ${fv(other)} `));
  wrong.add(annonce(chips - 5 > 20 ? chips - 5 : chips + 10, wv));
  const opts = shuffle([good, ...[...wrong].filter(x => x !== good).slice(0, 3)]);
  return Q("wissels", `${eur(amount)} à ${fv(wv)}`, good, `${fv(amount)} : ${fv(wv)} = ${chips} chips. Stacks tel je per 20, losse chips per 5 (cutting).`, {
    t: `Annoncering ${eur(amount)} à ${fv(wv)}`, noEq: true, visual: prompt,
    steps: [{ kind: "choice", style: "list", name: "annoncering", label: "Wat annonceer je?", choices: opts, a: opts.indexOf(good) }], answerText: good });
}

/* ---------- combinatiebetalingen (kleurenchips en waardechips) ---------- */
const nl = n => n.toLocaleString("nl-NL");                       // 1000 -> "1.000", 2.5 -> "2,5"
const PLAQUES = [1000, 5000, 10000], PLAQUE_CHIPS = [2.5, 5, 10, 20, 50, 100];
// Doortellen met stacks vanaf een beginwaarde: "140-160-180", en hoe de rest gevormd wordt.
function doortellen(from, to) {
  const steps = [];
  for (let c = from + 20; c <= to; c += 20) steps.push(c);
  const rest = to - (steps.length ? steps[steps.length - 1] : from);
  const how = rest >= 14 ? "sliding off" : rest >= 5 ? "cutting" : "losse chips";
  return { steps, rest, how };
}
function combiItem(d) {
  const kinds = d === 0 ? ["plaque"] : d === 1 ? ["sit1", "sit2"] : ["plaque", "sit1", "sit2"];
  const kind = pick(kinds);
  if (kind === "plaque" || kind === "plaqueterug") {
    const P = pick(PLAQUES), v = pick(PLAQUE_CHIPS), n = P / v;
    if (kind === "plaque")
      return Q("combi", `Plaque ${nl(P)} à ${nl(v)}`, n, `${nl(P)} : ${nl(v)} = ${nl(n)} chips.`, {
        t: `Plaque ${nl(P)}, chipwaarde ${nl(v)}`, noEq: true,
        visual: box(`De plaquewaarde is <b>${nl(P)}</b>.<br>Met de chipwaarde <b>${nl(v)}</b> is dat …`),
        steps: [{ kind: "num", name: "chips", label: "Hoeveel chips?", unit: "chips", a: n }], answerText: `${nl(n)} chips` });
    return Q("combi", `Plaque ${nl(P)}: ${nl(n)} chips`, v, `${nl(P)} : ${nl(n)} = ${nl(v)}.`, {
      t: `${nl(n)} chips in plaque ${nl(P)}`, noEq: true, visual: box(`<b>${nl(n)}</b> chips in een plaque van <b>${nl(P)}</b>`),
      steps: [{ kind: "num", name: "chipwaarde", label: "Welke chipwaarde?", unit: "euro", a: v }], answerText: nl(v) });
  }
  if (kind === "sit1") {
    // De gast vraagt k waardechips van 100. Vertaal naar stuks, tel met stacks door, de rest los.
    const v = pick([2.5, 5, 10, 20]), per = 100 / v, k = ri(1, 6), wst = k * per, kleur = ri(21, 99), T = wst + kleur;
    const dt = doortellen(wst, T), stacks = dt.steps.length;
    const hint = `1 chip van 100 = ${per} stuks. ${k} × ${per} = ${wst} stuks.${stacks ? ` Tel met stacks door: ${dt.steps.join("-")}.` : ""} De overige ${dt.rest} stuks: ${dt.how}.`;
    return Q("combi", `${T} à ${nl(v)}, ${k} van 100`, T, hint, {
      t: `${T} stukken à ${nl(v)}, gast vraagt ${k} van 100`, noEq: true,
      visual: box(`Te betalen <b>${T}</b> stukken à ${nl(v)}.<br>De gast vraagt <b>${k} van 100</b>.`),
      steps: [
        { kind: "num", name: "stuks in waardechips", label: `Hoeveel stukken zijn ${k} van 100?`, unit: "stukken", a: wst },
        { kind: "num", name: "stacks", label: "Hoeveel hele stacks tel je door?", unit: "stacks", a: stacks },
        { kind: "num", name: "losse chips", label: "Hoeveel losse chips blijven over?", unit: "chips", a: dt.rest }
      ],
      answerText: `${wst} stuks in waardechips, ${stacks} ${stacks === 1 ? "stack" : "stacks"} en ${dt.rest} losse chips` });
  }
  // sit2: de CR bepaalt zelf. s stacks kleur plus losse chips tot een veelvoud van 20, rest in plaques van 1.000 en waardechips van 100.
  let v, s, L, p, h, R;
  for (;;) {
    v = pick([5, 10, 20]); s = ri(2, 6); L = ri(1, 19); p = ri(0, 2); h = ri(1, 9);
    const value = p * 1000 + h * 100;
    if (value % v) continue;
    R = value / v;
    if (R % 20 === 0) break;
  }
  const kleur = s * 20 + L, T = kleur + R, perP = 1000 / v, per100 = 100 / v;
  const hint = `Pak ${s} stacks = ${s * 20} stukken. Leg ${L} stuks op: samen ${kleur} stukken. Blijft te betalen ${R} stuks. In 1 plaque zitten ${perP} stuks, in 1 waardechip van 100 zitten ${per100} stuks.` +
    ` Betaling: ${p ? `${p} ${p === 1 ? "plaque" : "plaques"} plus ` : ""}${R - p * perP} : ${per100} = ${h} van 100.`;
  return Q("combi", `${T} à ${v}, ${s} stacks`, T, hint, {
    t: `${T} stukken à ${v}, gast wil ${s} stacks`, noEq: true,
    visual: box(`<b>${T}</b> stukken à ${v} te betalen.<br>De gast wil ongeveer <b>${s} stacks</b> kleur.`),
    steps: [
      { kind: "num", name: "stukken kleur", label: "Hoeveel stukken kleur leg je neer?", unit: "stukken", a: kleur },
      { kind: "num", name: "plaques", label: "Hoeveel plaques van 1.000?", unit: "plaques", a: p },
      { kind: "num", name: "waardechips", label: "Hoeveel waardechips van 100?", unit: "chips", a: h }
    ],
    answerText: `${p ? `${p} ${p === 1 ? "plaque" : "plaques"}, ` : "geen plaque, "}${h} van 100 en ${kleur} stukken` });
}

/* ---------- burenprint (roulette met 00) ---------- */
const SERIES = [
  { name: "Kleine serie", nums: ["00", 5, 8, 10, 11, 13, 16, 23, 24, 27, 30, 33, 36], kansen: ["00", "5–8", "10–11", "13–16", "23–24", "27–30", "33–36"] },
  { name: "Grote serie", nums: [0, 2, 3, 4, 7, 12, 15, 18, 19, 21, 22, 25, 26, 28, 29, 32, 35], kansen: ["0–2–3", "4–7", "12–15", "18–21", "19–22", "25–29", "32–35"] },
  { name: "Orphelins", nums: [1, 6, 9, 14, 17, 20, 31, 34], kansen: ["1", "6–9", "14–17", "17–20", "31–34"] }
];
const SERIE_NAMES = SERIES.map(x => x.name);
const serieHint = i => `${SERIES[i].name}: ${SERIES[i].kansen.map(k => `<span style="white-space:nowrap">${k}</span>`).join(", ")}.`;
function serieItem(label, i, kind) {
  return Q("buren", String(label), SERIE_NAMES[i], serieHint(i), {
    t: `${kind === "kans" ? "Kans" : "Getal"} ${label}`, fk: "bp:" + kind + ":" + label, noEq: true,
    choices: SERIE_NAMES, ai: i, answerText: SERIE_NAMES[i], choiceStyle: "duo"
  });
}
// Niveau 0: losse getallen, 1: kansen, 2: alles. Een getal dat ook een kans is (00, 1) komt bij Alles maar één keer.
function serieItems(d) {
  const out = [];
  SERIES.forEach((x, i) => {
    if (d !== 1) x.nums.forEach(n => { if (!(d === 2 && x.kansen.includes(String(n)))) out.push(serieItem(n, i, "getal")); });
    if (d !== 0) x.kansen.forEach(k => out.push(serieItem(k, i, "kans")));
  });
  return out;
}

/* ---------- picture bets ---------- */
function pictureItem(d) {
  const pic = makePicture(d);
  return Q("pictures", "", pic.v, breakdown(pic), {
    t: `Picture: ${breakdown(pic)}`, visual: pictureSVG(pic), noEq: true,
    steps: [{ kind: "num", name: "uitbetaling", label: "Wat is de uitbetaling?", unit: "stukken", a: pic.v }],
    answerText: String(pic.v)
  });
}

/* ---------- grote uitbetaling ---------- */
// Eén speler met chips op alle inzetten rond het winnende nummer, overal een ander aantal.
const GROOT_MAX = [3, 5, 10];
function grootItem(d) {
  const n = ri(4, 36), max = GROOT_MAX[d] ?? 5;
  const bets = betsAround(n).map(b => ({ ...b, count: ri(1, max), player: 0 }));
  const players = [{ name: "Speler", color: "#f4c84a", ink: "#2b2100" }];
  let total = 0;
  const lines = ["straight", "split", "corner", "street", "six"].map(t => {
    const cs = bets.filter(b => b.type === t).map(b => b.count);
    if (!cs.length) return "";
    const sum = cs.reduce((a, b) => a + b, 0), v = sum * PAYS[t];
    total += v;
    return `${TYPE_NL[t]}: ${cs.join(" + ")}${cs.length > 1 ? ` = ${sum}` : ""} × ${PAYS[t]} = ${v}`;
  }).filter(Boolean);
  return Q("groot", `Nummer ${n} valt`, total, lines.join("<br>") + `<br>Totaal: ${total}`, {
    t: `Nummer ${n}: grote uitbetaling`, visual: payoutSVG({ n, bets, players }), noEq: true,
    steps: [{ kind: "num", name: "uitbetaling", label: `Nummer ${n} valt. Hoeveel stukken?`, unit: "stukken", a: total }],
    answerText: String(total)
  });
}

// Nieuwe onderwerpen komen in deze lijst, vóór "Alles door elkaar".
export const CATS = [
  {
    id: "tafels", name: "Uitbetalingstafels", sym: "×", color: "#1b7a4b", tables: true, defD: 1,
    desc: "De tafels van 5, 8, 11, 17 en 35. Zet hieronder de tafels aan die je wilt oefenen.",
    dnames: ["×10", "×20"],
    levels: ["Tot en met ×10", "Tot en met ×20"],
    items: tableItems(tafelItem), gen: tableGen(tafelItem)
  },
  {
    id: "kleuren", name: "Kleuren", sym: "●", color: "#c62828", defD: 2,
    desc: "Welke kleur hoort bij welk nummer? Tik op rood, zwart of groen.",
    dnames: ["1–12", "1–24", "Alles"],
    levels: ["Nummers 1 t/m 12", "Nummers 1 t/m 24", "Alle nummers, ook 0 en 00"],
    items: d => KLEUR_SETS[d].map(kleurItem), gen: d => kleurItem(pick(KLEUR_SETS[d]))
  },
  {
    id: "inzetten", name: "Inzetten en uitbetalingen", sym: "◎", color: "#b7791f", defD: 2,
    desc: "Je ziet een chip op de Amerikaanse tafel. Kies welke inzet het is en vul de uitbetaling in.",
    dnames: ["Binnen", "Buiten", "Alles"],
    levels: ["Inside bets: straight up t/m six line", "Outside bets: column, dozen en de kansen", "Alle inzetten door elkaar"],
    gen: d => betItem(d)
  },
  {
    id: "plaatsen", name: "Waar ligt het?", sym: "⌖", color: "#2f6fb0", defD: 2,
    desc: "Een lege tafel zonder nummers. Tik op de plek waar je de chip legt, bijvoorbeeld 17–20 of 1–3.",
    dnames: ["Nummers", "Combinaties", "Alles"],
    levels: ["Losse nummers, ook 0 en 00", "Split, street, corner, six line en top line", "Nummers en combinaties door elkaar"],
    gen: d => plekItem(d)
  },
  {
    id: "volgorde", name: "Uitbetalingsvolgorde", sym: "123", color: "#7048e8", defD: 1,
    desc: "Gekleurde chips rond het winnende nummer, met de cilinder boven en de dealer links. Vul per kleur in als hoeveelste hij wordt uitbetaald en hoeveel stukken hij krijgt.",
    dnames: ["2 kleuren", "3 kleuren", "3–5 kleuren"],
    levels: ["2 kleuren, 3 chips van 1 stuk", "3 kleuren, 4–5 chips tot 2 stukken", "3–5 kleuren, 5–8 chips tot 3 stukken"],
    gen: d => volgordeItem(d)
  },
  {
    id: "pictures", name: "Picture bets", sym: "◉", color: "#c2255c", defD: 3,
    desc: "De picture bets uit bijlage 5, 6 en 7. Herken het patroon van chips (1 stuk per chip) en vul de uitbetaling in.",
    dnames: ["Bijlage 5", "Bijlage 6", "Bijlage 7", "Alles"],
    levels: ["De 14 pictures uit bijlage 5", "De 15 pictures uit bijlage 6", "De 19 pictures uit bijlage 7, veel met de 0", "Alle 48 pictures door elkaar"],
    gen: d => pictureItem(d)
  },
  {
    id: "groot", name: "Grote uitbetaling", sym: "Σ", color: "#e8590c", defD: 1,
    desc: "Eén speler heeft chips op alle inzetten rond het winnende nummer, overal een ander aantal. Reken uit hoeveel stukken hij krijgt.",
    dnames: ["1–3 chips", "1–5 chips", "1–10 chips"],
    levels: ["Op elke inzet 1 tot 3 chips", "Op elke inzet 1 tot 5 chips", "Op elke inzet 1 tot 10 chips"],
    gen: d => grootItem(d)
  },
  {
    id: "buren", name: "Burenprint", sym: "◐", color: "#0b7285", defD: 2,
    desc: "Roulette met 00. Je ziet een getal of kans en tikt aan of die bij de kleine serie, de grote serie of de orphelins hoort.",
    dnames: ["Getallen", "Kansen", "Alles"],
    levels: ["Losse getallen, zoals 8 of 25", "Kansen, zoals 5–8 of 25–29", "Getallen en kansen door elkaar"],
    items: d => serieItems(d), gen: d => { const it = serieItems(d); return it[Math.floor(Math.random() * it.length)]; }
  },
  {
    id: "wissels", name: "Wissels", sym: "€", color: "#2b8a3e", defD: 2, keys: [","],
    desc: "Geld wisselen in kleurenchips: stackwaardes, stacks en losse chips, annonceren, cutting of sliding off en controle op aantal.",
    dnames: ["Stackwaardes", "Wissels", "Alles"],
    levels: ["Wat is een stack waard, en omgekeerd", "Stacks tellen, annonceren, cutting of sliding off, controle", "Alles door elkaar"],
    gen: d => wisselItem(d)
  },
  {
    id: "combi", name: "Combinatiebetalingen", sym: "▣", color: "#5f3dc4", defD: 2, keys: [","],
    desc: "Betalen met kleurenchips en waardechips (cursusblok 11) en het aantal chips in een plaque (bijlage 11).",
    dnames: ["Plaques", "Betalingen", "Alles"],
    levels: ["Plaquewaarde en chipwaarde: hoeveel chips", "Situatie 1 en 2: de betaling samenstellen", "Alles door elkaar"],
    gen: d => combiItem(d)
  },
  {
    id: "mix", name: "Alles door elkaar", sym: "?", color: "#c9a227", wide: true,
    desc: "Vragen uit de onderwerpen die jij kiest, door elkaar. Nieuwe onderwerpen komen er vanzelf bij.",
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
  { name: "Alle tafels t/m ×10", parts: [{ cat: "tafels", d: 0, tables: TABLES.slice() }], count: 25, limit: 0 },
  { name: "Alle kleuren", parts: [{ cat: "kleuren", d: 2 }], count: 38, limit: 0 },
  { name: "Alle inzetten en uitbetalingen", parts: [{ cat: "inzetten", d: 2 }], count: 25, limit: 0 }
];
