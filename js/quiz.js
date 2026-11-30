// De oefen-engine: vragen kiezen, antwoorden nakijken, timers en het resultaat.
import { D, save, dayKey, streaks, levelInfo } from "./store.js";
import { CAT, fmt } from "./content.js";
import { recordAnswer, addCoins, checkBadges, tableStars, factWeight, setCoinMult } from "./game.js";
import { sfx, confetti, toast } from "./fx.js";
import { $, ICON } from "./ui.js";

const PRAISE = ["Goed!", "Top!", "Prima!", "Knap!", "Lekker bezig!", "Super!", "Yes!", "Netjes!"];
const rnd = a => a[Math.floor(Math.random() * a.length)];
const fmtClock = s => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
const RACE_MS = 60000;

let S = null, onDone = () => {};

export const _cur = () => S && S.cur;

export function initQuiz(cb) {
  onDone = cb;
  $("qStop").innerHTML = ICON.close;
  $("pad").addEventListener("pointerdown", e => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    e.preventDefault(); press(b.dataset.k);
  });
  $("fb").addEventListener("pointerdown", () => { if (S && S.locked && !S.lastOk) press("ok"); });
  document.addEventListener("keydown", e => {
    if (!S || S.done || $("quiz").classList.contains("hidden")) return;
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === "Backspace") press("del");
    else if (e.key === "Enter") press("ok");
    else if (e.key === "," || e.key === ".") press(",");
    else if (e.key === "-") press("−");
  });
  $("qStop").onclick = stop;
  $("jokerBtn").onclick = useJoker;
  $("timeBtn").onclick = useTime;
}

function buildPad(special) {
  const digits = D.settings.keypad === "calc" ? ["7", "8", "9", "4", "5", "6", "1", "2", "3"] : ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
  const s1 = special.includes("−") ? "−" : "", s2 = special.includes(",") ? "," : "";
  $("pad").innerHTML = [...digits, s1, "0", s2].map(k =>
    k ? `<button data-k="${k}" class="${k === "−" || k === "," ? "sp" : ""}">${k}</button>` : '<button class="blank" disabled aria-hidden="true"></button>'
  ).join("") + '<button data-k="del" class="del" aria-label="Wissen">⌫</button><button data-k="ok" class="ok wide">OK</button>';
}

export function startQuiz(cfg) {
  if (S) { clearInterval(S.timer); clearTimeout(S.pending); }
  const parts = (cfg.parts || []).map(p => {
    if (p.items) return { items: p.items };
    const C = CAT[p.cat];
    return C.items ? { items: C.items(p.d, p.tables) } : { gen: () => C.gen(p.d, p.tables) };
  });
  const cats = new Set();
  (cfg.parts || []).forEach(p => { if (p.cat) cats.add(p.cat); (p.items || []).forEach(q => cats.add(q.cat)); });
  (cfg.fixed || []).forEach(q => cats.add(q.cat));
  const special = new Set();
  cats.forEach(c => (CAT[c].keys || []).forEach(k => special.add(k)));

  const mode = cfg.fixed ? "toets" : cfg.mode;
  const total = cfg.fixed ? cfg.fixed.length : mode === "toets" ? cfg.count : Infinity;
  const poolSize = parts.some(p => p.gen) ? Infinity : parts.reduce((a, p) => a + p.items.length, 0);
  const starTables = [];
  (cfg.parts || []).forEach(p => { if (p.cat && CAT[p.cat].tables && p.tables) p.tables.forEach(t => starTables.push({ cat: p.cat, t, d: p.d })); });

  S = {
    cfg, mode, total, parts, fixed: cfg.fixed || null, allowRepeat: poolSize < total,
    recent: [], asked: new Set(), results: [], retry: [],
    cur: null, input: "", locked: false, lastOk: true, lockedAt: 0, pending: null, t0: 0,
    combo: 0, maxCombo: 0, events: [], coins0: D.stats.coinsEarned || 0, xp0: D.xp,
    timer: null, endAt: 0, qLimit: cfg.qLimit || 0, qEnd: 0, lastSec: null, done: false,
    starTables, starsBefore: starTables.map(s => tableStars(s.cat, s.t, s.d))
  };

  // Muntenbooster: gaat vanzelf bij een toets, race of uitdaging.
  setCoinMult(1);
  S.boost = false;
  if ((mode === "toets" || mode === "race") && D.inv.boost > 0) { D.inv.boost--; save(); S.boost = true; setCoinMult(2); }
  $("boostPill").classList.toggle("hidden", !S.boost);
  buildPad([...special]);
  $("qtop").classList.toggle("race", mode === "race");
  $("qtop").classList.remove("urgent");
  $("barWrap").classList.toggle("hidden", mode === "oefen");
  $("qtWrap").classList.toggle("hidden", !S.qLimit);
  $("combo").innerHTML = "";
  $("view").classList.add("hidden");
  $("tabbar").classList.add("hidden");
  document.body.classList.remove("has-tabs");
  $("quiz").classList.remove("hidden");
  window.scrollTo(0, 0);
  if (mode === "race") S.endAt = performance.now() + RACE_MS;
  S.timer = setInterval(tick, 100);
  next();
}

