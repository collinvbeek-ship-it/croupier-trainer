// De oefen-engine: vragen kiezen, antwoorden nakijken, timers en het resultaat.
import { D, save, dayKey } from "./store.js";
import { CAT, fmt } from "./content.js";
import { recordAnswer, tableStars, factWeight } from "./game.js";
import { sfx } from "./fx.js";
import { $, ICON } from "./ui.js";
import { blankSVG, hitTest, spotName, normId } from "./blank.js";

const PRAISE = ["Goed", "Klopt", "Juist", "Goed zo"];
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
    e.preventDefault();
    // Alleen knoppen van het toetsenbord of de keuzes; andere knoppen (zoals "Controleer") hebben hun eigen actie.
    if (b.dataset.c !== undefined) choose(+b.dataset.c); else if (b.dataset.k) press(b.dataset.k);
  });
  $("fb").addEventListener("pointerdown", () => { if (S && S.locked && !S.lastOk) press("ok"); });
  document.addEventListener("keydown", e => {
    if (!S || S.done || $("quiz").classList.contains("hidden")) return;
    if (e.target && e.target.tagName === "INPUT") return;
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === "Backspace") press("del");
    else if (e.key === "Enter") press("ok");
    else if (e.key === "," || e.key === ".") press(",");
    else if (e.key === "-") press("−");
  });
  $("qStop").onclick = stop;
  $("qvis").addEventListener("pointerdown", tapTable);
}

function buildPad(special) {
  const digits = D.settings.keypad === "calc" ? ["7", "8", "9", "4", "5", "6", "1", "2", "3"] : ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
  const s1 = special.includes("−") ? "−" : "", s2 = special.includes(",") ? "," : "";
  $("pad").className = "pad";
  $("pad").innerHTML = [...digits, s1, "0", s2].map(k =>
    k ? `<button data-k="${k}" class="${k === "−" || k === "," ? "sp" : ""}">${k}</button>` : '<button class="blank" disabled aria-hidden="true"></button>'
  ).join("") + '<button data-k="del" class="del" aria-label="Wissen">⌫</button><button data-k="ok" class="ok wide">OK</button>';
}
function buildChoices(st) {
  const pad = $("pad");
  const btn = i => `<button data-c="${i}" class="cbtn ${st.style === "colors" ? "col-" + st.choices[i].toLowerCase() : ""}"><span>${st.choices[i]}</span></button>`;
  if (st.style === "list") {
    pad.className = "pad choice list";
    pad.innerHTML = st.choices.map((_, i) => btn(i)).join("");
  } else if (st.style === "duo") {
    pad.className = "pad choice duo" + (st.choices.length === 3 ? " c3x" : "");
    pad.innerHTML = st.choices.map((_, i) => btn(i)).join("");
  } else if (st.style === "colors") {
    pad.className = "pad choice colors";
    pad.innerHTML = st.choices.map((_, i) => btn(i)).join("");
  } else if (st.groups) {
    pad.className = "pad choice grouped";
    pad.innerHTML = st.groups.map(g => `<div class="cgroup"><div class="cglabel">${g.label}</div><div class="cgrid">${g.idx.map(btn).join("")}</div></div>`).join("");
  } else {
    pad.className = "pad choice";
    pad.innerHTML = `<div class="cgrid">${st.choices.map((_, i) => btn(i)).join("")}</div>`;
  }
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
    combo: 0, maxCombo: 0, events: [],
    timer: null, endAt: 0, qLimit: cfg.qLimit || 0, qEnd: 0, lastSec: null, done: false,
    starTables, starsBefore: starTables.map(s => tableStars(s.cat, s.t, s.d))
  };

  S.special = [...special];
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
const stepsOf = q => q.steps || (q.choices ? [{ kind: "choice", choices: q.choices, a: q.ai, style: q.choiceStyle }] : [{ kind: "num", a: q.a }]);

