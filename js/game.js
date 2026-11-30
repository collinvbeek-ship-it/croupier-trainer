// Regels: weging van vragen, sterren per tafel en het verwerken van antwoorden.
import { D, save, dayKey } from "./store.js";
import { TBL } from "./content.js";

export const catDiff = id => D.catDiff[id] ?? D.diff;

/* ---------- weging per vraag ---------- */
export function factWeight(fk) { const f = D.facts[fk]; return f ? f.w : 1.5; }
function updateFact(fk, ok, secs) {
  const f = D.facts[fk] || (D.facts[fk] = { w: 1, n: 0, ok: 0, t: 0 });
  f.n++; if (ok) f.ok++;
  f.last = ok;
  f.t = f.n === 1 ? secs : f.t * 0.7 + secs * 0.3;
  if (!ok) f.w = Math.min(12, f.w + 3);
  else {
    f.w = Math.max(1, f.w * (secs > 6 ? 1 : secs > 3.5 ? 0.85 : 0.65));
    if (secs > 8) f.w = Math.min(12, f.w + 0.5);
  }
}

/* ---------- sterren (beheersing) ---------- */
// Een som telt als "goed" als je laatste antwoord erop goed was.
const isGood = f => f && f.n >= 1 && f.last;
// 1 ster: helft goed. 2 sterren: alles goed. 3 sterren: alles goed en gemiddeld binnen 5 seconden.
export function tableStars(cat, t, d) {
  const mult = TBL[d].mult;
  let good = 0, time = 0;
  for (let m = 1; m <= mult; m++) {
    const f = D.facts[`${t}x${m}`];
    if (isGood(f)) { good++; time += f.t; }
  }
  if (good === mult) return time / good <= 5 ? 3 : 2;
  return good >= mult / 2 ? 1 : 0;
}
export function tableDiff(cat, t, d) {
  let sum = 0, seen = 0;
  for (let m = 1; m <= TBL[d].mult; m++) { const f = D.facts[`${t}x${m}`]; if (f && f.n) { seen++; sum += f.w; } }
  return seen ? sum / seen : null;
}
export const catStars = (cat, d) => (D.best[`${cat}|${d}`] || {}).stars || 0;
export function totalStars() {
  let s = 0;
  const d = catDiff("tafels");
  TBL[d].list.forEach(t => { s += tableStars("tafels", t, d); });
  Object.values(D.best).forEach(b => { s += b.stars || 0; });
  return s;
}

/* ---------- antwoord verwerken ---------- */
export function recordAnswer(q, ok, secs) {
  const ev = [];
  if (q.fk) updateFact(q.fk, ok, secs);

  const k = dayKey();
  const day = D.days[k] || (D.days[k] = { n: 0, ok: 0, met: false });
  day.n++; if (ok) day.ok++;
  D.stats.total++; if (ok) D.stats.correct++;
  const cs = D.stats.cats[q.cat] || (D.stats.cats[q.cat] = { n: 0, ok: 0 });
  cs.n++; if (ok) cs.ok++;

  // Foutenbak: fout erin, twee keer goed eruit.
  if (!ok) {
    delete D.mistakes[q.key];
    D.mistakes[q.key] = { q: q.q, t: q.t, a: q.a, cat: q.cat, hint: q.hint, fk: q.fk, key: q.key, n: 0 };
    const keys = Object.keys(D.mistakes);
    if (keys.length > 60) delete D.mistakes[keys[0]];
  } else if (D.mistakes[q.key] && ++D.mistakes[q.key].n >= 2) delete D.mistakes[q.key];

  if (!day.met && day.n >= D.settings.goal) { day.met = true; ev.push({ type: "goal" }); }
  save();
  return ev;
}