function tick() {
  if (!S || S.done) return;
  const now = performance.now();
  if (S.mode === "race") {
    const left = Math.max(0, S.endAt - now), sec = Math.ceil(left / 1000);
    $("qcount").textContent = fmtClock(sec);
    $("bar").style.width = Math.min(100, (left / RACE_MS) * 100) + "%";
    $("qtop").classList.toggle("urgent", sec <= 10);
    if (sec <= 5 && sec > 0 && sec !== S.lastSec) sfx.tick();
    S.lastSec = sec;
    if (left <= 0) { sfx.end(); finish(false); return; }
  }
  if (S.qLimit && !S.locked) {
    const l = Math.max(0, S.qEnd - now);
    $("qtBar").style.width = (l / (S.qLimit * 1000)) * 100 + "%";
    $("qtWrap").classList.toggle("low", l < 3000);
    if (l <= 0) submit(true);
  }
}

function weightedPick(items) {
  const avoid = Math.min(S.recent.length, Math.max(0, items.length - 1), 8);
  const blocked = new Set(S.recent.slice(S.recent.length - avoid));
  let cand = items.filter(q => !blocked.has(q.key) && (S.mode !== "toets" || !S.asked.has(q.key)));
  if (!cand.length) cand = items.filter(q => !blocked.has(q.key));
  if (!cand.length) cand = items;
  const ws = cand.map(q => (q.fk ? factWeight(q.fk) : 1.5));
  let r = Math.random() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < cand.length; i++) { r -= ws[i]; if (r <= 0) return cand[i]; }
  return cand[cand.length - 1];
}

function nextQuestion() {
  if (S.fixed) return S.fixed[S.results.length];
  if (S.retry.length && S.retry[0].due <= S.results.length) return S.retry.shift().q;
  const part = S.parts[Math.floor(Math.random() * S.parts.length)];
  if (part.items) return weightedPick(part.items);
  const recent = new Set(S.recent.slice(-10));
  let q;
  for (let i = 0; i < 10; i++) { q = part.gen(); if (!recent.has(q.key)) break; }
  return q;
}

const sizeFor = t => { const n = t.length + 2; return n <= 9 ? "52px" : n <= 13 ? "42px" : n <= 17 ? "34px" : "28px"; };

function next() {
  if (!S || S.done) return;
  clearTimeout(S.pending); S.pending = null;
  if (S.results.length >= S.total) { finish(false); return; }
  const q = nextQuestion();
  S.cur = q; S.input = ""; S.locked = false;
  S.recent.push(q.key); if (S.recent.length > 30) S.recent.shift();
  S.asked.add(q.key);
  const qt = $("qtext");
  qt.innerHTML = q.q + " =";
  qt.style.fontSize = sizeFor(q.t);
  $("qcat").textContent = CAT[q.cat].name;
  $("ans").textContent = "";
  $("fb").className = "fb"; $("fb").innerHTML = "";
  updateTop(); updateTools();
  S.t0 = performance.now();
  if (S.qLimit) { S.qEnd = S.t0 + S.qLimit * 1000; $("qtBar").style.width = "100%"; $("qtWrap").classList.remove("low"); }
}