function next() {
  if (!S || S.done) return;
  clearTimeout(S.pending); S.pending = null;
  clearTimeout(S.stepTimer); S.busy = false;
  if (S.results.length >= S.total) { finish(false); return; }
  const q = nextQuestion();
  S.cur = q; S.locked = false;
  S.st = stepsOf(q); S.si = 0; S.sOk = []; S.sGiven = []; S.sPts = [];
  S.recent.push(q.key); if (S.recent.length > 30) S.recent.shift();
  S.asked.add(q.key);
  $("qcat").textContent = CAT[q.cat].name;
  $("qvis").innerHTML = q.visual || "";
  $("fb").className = "fb"; $("fb").innerHTML = "";
  renderStep();
  updateTop();
  S.t0 = performance.now();
  if (S.qLimit) { S.qEnd = S.t0 + S.qLimit * 1000; $("qtBar").style.width = "100%"; $("qtWrap").classList.remove("low"); }
}

function renderStep() {
  const q = S.cur, st = S.st[S.si], qt = $("qtext");
  if (st.label) { qt.textContent = st.label; qt.style.fontSize = "22px"; }
  else { qt.innerHTML = q.q + (q.noEq ? "" : " ="); qt.style.fontSize = sizeFor(q.noEq ? String(q.q) : q.t); }
  S.input = "";
  $("ans").textContent = "";
  $("ans").classList.toggle("hidden", st.kind === "choice");
  $("unit").textContent = st.unit || "";
  $("unit").classList.toggle("hidden", !st.unit);
  $("qbox").classList.toggle("tapq", st.kind === "tap" || st.kind === "form");
  if (st.kind === "form") {
    $("ans").classList.add("hidden");
    buildForm(st);
  } else if (st.kind === "tap") {
    $("ans").classList.add("hidden");
    $("pad").className = "pad none"; $("pad").innerHTML = "";
    $("qvis").innerHTML = blankSVG();
  } else if (st.kind === "choice") buildChoices(st); else buildPad(S.special);
}

// Formulier: per kleur de volgorde en het aantal stukken.
function buildForm(st) {
  const pad = $("pad");
  pad.className = "pad form";
  pad.innerHTML = `<div class="frow fhead"><span></span><span>Als hoeveelste</span><span>Stukken</span></div>` +
    st.rows.map((r, i) => `<div class="frow" data-i="${i}">
      <span class="fname"><i style="background:${r.color}"></i>${r.name}</span>
      <span class="fcell"><input class="fin" id="fo${i}" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="${r.name}: als hoeveelste"><em class="fcorr" id="fco${i}"></em></span>
      <span class="fcell"><input class="fin" id="fp${i}" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="${r.name}: stukken"><em class="fcorr" id="fcp${i}"></em></span>
    </div>`).join("") + `<button type="button" class="btn fcheck" id="fcheck">Controleer</button>`;
  $("fcheck").onclick = () => { if (S.locked) safeNext(); else checkForm(); };
  pad.querySelectorAll(".fin").forEach((el, i, all) => {
    el.addEventListener("keydown", e => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      if (all[i + 1]) all[i + 1].focus(); else { el.blur(); checkForm(); }
    });
  });
}
function checkForm() {
  if (!S || S.locked || S.busy) return;
  const st = S.st[S.si];
  if (!st || st.kind !== "form") return;
  const val = id => { const v = $(id).value.replace(/\D/g, ""); return v === "" ? null : +v; };
  if (st.rows.some((r, i) => val("fo" + i) === null || val("fp" + i) === null)) {
    const fb = $("fb"); fb.className = "fb info"; fb.textContent = "Vul eerst alle vakjes in."; return;
  }
  let pts = 0;
  const given = [];
  st.rows.forEach((r, i) => {
    const o = val("fo" + i), p = val("fp" + i), okO = o === r.order, okP = p === r.pay;
    pts += okO + okP;
    given.push(`${r.name} ${o}/${p}`);
    $("fo" + i).classList.add(okO ? "ok" : "no"); $("fp" + i).classList.add(okP ? "ok" : "no");
    if (!okO) $("fco" + i).textContent = r.order;
    if (!okP) $("fcp" + i).textContent = r.pay;
    $("fo" + i).disabled = $("fp" + i).disabled = true;
  });
  $("fcheck").textContent = "Volgende";
  stepDone(pts === st.parts, given.join(", "), pts);
}

