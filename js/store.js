// Opslag per profiel. Alles blijft lokaal op het apparaat (localStorage).
const META = "croupier_meta", PFX = "croupier_p_";
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const newId = () => "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function defaults() {
  return {
    name: "", onboarded: false,
    diff: 1, catDiff: {}, sel: { tafels: [5, 8, 11, 17, 35] }, mode: "oefen", count: 25,
    facts: {}, days: {}, records: {}, best: {}, bestCombo: 0,
    stats: { correct: 0, total: 0, cats: {} },
    tests: [], mistakes: {},
    settings: { sound: true, vibrate: true, dark: "auto", goal: 50, keypad: "phone" }
  };
}
const NESTED = ["sel", "stats", "settings", "catDiff"];
function hydrate(d) {
  const def = defaults();
  if (!d || typeof d !== "object") return def;
  for (const k in def) {
    if (d[k] === undefined || d[k] === null) d[k] = def[k];
    else if (NESTED.includes(k)) for (const kk in def[k]) if (d[k][kk] === undefined) d[k][kk] = def[k][kk];
  }
  return d;
}

export const meta = read(META) || { profiles: [], active: null };
if (!meta.profiles.length) {
  const id = newId();
  write(PFX + id, defaults());
  meta.profiles.push({ id, name: "" });
  meta.active = id;
  write(META, meta);
}
if (!meta.profiles.find(p => p.id === meta.active)) meta.active = meta.profiles[0].id;

export const D = hydrate(read(PFX + meta.active));

export function save() {
  write(PFX + meta.active, D);
  const p = meta.profiles.find(p => p.id === meta.active);
  if (p) p.name = D.name;
  write(META, meta);
}
export function switchProfile(id) { save(); meta.active = id; write(META, meta); location.reload(); }
export function createProfile() {
  save();
  const id = newId();
  write(PFX + id, defaults());
  meta.profiles.push({ id, name: "" });
  meta.active = id; write(META, meta); location.reload();
}
export function deleteProfile(id) {
  meta.profiles = meta.profiles.filter(p => p.id !== id);
  try { localStorage.removeItem(PFX + id); } catch (e) {}
  if (!meta.profiles.length) {
    const nid = newId(); write(PFX + nid, defaults());
    meta.profiles.push({ id: nid, name: "" });
  }
  meta.active = meta.profiles[0].id; write(META, meta); location.reload();
}
export function resetProfile() {
  const fresh = defaults();
  Object.assign(fresh, { name: D.name, onboarded: true, diff: D.diff, settings: D.settings });
  write(PFX + meta.active, fresh); location.reload();
}
export function exportData() { save(); return JSON.stringify({ app: "croupier-trainer", v: 1, data: D }); }
export function importData(obj) {
  if (!obj || obj.app !== "croupier-trainer" || !obj.data) return false;
  const d = hydrate(obj.data); d.onboarded = true;
  write(PFX + meta.active, d); location.reload(); return true;
}

/* ---------- datums en reeksen ---------- */
export function dayKey(d = new Date()) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
const parseKey = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
export function today() { return D.days[dayKey()] || { n: 0, ok: 0, met: false }; }

export function streaks() {
  const met = k => D.days[k] && D.days[k].met;
  let current = 0;
  const d = new Date();
  if (!met(dayKey(d))) d.setDate(d.getDate() - 1);
  while (met(dayKey(d))) { current++; d.setDate(d.getDate() - 1); }
  let longest = 0, run = 0, prev = null;
  Object.keys(D.days).filter(met).sort().forEach(k => {
    const dt = parseKey(k);
    run = prev && Math.round((dt - prev) / 864e5) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run); prev = dt;
  });
  return { current, longest: Math.max(longest, current), todayMet: !!met(dayKey()) };
}