function updateTop() {
  const done = S.results.length, good = S.results.filter(r => r.ok).length;
  if (S.mode === "toets") {
    $("qcount").textContent = `${Math.min(done + 1, S.total)} / ${S.total}`;
    $("bar").style.width = (done / S.total) * 100 + "%";
  } else if (S.mode === "oefen") {
    $("qcount").textContent = `${good} goed · ${done} gedaan`;
  }
  $("qcoins").innerHTML = ICON.coin + "+" + ((D.stats.coinsEarned || 0) - S.coins0);
}

function updateTools() {
  const j = $("jokerBtn"), t = $("timeBtn");
  j.classList.toggle("hidden", !(D.inv.joker > 0 && !S.fixed));
  j.innerHTML = ICON.wand + "Joker " + D.inv.joker;
  j.disabled = S.locked;
  t.classList.toggle("hidden", !(S.mode === "race" && D.inv.time > 0));
  t.innerHTML = ICON.clock + "+15s " + D.inv.time;
}

function showCombo() {
  const el = $("combo");
  el.innerHTML = S.combo >= 3 ? `<span class="${S.combo % 5 === 0 ? "pop" : ""}">${ICON.flame}${S.combo} op rij</span>` : "";
}

function handleEvents(ev) {
  ev.forEach(e => {
    S.events.push(e);
    if (e.type === "goal") { toast(`Dagdoel gehaald! +${e.coins} munten`, "good"); confetti(); sfx.win(); }
    else if (e.type === "level") { toast(`Level ${e.L}! +${e.coins} munten`, "level"); confetti(); sfx.win(); }
    else if (e.type === "badge") { toast(`${e.b.ic} Badge: ${e.b.name} +${e.coins}`, "badge"); sfx.win(); }
  });
}

function press(k) {
  if (!S || S.done) return;
  if (S.locked) {
    if (!S.pending) return;
    if (!S.lastOk) { if (performance.now() - S.lockedAt > 500) next(); return; }
    next();
    if (k === "ok" || k === "del") return;
  }
  if (k === "ok") return submit(false);
  if (k === "del") S.input = S.input.slice(0, -1);
  else if (k === "−") S.input = S.input.startsWith("−") ? S.input.slice(1) : "−" + S.input;
  else if (k === ",") { if (!S.input.includes(",")) S.input = (S.input === "" || S.input === "−" ? S.input + "0" : S.input) + ","; }
  else if (S.input.replace(/[−,]/g, "").length < 7) S.input += k;
  $("ans").textContent = S.input;
}

function submit(timedOut) {
  if (!S || S.locked || S.done) return;
  let val = null;
  if (!timedOut) {
    const s = S.input.replace("−", "-").replace(",", ".");
    if (!/\d/.test(s)) return;
    val = parseFloat(s);
  }
  S.locked = true; S.lockedAt = performance.now();
  const q = S.cur, ok = val !== null && Math.abs(val - q.a) < 1e-6;
  const secs = Math.min(60, (performance.now() - S.t0) / 1000);

  if (ok) {
    S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
    if (S.combo > D.bestCombo) D.bestCombo = S.combo;
    if (S.combo % 5 === 0) S.comboCoins = addCoins(1);
  } else S.combo = 0;

  const ev = recordAnswer(q, ok, secs);
  S.results.push({ q, given: timedOut ? null : S.input, ok, secs });
  S.lastOk = ok;

  const fb = $("fb");
  if (ok) {
    fb.className = "fb good";
    fb.textContent = S.combo >= 5 && S.combo % 5 === 0 ? `${S.combo} op rij! +${S.comboCoins} ${S.comboCoins === 1 ? "munt" : "munten"}` : rnd(PRAISE);
    if (S.combo % 5 === 0) sfx.combo(); else sfx.good();
  } else {
    fb.className = "fb bad";
    fb.innerHTML = `${timedOut ? "Tijd is op!" : "Bijna!"} Het is ${fmt(q.a)}${q.hint ? `<small>${q.hint}</small>` : ""}<small class="tap">Tik om verder te gaan</small>`;
    sfx.bad();
    if (S.mode === "oefen") S.retry.push({ q, due: S.results.length + 3 });
  }
  showCombo(); handleEvents(ev); updateTop(); updateTools();
  const delay = ok ? (S.mode === "race" ? 250 : 600) : (S.mode === "race" ? 1200 : 3200);
  S.pending = setTimeout(next, delay);
}