// Tik op de lege tafel: zoek de dichtstbijzijnde plek en kijk die na.
function tapTable(e) {
  if (!S || S.done || S.locked || S.busy) return;
  const st = S.st[S.si];
  if (!st || st.kind !== "tap") return;
  const svg = $("qvis").querySelector("svg");
  if (!svg || !svg.getScreenCTM()) return;
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  const id = hitTest(p.x, p.y);
  if (!id) return;
  e.preventDefault();
  $("qvis").innerHTML = blankSVG({ tapped: id, correct: st.a, reveal: true });
  stepDone(id === normId(st.a), spotName(id));
}

function updateTop() {
  const done = S.results.reduce((s, r) => s + r.parts, 0), good = S.results.reduce((s, r) => s + r.good, 0);
  if (S.mode === "toets") {
    $("qcount").textContent = `${Math.min(done + 1, S.total)} / ${S.total}`;
    $("bar").style.width = (done / S.total) * 100 + "%";
  } else if (S.mode === "oefen") {
    $("qcount").textContent = `${good} goed · ${done} gedaan`;
  }
}

function showCombo() {
  const el = $("combo");
  el.innerHTML = S.combo >= 3 ? `<span class="${S.combo % 5 === 0 ? "pop" : ""}">${ICON.flame}${S.combo} op rij</span>` : "";
}

function press(k) {
  if (!S || S.done || k == null) return;
  if (S.locked) {
    if (!S.pending) return;
    if (!S.lastOk) { if (performance.now() - S.lockedAt > 500) safeNext(); return; }
    safeNext();
    if (k === "ok" || k === "del") return;
  }
  if (S.busy) return;
  const st = S.st[S.si];
  if (st.kind === "form") { if (k === "ok") checkForm(); return; }
  if (st.kind === "choice") { if (/^[1-9]$/.test(k) && +k <= st.choices.length) choose(+k - 1); return; }
  if (k === "ok") return submit(false);
  if (k === "del") S.input = S.input.slice(0, -1);
  else if (k === "−") S.input = S.input.startsWith("−") ? S.input.slice(1) : "−" + S.input;
  else if (k === ",") { if (!S.input.includes(",")) S.input = (S.input === "" || S.input === "−" ? S.input + "0" : S.input) + ","; }
  else if (S.input.replace(/[−,]/g, "").length < 7) S.input += k;
  $("ans").textContent = S.input;
}

function choose(i) {
  if (!S || S.done) return;
  if (S.locked) { press("ok"); return; }
  if (S.busy) return;
  const st = S.st[S.si];
  if (st.kind !== "choice") return;
  $("pad").classList.add("answered");
  $("pad").querySelectorAll("button[data-c]").forEach(el => {
    const j = +el.dataset.c;
    el.disabled = true;
    if (j === st.a) el.classList.add("right"); else if (j === i) el.classList.add("wrong");
  });
  stepDone(i === st.a, st.choices[i]);
}

function submit(timedOut) {
  if (!S || S.locked || S.done) return;
  if (timedOut) return finalize(true);
  const st = S.st[S.si];
  const s = S.input.replace("−", "-").replace(",", ".");
  if (!/\d/.test(s)) return;
  stepDone(Math.abs(parseFloat(s) - st.a) < 1e-6, S.input);
}

// Na elke stap: tussenstap tonen en door, of de hele vraag afronden.
function stepDone(ok, given, pts) {
  const st = S.st[S.si];
  S.sOk.push(ok); S.sGiven.push(given); S.sPts.push(pts ?? (ok ? st.parts || 1 : 0));
  if (S.si < S.st.length - 1) {
    const corr = st.kind === "choice" ? st.choices[st.a] : fmt(st.a);
    const fb = $("fb");
    fb.className = "fb " + (ok ? "good" : "bad");
    fb.innerHTML = ok ? `Goed: ${corr}` : `Niet goed. Het is ${corr}.`;
    if (ok) sfx.good(); else sfx.bad();
    S.busy = true;
    S.stepTimer = setTimeout(() => { S.busy = false; S.si++; renderStep(); }, ok ? 700 : 1800);
    return;
  }
  finalize(false);
}

// Elk onderdeel van een vraag telt apart: inzet fout maar uitbetaling goed is 1 van de 2.
function finalize(timedOut) {
  try { finalizeInner(timedOut); }
  catch (e) {
    report(e);
    S.locked = true; S.lastOk = true;
    if (!S.pending) S.pending = setTimeout(safeNext, 600);
  }
}
const report = e => { try { console.error(e); window.__showErr && window.__showErr((e && (e.stack || e.message)) || e); } catch (x) {} };
function safeNext() { try { next(); } catch (e) { report(e); try { finish(false); } catch (x) { report(x); } } }

function finalizeInner(timedOut) {
  clearTimeout(S.stepTimer); S.busy = false;
  S.locked = true; S.lockedAt = performance.now();
  const q = S.cur, parts = S.st.reduce((s, st) => s + (st.parts || 1), 0), goodParts = S.sPts.reduce((s, x) => s + x, 0);
  const ok = !timedOut && goodParts === parts;
  const secs = Math.min(60, (performance.now() - S.t0) / 1000);

  if (ok) {
    S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
    if (S.combo > D.bestCombo) D.bestCombo = S.combo;
  } else S.combo = 0;

  recordAnswer(q, ok, secs, parts, goodParts);
  S.results.push({ q, given: timedOut ? null : S.sGiven.join(" · "), ok, parts, good: goodParts, secs });
  S.lastOk = ok;

  const fb = $("fb");
  if (ok) {
    fb.className = "fb good";
    fb.textContent = S.combo >= 5 && S.combo % 5 === 0 ? `${S.combo} op rij goed` : rnd(PRAISE);
    sfx.good();
  } else {
    let head = timedOut ? "Tijd is op." : "Niet goed.";
    if (goodParts > 0 && S.st.length === 1) head = `${goodParts} van de ${parts} goed.`;
    else if (goodParts > 0 && parts > 1) {
      const names = want => S.st.filter((st, i) => !!S.sOk[i] === want).map(st => st.name).join(" en ");
      const goodN = names(true);
      head = `${goodN.charAt(0).toUpperCase() + goodN.slice(1)} goed, ${names(false)} niet.`;
    }
    fb.className = "fb " + (goodParts > 0 && parts > 1 ? "half" : "bad");
    fb.innerHTML = `${head} Het is ${q.answerText || fmt(q.a)}${q.hint ? `<small>${q.hint}</small>` : ""}<small class="tap">Tik om verder te gaan</small>`;
    sfx.bad();
    if (S.mode === "oefen") S.retry.push({ q, due: S.results.length + 3 });
  }
  showCombo(); updateTop();
  const delay = ok ? (S.mode === "race" ? 250 : 600) : (S.mode === "race" ? 1200 : 3200);
  S.pending = setTimeout(safeNext, delay);
}

function stop() {
  if (!S || S.done) return;
  const n = S.results.length;
  if (S.mode === "toets" && n < S.total) {
    const msg = "Toets stoppen? Je ziet dan het resultaat tot nu toe.";
    if (!confirm(msg)) return;
    return finish(true);
  }
  if (S.mode === "race") { if (!confirm("Race stoppen? Dit telt niet als record.")) return; return finish(true); }
  finish(false);
}

// Vangnet: wat er ook misgaat bij het afronden, het resultaat komt altijd in beeld.
function finish(aborted) {
  if (!S || S.done) return;
  S.done = true;
  clearInterval(S.timer); clearTimeout(S.pending); clearTimeout(S.stepTimer);
  let res;
  try { res = buildResult(aborted); }
  catch (e) {
    report(e);
    const r = S.results, n = r.reduce((s, x) => s + (x.parts || 1), 0), good = r.reduce((s, x) => s + (x.good ?? (x.ok ? 1 : 0)), 0);
    res = { cfg: S.cfg, title: "Klaar", mode: S.mode, n, good, pct: n ? Math.round((good / n) * 100) : 0,
      avg: r.length ? r.reduce((s, x) => s + x.secs, 0) / r.length : 0, aborted, hl: [], weak: [], retryItems: r.filter(x => !x.ok).map(x => x.q), items: perQuestion(r) };
  }
  try { save(); } catch (e) { report(e); }
  $("quiz").classList.add("hidden");
  try { onDone(res); } catch (e) { report(e); }
}
const perQuestion = r => r.map(x => ({ cat: x.q.cat, t: x.q.t, ok: x.ok, good: x.good ?? (x.ok ? 1 : 0), parts: x.parts || 1, given: x.given, a: x.q.answerText || x.q.a, secs: x.secs }));