function useJoker() {
  if (!S || S.locked || S.done || S.fixed || D.inv.joker < 1) return;
  D.inv.joker--; save();
  S.locked = true; S.lockedAt = performance.now(); S.lastOk = true;
  $("fb").className = "fb info";
  $("fb").textContent = `Joker! Het antwoord was ${fmt(S.cur.a)}`;
  sfx.coin(); updateTools();
  S.pending = setTimeout(next, 1400);
}
function useTime() {
  if (!S || S.done || S.mode !== "race" || D.inv.time < 1) return;
  D.inv.time--; save();
  S.endAt += 15000;
  toast("+15 seconden", "good"); sfx.coin(); updateTools();
}

function stop() {
  if (!S || S.done) return;
  const n = S.results.length;
  if (S.mode === "toets" && n < S.total) {
    const msg = S.cfg.kind === "daily" ? "Stoppen? Dan krijg je geen beloning voor de uitdaging." : "Toets stoppen? Je ziet dan het resultaat tot nu toe.";
    if (!confirm(msg)) return;
    return finish(true);
  }
  if (S.mode === "race") { if (!confirm("Race stoppen? Dit telt niet als record.")) return; return finish(true); }
  finish(false);
}

function finish(aborted) {
  if (!S || S.done) return;
  S.done = true;
  clearInterval(S.timer); clearTimeout(S.pending);
  const cfg = S.cfg, r = S.results, n = r.length, good = r.filter(x => x.ok).length;
  const avg = n ? r.reduce((s, x) => s + x.secs, 0) / n : 0;
  const pct = n ? Math.round((good / n) * 100) : 0;
  const complete = !aborted && n >= S.total;
  const hl = [];
  let party = false;

  // Race-record
  if (S.mode === "race" && !aborted && cfg.recordKey) {
    const prev = D.records[cfg.recordKey];
    if (good > 0 && (!prev || good > prev.n)) {
      D.records[cfg.recordKey] = { n: good, d: dayKey(), label: cfg.recordLabel };
      const c = prev ? addCoins(10) : 0;
      if (prev) party = true;
      hl.push({ cls: "gold", icon: ICON.trophy, text: prev ? `Nieuw record! Vorige was ${prev.n}. +${c} munten` : "Eerste record neergezet!" });
    } else if (prev) hl.push({ cls: "", icon: ICON.trophy, text: `Record: ${prev.n}. Nog ${prev.n - good + 1} voor een nieuw record.` });
  }

  // Nieuwe sterren voor tafels
  S.starTables.forEach((s, i) => {
    const before = S.starsBefore[i], after = tableStars(s.cat, s.t, s.d);
    if (after > before) {
      const c = addCoins(5 * (after - before)); party = true;
      hl.push({ cls: "gold", text: `${CAT[s.cat].name}: tafel van ${s.t}. +${c} munten`, stars: after });
    }
  });

  // Sterren voor andere onderdelen (toets van 10+ vragen)
  if (S.mode === "toets" && complete && cfg.bestKey && n >= 10) {
    const st = pct === 100 ? 3 : pct >= 85 ? 2 : pct >= 60 ? 1 : 0;
    const prev = D.best[cfg.bestKey] || { pct: 0, stars: 0 };
    if (st > prev.stars) {
      const c = addCoins(5 * (st - prev.stars)); party = true;
      hl.push({ cls: "gold", text: `${cfg.title}: nieuwe ${st === 1 ? "ster" : "sterren"}! +${c} munten`, stars: st });
    }
    D.best[cfg.bestKey] = { pct: Math.max(prev.pct, pct), stars: Math.max(prev.stars, st) };
  }

  // Eigen toets
  if (cfg.testId && complete) {
    const t = D.tests.find(x => x.id === cfg.testId);
    if (t && (!t.best || pct > t.best.pct)) {
      if (t.best) hl.push({ cls: "gold", icon: ICON.trophy, text: `Persoonlijk record voor deze toets! Vorige keer ${t.best.pct}%.` });
      t.best = { pct, d: dayKey() };
    }
  }

  // Dagelijkse uitdaging
  if (cfg.kind === "daily" && complete && !D.daily[dayKey()]) {
    D.daily[dayKey()] = { pct }; D.stats.daily++; party = true;
    const c = addCoins(20 + (pct === 100 ? 10 : 0));
    hl.push({ cls: "green", icon: ICON.bolt, text: `Dagelijkse uitdaging voltooid! +${c} munten` });
  }

  // Bonus voor een volledige toets
  if (S.mode === "toets" && complete && n >= 10) {
    const c = addCoins(5);
    hl.push({ cls: "", icon: ICON.check, text: `Toets afgemaakt: +${c} munten` });
    if (pct === 100) { const b = addCoins(10); D.stats.perfect++; party = true; hl.push({ cls: "gold", text: `Foutloos! +${b} bonusmunten` }); }
  }

  handleEvents(checkBadges({ fin: !aborted, mode: S.mode, n, good, avg }));
  S.events.forEach(e => {
    if (e.type === "goal") { const st = streaks(); hl.push({ cls: "green", icon: ICON.check, text: `Dagdoel gehaald. Reeks: ${st.current} ${st.current === 1 ? "dag" : "dagen"}.` }); }
    if (e.type === "level") { party = true; hl.push({ cls: "gold", text: `Level ${e.L} bereikt: ${levelInfo(D.xp).title}!` }); }
    if (e.type === "badge") { party = true; hl.push({ cls: "purple", emoji: e.b.ic, text: `Nieuwe badge: ${e.b.name} (+${e.coins})` }); }
  });
  if (S.boost) hl.push({ cls: "purple", icon: ICON.bolt, text: "Muntenbooster gebruikt: alle munten telden dubbel." });
  setCoinMult(1);
  if (S.maxCombo >= 5) hl.push({ cls: "", icon: ICON.flame, text: `${S.maxCombo} op rij goed${S.maxCombo >= D.bestCombo ? ", je beste ooit" : ""}.` });
  save();

  // Lastigste sommen uit deze sessie
  const weakMap = new Map();
  S.parts.forEach(p => (p.items || []).forEach(q => { if (q.fk && D.facts[q.fk] && D.facts[q.fk].n && factWeight(q.fk) >= 3) weakMap.set(q.key, q); }));
  const weak = [...weakMap.values()].sort((a, b) => factWeight(b.fk) - factWeight(a.fk)).slice(0, 12);
  const wrong = r.filter(x => !x.ok);
  const retryMap = new Map();
  wrong.forEach(x => retryMap.set(x.q.key, x.q));
  weak.forEach(q => retryMap.set(q.key, q));

  const title = cfg.kind === "daily" ? "Uitdaging klaar" : { toets: "Toets klaar", oefen: "Goed geoefend", race: "Tijd is om!" }[S.mode];
  const res = {
    cfg, title, mode: S.mode, n, good, pct, avg, aborted,
    earned: (D.stats.coinsEarned || 0) - S.coins0, xp: D.xp - S.xp0, hl, party,
    wrong: wrong.map(x => ({ t: x.q.t, given: x.given, a: x.q.a })), weak, retryItems: [...retryMap.values()]
  };
  $("quiz").classList.add("hidden");
  onDone(res);
}