function buildResult(aborted) {
  const cfg = S.cfg, r = S.results, n = r.reduce((s, x) => s + x.parts, 0), good = r.reduce((s, x) => s + x.good, 0);
  const avg = r.length ? r.reduce((s, x) => s + x.secs, 0) / r.length : 0;
  const pct = n ? Math.round((good / n) * 100) : 0;
  const complete = !aborted && n >= S.total;
  const hl = [];

  // Race-record
  if (S.mode === "race" && !aborted && cfg.recordKey) {
    const prev = D.records[cfg.recordKey];
    if (good > 0 && (!prev || good > prev.n)) {
      D.records[cfg.recordKey] = { n: good, d: dayKey(), label: cfg.recordLabel };
      hl.push({ cls: "gold", icon: ICON.trophy, text: prev ? `Nieuw record. Vorige was ${prev.n}.` : "Eerste record neergezet." });
    } else if (prev) hl.push({ cls: "", icon: ICON.trophy, text: `Record: ${prev.n}. Nog ${prev.n - good + 1} voor een nieuw record.` });
  }

  // Nieuwe sterren per tafel
  S.starTables.forEach((s, i) => {
    const before = S.starsBefore[i], after = tableStars(s.cat, s.t, s.d);
    if (after > before) hl.push({ cls: "gold", text: `Tafel van ${s.t}: ${after} ${after === 1 ? "ster" : "sterren"}`, stars: after });
  });

  // Sterren voor onderwerpen zonder tafels (toets van 10+ vragen)
  if (S.mode === "toets" && complete && cfg.bestKey && n >= 10) {
    const st = pct === 100 ? 3 : pct >= 85 ? 2 : pct >= 60 ? 1 : 0;
    const prev = D.best[cfg.bestKey] || { pct: 0, stars: 0 };
    if (st > prev.stars) hl.push({ cls: "gold", text: `${cfg.title}: ${st} ${st === 1 ? "ster" : "sterren"}`, stars: st });
    D.best[cfg.bestKey] = { pct: Math.max(prev.pct, pct), stars: Math.max(prev.stars, st) };
  }

  // Eigen toets
  if (cfg.testId && complete) {
    const t = D.tests.find(x => x.id === cfg.testId);
    if (t && (!t.best || pct > t.best.pct)) {
      if (t.best) hl.push({ cls: "gold", icon: ICON.trophy, text: `Beste score voor deze toets. Vorige keer ${t.best.pct}%.` });
      t.best = { pct, d: dayKey() };
    }
  }

  if (S.mode === "toets" && complete && n >= 10 && pct === 100) hl.push({ cls: "green", icon: ICON.check, text: "Foutloos." });
  if (S.maxCombo >= 5) hl.push({ cls: "", icon: ICON.flame, text: `${S.maxCombo} op rij goed${S.maxCombo >= D.bestCombo ? ", je beste tot nu toe" : ""}.` });
  save();

  // Lastigste vragen uit deze sessie
  const weakMap = new Map();
  S.parts.forEach(p => (p.items || []).forEach(q => { if (q.fk && D.facts[q.fk] && D.facts[q.fk].n && factWeight(q.fk) >= 3) weakMap.set(q.key, q); }));
  const weak = [...weakMap.values()].sort((a, b) => factWeight(b.fk) - factWeight(a.fk)).slice(0, 12);
  const wrong = r.filter(x => !x.ok);
  const retryMap = new Map();
  wrong.forEach(x => retryMap.set(x.q.key, x.q));
  weak.forEach(q => retryMap.set(q.key, q));

  const title = { toets: "Toets klaar", oefen: "Goed geoefend", race: "Tijd is om" }[S.mode];
  const res = {
    cfg, title, mode: S.mode, n, good, pct, avg, aborted, hl,
    items: perQuestion(r), weak, retryItems: [...retryMap.values()]
  };
  return res;
}
