// Croupier Trainer: schermen, navigatie en acties.
import { D, save, dayKey, resetProfile, exportData, importData } from "./store.js";
import { CATS, CAT, DIFFS, TBL, PRESETS, MIXABLE } from "./content.js";
import { tableStars, tableDiff, catStars, catDiff, totalStars } from "./game.js";
import { initQuiz, startQuiz } from "./quiz.js";
import { sfx, toast } from "./fx.js";
import { $, esc, ICON, starsHtml, tablesLabel, dateNL } from "./ui.js";

const state = { screen: "home", arg: null, prev: null, draft: null, obName: "", lastResult: null };
const backBtn = to => `<button class="icon-btn" data-act="go" data-to="${to}" aria-label="Terug">${ICON.back}</button>`;
const seg = (act, items, cur, extra = "") => `<div class="seg">${items.map(([v, l]) => `<button data-act="${act}" data-v="${v}" ${extra} class="${String(v) === String(cur) ? "on" : ""}">${l}</button>`).join("")}</div>`;
const isTables = C => !!C.tables;

/* ================= weergave ================= */
function applyTheme() {
  const root = document.documentElement;
  root.dataset.mode = D.settings.dark;
  const dark = D.settings.dark === "dark" || (D.settings.dark === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelector('meta[name="theme-color"]').setAttribute("content", dark ? "#0e1116" : "#1b7a4b");
}

/* ================= navigatie ================= */
const TABS = [["home", "Start", "home"], ["tests", "Toetsen", "list"], ["me", "Voortgang", "chart"]];
const TAB_OF = { home: "home", tests: "tests", me: "me" };

function go(screen, arg = null) { state.screen = screen; state.arg = arg; render(); }
function render() {
  const same = state.prev === state.screen;
  const y = window.scrollY;
  $("view").innerHTML = VIEWS[state.screen](state.arg);
  $("view").classList.remove("hidden");
  $("quiz").classList.add("hidden");
  const tab = TAB_OF[state.screen];
  $("tabbar").classList.toggle("hidden", !tab);
  document.body.classList.toggle("has-tabs", !!tab);
  $("tabbar").innerHTML = TABS.map(([id, l, ic]) => `<button data-act="go" data-to="${id}" class="${tab === id ? "on" : ""}">${ICON[ic]}<span>${l}</span></button>`).join("");
  if (AFTER[state.screen]) AFTER[state.screen]();
  window.scrollTo(0, same ? y : 0);
  state.prev = state.screen;
}

/* ================= start ================= */
const dn = (C, d) => (C.dnames || DIFFS)[d];

// Onderwerpen die meedoen bij "Alles door elkaar" (standaard alle).
const mixSel = () => (D.sel.mix ?? MIXABLE).filter(id => MIXABLE.includes(id));

function catSub(C) {
  const d = catDiff(C.id);
  if (C.id === "mix") return `<small>${mixSel().length} van ${MIXABLE.length} onderwerpen</small>`;
  if (isTables(C)) {
    const T = TBL[d], n = T.list.filter(t => tableStars(C.id, t, d) > 0).length;
    return `<small>${C.levels[d]}</small><small>${n} van ${T.list.length} tafels met ster</small>`;
  }
  return `<small>${C.levels[d]}</small>${starsHtml(catStars(C.id, d))}`;
}

function vHome() {
  const mist = Object.keys(D.mistakes).length;
  return `
  <header class="hdr"><div class="hello"><b>Hoi ${esc(D.name) || "daar"}</b><span>Croupieropleiding</span></div></header>
  ${mist ? `<button class="feature" data-act="mistakes"><span class="f-ic red">${ICON.box}</span><span class="f-txt"><b>Foutenbak</b><small>${mist} ${mist === 1 ? "vraag" : "vragen"} om te herhalen. Twee keer goed en ze zijn weg.</small></span><span class="f-go">Oefen</span></button>` : ""}
  <h2>Onderwerpen</h2>
  <div class="cats">${CATS.map(C => `
    <button class="catc wide" data-act="cat" data-id="${C.id}" style="--c:${C.color}">
      <span class="cat-ic ${C.sym.length > 2 ? "long" : ""}">${C.sym}</span>
      <span class="cat-txt"><b>${C.name}</b>${catSub(C)}</span>
    </button>`).join("")}
  </div>`;
}

/* ================= onderwerp ================= */
function recordKey(id) {
  const C = CAT[id], d = catDiff(id);
  if (id === "mix") return `mix|${mixSel().join(",")}`;
  return isTables(C) ? `${id}|${d}|${tablesLabel(D.sel[id] || [])}` : `${id}|${d}`;
}
function vCat(id) {
  const C = CAT[id], d = catDiff(id), sel = D.sel[id] || [];
  let info = "";
  if (D.mode === "race") {
    const rec = (!isTables(C) || sel.length) && D.records[recordKey(id)];
    info = `Zoveel mogelijk goed in 60 seconden. ${rec ? `Jouw record: ${rec.n}.` : "Zet je eerste record neer."}`;
  } else if (D.mode === "oefen") info = "Oefen zo lang je wilt. Foute vragen komen een paar vragen later terug.";
  else info = id === "mix" ? "Een toets met vragen uit de onderwerpen die je hieronder kiest." : isTables(C) ? "Kies hieronder de tafels voor je toets." : "60% goed is 1 ster, 85% is 2 sterren, alles goed is 3 sterren.";

  let tables = "";
  if (isTables(C)) {
    const T = TBL[d];
    tables = `<h2>Kies tafels</h2><p class="sub small" style="margin-top:-4px">Tik op de tafels die je wilt oefenen.</p><div class="card">
      <div class="grid big" style="grid-template-columns:repeat(${T.list.length},1fr)">
      ${T.list.map(t => {
        const df = tableDiff(id, t, d);
        return `<button class="t ${sel.includes(t) ? "sel" : ""}" data-act="ttable" data-t="${t}" aria-label="Tafel van ${t}"><span class="n">${t}</span>${starsHtml(tableStars(id, t, d))}${df !== null && df >= 3.5 ? '<i class="dot"></i>' : ""}</button>`;
      }).join("")}</div>
      <div class="row mt12"><button class="btn small sec" data-act="tall">Alles</button><button class="btn small sec" data-act="tweak">Lastigste</button><button class="btn small ghost" data-act="tnone">Wissen</button></div>
      <div class="legend"><span>${starsHtml(3)} beheersing</span><span><i></i>lastige tafel</span></div><p class="muted small mt8">1 ster: de helft goed. 2 sterren: alle sommen goed. 3 sterren: alles goed en gemiddeld binnen 5 seconden.</p></div>`;
  }
  const isMix = id === "mix", ms = isMix ? mixSel() : [];
  if (isMix) {
    tables = `<h2>Kies onderwerpen</h2><p class="sub small" style="margin-top:-4px">Tik de onderwerpen aan die je door elkaar wilt oefenen. Elk onderwerp gebruikt zijn eigen niveau.</p>
      <div class="mixlist">${MIXABLE.map(m => { const M = CAT[m], on = ms.includes(m);
        return `<button class="mixopt ${on ? "on" : ""}" data-act="mixt" data-id="${m}" style="--c:${M.color}"><span class="cat-ic xs ${M.sym.length > 2 ? "long" : ""}">${M.sym}</span><span class="mixname">${M.name}<small>${M.levels[catDiff(m)]}</small></span><span class="chk">${on ? ICON.check : ""}</span></button>`; }).join("")}</div>
      <div class="row mt12"><button class="btn small sec" data-act="mixall">Alles</button><button class="btn small ghost" data-act="mixnone">Wissen</button></div>`;
  }
  const n = isMix ? ms.length : sel.length, verb = { toets: "Start toets", oefen: "Start oefenen", race: "Start race" }[D.mode];
  const disabled = (isTables(C) || isMix) && !n;
  const what = isMix ? ` (${n} ${n === 1 ? "onderwerp" : "onderwerpen"})` : isTables(C) ? ` (${n} ${n === 1 ? "tafel" : "tafels"})` : "";
  return `
  <header class="hdr"><div class="title">${backBtn("home")}<h1>${C.name}</h1></div></header>
  <div class="cat-hero" style="--c:${C.color}"><span class="cat-ic big ${C.sym.length > 2 ? "long" : ""}">${C.sym}</span><p>${C.desc}</p></div>
  ${isMix ? "" : `<h2>Niveau</h2>
  ${seg("cdiff", (C.dnames || DIFFS).map((l, i) => [i, l]), d, `data-id="${id}"`)}
  <p class="sub small">${C.levels[d]}</p>`}
  <h2>Hoe wil je oefenen?</h2>
  ${seg("mode", [["toets", "Toets"], ["oefen", "Oefenen"], ["race", "Race"]], D.mode)}
  ${D.mode === "toets" ? `<div class="row mt10"><span class="muted small">Aantal vragen</span><div style="flex:1">${seg("count", [[10, "10"], [25, "25"], [50, "50"]], D.count)}</div></div>` : ""}
  <p class="sub small">${info}</p>
  ${tables}
  <div class="foot"><button class="btn" data-act="start" data-id="${id}" ${disabled ? "disabled" : ""}>${disabled ? (isMix ? "Kies een of meer onderwerpen" : "Kies een of meer tafels") : verb + what}</button></div>`;
}

function startCat(id) {
  if (id === "mix") {
    // Eén deel per gekozen onderwerp, elk op zijn eigen niveau; de vragen komen willekeurig door elkaar.
    const parts = mixSel().map(m => {
      const md = catDiff(m), own = (D.sel[m] || []).filter(t => isTables(CAT[m]) && TBL[md].list.includes(t));
      return { cat: m, d: md, tables: isTables(CAT[m]) ? (own.length ? own : TBL[md].list.slice()) : undefined };
    });
    if (!parts.length) return;
    return startQuiz({ kind: "cat", title: CAT.mix.name, mode: D.mode, count: D.count, parts, recordKey: recordKey("mix"),
      recordLabel: `Alles door elkaar · ${parts.map(p => CAT[p.cat].name).join(", ")}`, bestKey: null });
  }
  const C = CAT[id], d = catDiff(id), tables = isTables(C) ? (D.sel[id] || []).slice() : undefined;
  const label = `${C.name} · ${dn(C, d)}${isTables(C) ? " · tafels " + tablesLabel(tables) : ""}`;
  startQuiz({ kind: "cat", title: C.name, mode: D.mode, count: D.count, parts: [{ cat: id, d, tables }], recordKey: recordKey(id), recordLabel: label, bestKey: isTables(C) ? null : `${id}|${d}` });
}
function startMistakes() {
  const items = Object.values(D.mistakes);
  if (!items.length) return;
  startQuiz({ kind: "mistakes", title: "Foutenbak", mode: "toets", count: Math.min(20, Math.max(5, items.length)), parts: [{ items }] });
}

/* ================= eigen toetsen ================= */
function partsLabel(parts) {
  return parts.map(p => CAT[p.cat].name + (p.tables ? ` (${tablesLabel(p.tables)})` : "") + ` · ${CAT[p.cat].levels[p.d].toLowerCase()}`).join(", ");
}
function testMeta(t) { return `${t.count} vragen${t.limit ? ` · ${t.limit} s per vraag` : ""}`; }

function vTests() {
  const mine = D.tests.map(t => `
    <div class="tcard">
      <div class="tc-top"><b>${esc(t.name)}</b>${t.best ? `<span class="pill">${ICON.trophy}${t.best.pct}%</span>` : ""}</div>
      <small>${esc(partsLabel(t.parts))}</small><small class="muted">${testMeta(t)}</small>
      <div class="tc-act">
        <button class="btn small" data-act="playtest" data-id="${t.id}">${ICON.play}Start</button>
        <button class="icon-btn sm" data-act="edittest" data-id="${t.id}" aria-label="Bewerken">${ICON.edit}</button>
        <button class="icon-btn sm" data-act="sharetest" data-id="${t.id}" aria-label="Delen">${ICON.share}</button>
        <button class="icon-btn sm" data-act="deltest" data-id="${t.id}" aria-label="Verwijderen">${ICON.trash}</button>
      </div>
    </div>`).join("");
  return `
  <header class="hdr"><h1>Toetsen</h1></header>
  <p class="sub">Stel je eigen toets samen uit de onderwerpen. Handig als oefentoets, of om met je groep te delen.</p>
  <button class="btn" data-act="newtest">${ICON.plus}Nieuwe toets maken</button>
  ${D.tests.length ? `<h2>Jouw toetsen</h2><div class="tlist">${mine}</div>` : `<div class="empty-card">Je hebt nog geen eigen toetsen. Maak er een, of begin met een voorbeeldtoets hieronder.</div>`}
  <h2>Voorbeeldtoetsen</h2>
  <div class="tlist">${PRESETS.map((p, i) => `
    <div class="tcard">
      <div class="tc-top"><b>${p.name}</b></div>
      <small>${partsLabel(p.parts)}</small><small class="muted">${testMeta(p)}</small>
      <div class="tc-act"><button class="btn small" data-act="playpreset" data-i="${i}">${ICON.play}Start</button><button class="btn small sec" data-act="addpreset" data-i="${i}">${ICON.plus}Naar mijn toetsen</button></div>
    </div>`).join("")}</div>`;
}

function newDraft(t) {
  const parts = {};
  (t ? t.parts : []).forEach(p => { parts[p.cat] = { d: p.d, tables: p.tables ? p.tables.slice() : undefined }; });
  return { id: t ? t.id : null, name: t ? t.name : "", parts, count: t ? t.count : 20, limit: t ? t.limit : 0 };
}

function vBuilder() {
  const dr = state.draft;
  const rows = CATS.filter(C => C.id !== "mix").map(C => {
    const p = dr.parts[C.id], on = !!p;
    let body = "";
    if (on) {
      body = `<div class="part-b">${seg("pdiff", (C.dnames || DIFFS).map((l, i) => [i, l]), p.d, `data-cat="${C.id}"`)}<small class="muted">${C.levels[p.d]}</small>`;
      if (isTables(C)) {
        const T = TBL[p.d];
        body += `<div class="grid mini mt8" style="grid-template-columns:repeat(${T.list.length},1fr)">${T.list.map(t =>
          `<button class="t ${p.tables.includes(t) ? "sel" : ""}" data-act="ptable" data-cat="${C.id}" data-t="${t}"><span class="n">${t}</span></button>`).join("")}</div>
          <div class="row mt8"><button class="btn small sec" data-act="pall" data-cat="${C.id}">Alles</button><button class="btn small ghost" data-act="pnone" data-cat="${C.id}">Wissen</button></div>`;
      }
      body += "</div>";
    }
    return `<div class="part ${on ? "on" : ""}" style="--c:${C.color}">
      <button class="part-h" data-act="ptoggle" data-cat="${C.id}"><span class="cat-ic sm ${C.sym.length > 2 ? "long" : ""}">${C.sym}</span><b>${C.name}</b><span class="chk">${on ? ICON.check : ""}</span></button>${body}</div>`;
  }).join("");
  return `
  <header class="hdr"><div class="title">${backBtn("tests")}<h1>${dr.id ? "Toets bewerken" : "Toets maken"}</h1></div></header>
  <label class="lbl" for="tname">Naam van je toets</label>
  <input class="input" id="tname" maxlength="40" value="${esc(dr.name)}" placeholder="Bijvoorbeeld: Huiswerk week 1" autocomplete="off">
  <h2>Wat moet erin?</h2>
  <p class="sub small">Kies een of meer onderwerpen. De vragen komen door elkaar.</p>
  <div class="parts">${rows}</div>
  <h2>Aantal vragen</h2>
  ${seg("dcount", [[10, "10"], [20, "20"], [25, "25"], [50, "50"]], dr.count)}
  <h2>Tijd per vraag</h2>
  ${seg("dlimit", [[0, "Geen"], [20, "20 s"], [10, "10 s"], [5, "5 s"]], dr.limit)}
  <div class="foot"><button class="btn" data-act="savetest">Toets opslaan</button></div>`;
}

function saveDraft() {
  const dr = state.draft;
  const parts = Object.entries(dr.parts).map(([cat, p]) => ({ cat, d: p.d, ...(isTables(CAT[cat]) ? { tables: p.tables.length ? p.tables.slice().sort((a, b) => a - b) : TBL[p.d].list.slice() } : {}) }));
  if (!parts.length) { toast("Kies minstens één onderwerp", "bad"); return; }
  const name = dr.name.trim() || `Mijn toets ${D.tests.length + 1}`;
  if (dr.id) Object.assign(D.tests.find(t => t.id === dr.id), { name, parts, count: dr.count, limit: dr.limit });
  else D.tests.unshift({ id: "t" + Date.now().toString(36), name, parts, count: dr.count, limit: dr.limit, best: null });
  save(); toast("Toets opgeslagen", "good"); go("tests");
}

function playTest(t, testId) {
  startQuiz({ kind: "custom", testId, title: t.name, mode: "toets", count: t.count, qLimit: t.limit, parts: t.parts.map(p => ({ ...p })) });
}

// Delen via link: de toets zit in de URL (#t=...).
const b64e = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64d = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));
async function shareTest(t) {
  const payload = b64e(JSON.stringify({ n: t.name, p: t.parts, c: t.count, l: t.limit }));
  const url = location.origin + location.pathname + "#t=" + payload;
  try {
    if (navigator.share) { await navigator.share({ title: t.name, text: `Oefen de toets "${t.name}" in Croupier Trainer`, url }); return; }
  } catch (e) { if (e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(url); toast("Link gekopieerd", "good"); }
  catch (e) { prompt("Kopieer deze link:", url); }
}
function importFromHash() {
  const m = location.hash.match(/^#t=(.+)$/);
  if (!m) return;
  history.replaceState(null, "", location.pathname);
  try {
    const o = JSON.parse(b64d(m[1]));
    const parts = (o.p || []).filter(p => CAT[p.cat] && p.cat !== "mix" && Number.isInteger(p.d) && p.d >= 0 && p.d < CAT[p.cat].levels.length).map(p => ({ cat: p.cat, d: p.d, ...(isTables(CAT[p.cat]) ? { tables: (p.tables || []).filter(t => TBL[p.d].list.includes(t)) } : {}) }));
    if (!parts.length) return;
    const name = String(o.n || "Gedeelde toets").slice(0, 40);
    if (confirm(`Toets "${name}" toevoegen aan je toetsen?`)) {
      D.tests.unshift({ id: "t" + Date.now().toString(36), name, parts, count: [10, 20, 25, 50].includes(o.c) ? o.c : 20, limit: [0, 5, 10, 20].includes(o.l) ? o.l : 0, best: null });
      save(); toast("Toets toegevoegd", "good"); state.screen = "tests";
    }
  } catch (e) { toast("Deze link kon niet gelezen worden", "bad"); }
}

/* ================= voortgang ================= */
function vMe() {
  const tiles = [
    [D.stats.total, "vragen gedaan"], [D.stats.total ? Math.round((D.stats.correct / D.stats.total) * 100) + "%" : "–", "goed"], [D.bestCombo, "max op rij"]
  ];
  const catRows = CATS.filter(C => D.stats.cats[C.id] && D.stats.cats[C.id].n).map(C => {
    const c = D.stats.cats[C.id], p = Math.round((c.ok / c.n) * 100);
    return `<div class="crow"><span class="cat-ic xs ${C.sym.length > 2 ? "long" : ""}" style="--c:${C.color}">${C.sym}</span><span class="crow-n">${C.name}<small>${c.n} ${c.n === 1 ? "vraag" : "vragen"}</small></span><span class="crow-bar"><i style="width:${p}%"></i></span><b>${p}%</b></div>`;
  }).join("");
  const recs = Object.values(D.records).sort((a, b) => b.n - a.n).slice(0, 6);
  const dT = catDiff("tafels"), T = TBL[dT];
  return `
  <header class="hdr"><h1>Voortgang</h1><button class="icon-btn" data-act="go" data-to="settings" aria-label="Instellingen">${ICON.gear}</button></header>
  <div class="tiles">${tiles.map(([v, l]) => `<div class="stat"><b>${v}</b><small>${l}</small></div>`).join("")}</div>
  <h2>Vragen per dag</h2>
  <div class="card chart-card" id="chartCard"><div id="chart"></div><div class="tip hidden" id="tip"></div>
    <details><summary>Bekijk als tabel</summary><div id="chartTable"></div></details></div>
  <h2>Per onderwerp</h2>
  ${catRows ? `<div class="card">${catRows}</div>` : '<div class="empty-card">Nog niks geoefend. Kies een onderwerp op het startscherm.</div>'}
  <h2>Uitbetalingstafels (${CAT.tafels.levels[dT].toLowerCase()})</h2>
  <div class="card"><div class="grid big" style="grid-template-columns:repeat(${T.list.length},1fr)">
    ${T.list.map(t => `<div class="t static"><span class="n">${t}</span>${starsHtml(tableStars("tafels", t, dT))}</div>`).join("")}</div>
    <p class="muted small mt10">1 ster: de helft van de sommen goed. 2 sterren: alle sommen goed. 3 sterren: alles goed en gemiddeld binnen 5 seconden. Telt steeds je laatste antwoord per som.</p></div>
  <h2>Race-records</h2>
  <div class="tlist">${recs.length ? recs.map(r => `<div class="li"><span>${esc(r.label || "")}</span><b>${r.n}</b></div>`).join("") : '<div class="empty-card">Nog geen records. Probeer de Race-modus.</div>'}</div>`;
}

function renderChart() {
  const DAYS = 14, data = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const v = D.days[dayKey(d)] || { n: 0, ok: 0 };
    data.push({ d, n: v.n, ok: v.ok, today: i === 0 });
  }
  const W = 340, H = 180, pl = 30, pr = 6, pt = 12, pb = 24, pw = W - pl - pr, ph = H - pt - pb;
  const max = Math.max(20, ...data.map(x => x.n));
  const step = max <= 50 ? 10 : max <= 120 ? 25 : max <= 300 ? 50 : 100;
  const yMax = Math.ceil((max * 1.1) / step) * step;
  const y = v => pt + ph - (v / yMax) * ph, base = pt + ph, bw = pw / DAYS, barW = Math.min(14, bw * 0.55);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Aantal vragen per dag, laatste 14 dagen">`;
  [0, yMax / 2, yMax].forEach(v => {
    svg += `<line class="gridl" x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}"/><text x="${pl - 6}" y="${y(v) + 3.5}" text-anchor="end">${v}</text>`;
  });
  data.forEach((p, i) => {
    const cx = pl + i * bw + bw / 2;
    svg += `<rect class="hit" data-i="${i}" x="${pl + i * bw}" y="${pt}" width="${bw}" height="${ph}" rx="4"/>`;
    if (p.n > 0) {
      const top = y(p.n), h = base - top, r = Math.min(4, h, barW / 2), x = cx - barW / 2;
      svg += `<path class="bar-r" pointer-events="none" d="M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${base} Z"/>`;
    }
    if (i % 2 === (DAYS - 1) % 2) svg += `<text x="${cx}" y="${H - 6}" text-anchor="middle" class="${p.today ? "today" : ""}">${p.today ? "vandaag" : p.d.getDate()}</text>`;
  });
  svg += "</svg>";
  $("chart").innerHTML = svg;

  const tip = $("tip"), card = $("chartCard");
  const showTip = i => {
    const p = data[i], hit = card.querySelector(`.hit[data-i="${i}"]`);
    card.querySelectorAll(".hit").forEach(h => h.classList.toggle("active", h === hit));
    tip.textContent = `${dateNL(p.d)} · ${p.n} ${p.n === 1 ? "vraag" : "vragen"}` + (p.n ? ` · ${Math.round((p.ok / p.n) * 100)}% goed` : "");
    tip.classList.remove("hidden");
    const hb = hit.getBoundingClientRect(), cb = card.getBoundingClientRect(), half = tip.offsetWidth / 2;
    tip.style.left = Math.max(half + 4, Math.min(cb.width - half - 4, hb.left - cb.left + hb.width / 2)) + "px";
    tip.style.top = hb.top - cb.top + 4 + "px";
  };
  card.querySelectorAll(".hit").forEach(h => {
    h.addEventListener("pointerenter", () => showTip(+h.dataset.i));
    h.addEventListener("pointerdown", () => showTip(+h.dataset.i));
  });
  $("chart").onpointerleave = () => { tip.classList.add("hidden"); card.querySelectorAll(".hit").forEach(h => h.classList.remove("active")); };
  $("chartTable").innerHTML = "<table><tr><th>Dag</th><th class='num'>Vragen</th><th class='num'>Goed</th></tr>" +
    data.slice().reverse().map(p => `<tr><td>${dateNL(p.d)}</td><td class="num">${p.n}</td><td class="num">${p.n ? Math.round((p.ok / p.n) * 100) + "%" : "–"}</td></tr>`).join("") + "</table>";
}

/* ================= instellingen ================= */
function vSettings() {
  const st = D.settings;
  return `
  <header class="hdr"><div class="title">${backBtn("me")}<h1>Instellingen</h1></div></header>
  <label class="lbl" for="sname">Naam</label>
  <input class="input" id="sname" maxlength="20" value="${esc(D.name)}" autocomplete="off">
  <h2>Geluid</h2>
  ${seg("set", [["true", "Aan"], ["false", "Uit"]], st.sound, 'data-key="sound"')}
  <h2>Trillen bij een fout</h2>
  ${seg("set", [["true", "Aan"], ["false", "Uit"]], st.vibrate, 'data-key="vibrate"')}
  <p class="sub small">Werkt op Android. iPhones laten websites niet trillen.</p>
  <h2>Weergave</h2>
  ${seg("set", [["auto", "Automatisch"], ["light", "Licht"], ["dark", "Donker"]], st.dark, 'data-key="dark"')}
  <h2>Toetsenbord</h2>
  ${seg("set", [["phone", "1 2 3 bovenaan"], ["calc", "7 8 9 bovenaan"]], st.keypad, 'data-key="keypad"')}
  <h2>Gegevens</h2>
  <p class="sub small">Je voortgang staat alleen op dit apparaat. Er gaat niets naar internet. Maak een back-up als je van telefoon wisselt.</p>
  <div class="stack">
    <button class="btn sec" data-act="export">${ICON.down}Back-up maken</button>
    <button class="btn sec" data-act="import">${ICON.up}Back-up terugzetten</button>
    <button class="btn danger" data-act="reset">Voortgang wissen</button>
  </div>
  <p class="muted small center mt16">Croupier Trainer</p>`;
}

/* ================= welkom ================= */
function vOnboard() {
  return `
    <div class="onb-hero"><img src="icon-192.png" alt="" class="logo"><h1>Croupier Trainer</h1>
    <p class="sub">Oefen de stof van de croupieropleiding, per onderwerp of alles door elkaar.</p></div>
    <label class="lbl" for="obname">Hoe heet je?</label>
    <input class="input" id="obname" maxlength="20" value="${esc(state.obName)}" placeholder="Je naam" autocomplete="off">
    <div class="foot"><button class="btn" data-act="obdone">Start</button></div>`;
}

/* ================= resultaat ================= */
function vResult(res) {
  const sub = res.mode === "race" ? "goed in 60 seconden" : res.n ? `${res.good} van de ${res.n} antwoorden goed` : "";
  const fmtS = s => s.toFixed(1).replace(".", ",") + " s";
  // Bij de tafels alleen de gemiddelde tijd en de fouten, geen lijst met tijd per som.
  const tablesOnly = res.items.length > 0 && res.items.every(x => x.cat === "tafels");
  const wrongItems = res.items.filter(x => !x.ok);
  return `
  <div class="res-head">
    <h1>${res.title}</h1>
    <div class="score">${res.mode === "race" ? res.good : res.n ? res.pct + "%" : "–"}</div>
    <div class="score-sub">${sub}</div>
  </div>
  ${res.hl.length ? `<div class="highlights">${res.hl.map(h => `<div class="hl ${h.cls}">${h.icon || ""}<span>${h.text}</span>${h.stars ? starsHtml(h.stars) : ""}</div>`).join("")}</div>` : ""}
  <div class="stats">
    <div class="stat g"><b>${res.good}</b><small>goed</small></div>
    <div class="stat r"><b>${res.n - res.good}</b><small>fout</small></div>
    <div class="stat"><b>${fmtS(res.avg)}</b><small>gem. tijd</small></div>
  </div>
  ${res.weak.length ? `<h2>Hier mag je meer op oefenen</h2><div class="weak">${res.weak.map(q => `<span class="chip">${q.t}</span>`).join("")}</div>` : ""}
  ${tablesOnly && wrongItems.length ? `<h2>Fouten</h2><div class="qlist">${wrongItems.map(x => `<div class="qi bad"><span class="qi-m">✕</span><span class="qi-t"><b>${esc(x.t)}</b><small>Jij: ${x.given === null ? "tijd op" : esc(x.given)} · Goed: ${esc(String(x.a))}</small></span></div>`).join("")}</div>` : ""}
  ${res.items.length && !tablesOnly ? `<details class="results"><summary><span>Resultaten</span><small>${res.items.length} ${res.items.length === 1 ? "vraag" : "vragen"}</small></summary><div class="qlist">${res.items.map((x, i) => {
    const st = x.ok ? "ok" : x.good > 0 ? "half" : "bad", mark = x.ok ? "✓" : x.good > 0 ? "½" : "✕";
    const ans = String(x.a).replace(".", ",").replace("-", "−");
    return `<div class="qi ${st}"><span class="qi-m">${mark}</span><span class="qi-t"><b>${i + 1}. ${esc(x.t)}</b>${x.ok ? "" : `<small>Jij: ${x.given === null ? "tijd op" : esc(x.given)} · Goed: ${esc(ans)}</small>`}</span><span class="qi-s">${fmtS(x.secs)}</span></div>`;
  }).join("")}</div></details>` : ""}
  <div class="foot">
    ${res.retryItems.length ? '<button class="btn" data-act="retry">Oefen mijn fouten</button>' : ""}
    <button class="btn sec" data-act="again">${{ toets: "Zelfde toets opnieuw", oefen: "Verder oefenen", race: "Nog een race" }[res.mode]}</button>
    <button class="btn ghost" data-act="go" data-to="home">Terug naar start</button>
  </div>`;
}

const VIEWS = { home: vHome, cat: vCat, tests: vTests, builder: vBuilder, me: vMe, settings: vSettings, onboard: vOnboard, result: vResult };
const AFTER = {
  me: renderChart,
  builder: () => { $("tname").addEventListener("input", e => { state.draft.name = e.target.value; }); },
  settings: () => { $("sname").addEventListener("change", e => { D.name = e.target.value.trim().slice(0, 20); save(); toast("Naam opgeslagen", "good"); }); },
  onboard: () => { const i = $("obname"); if (i) i.addEventListener("input", e => { state.obName = e.target.value; }); }
};

/* ================= acties ================= */
const ACT = {
  go: el => go(el.dataset.to),
  cat: el => { const id = el.dataset.id; if (isTables(CAT[id])) { D.sel[id] = []; save(); } go("cat", id); },
  cdiff: el => { D.catDiff[el.dataset.id] = +el.dataset.v; save(); render(); },
  mode: el => { D.mode = el.dataset.v; save(); render(); },
  count: el => { D.count = +el.dataset.v; save(); render(); },
  ttable: el => {
    const id = state.arg, t = +el.dataset.t, sel = D.sel[id] || (D.sel[id] = []), i = sel.indexOf(t);
    if (i > -1) sel.splice(i, 1); else sel.push(t);
    sel.sort((a, b) => a - b); save(); render();
  },
  tall: () => { D.sel[state.arg] = TBL[catDiff(state.arg)].list.slice(); save(); render(); },
  tnone: () => { D.sel[state.arg] = []; save(); render(); },
  mixt: el => {
    const m = el.dataset.id, cur = mixSel();
    D.sel.mix = cur.includes(m) ? cur.filter(x => x !== m) : MIXABLE.filter(x => x === m || cur.includes(x));
    save(); render();
  },
  mixall: () => { D.sel.mix = MIXABLE.slice(); save(); render(); },
  mixnone: () => { D.sel.mix = []; save(); render(); },
  tweak: () => {
    const id = state.arg, d = catDiff(id);
    const list = TBL[d].list.map(t => [t, tableDiff(id, t, d)]).filter(x => x[1] !== null && x[1] >= 1.6);
    if (!list.length) { toast("Nog geen lastige tafels gevonden", "info"); return; }
    D.sel[id] = list.sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]).sort((a, b) => a - b);
    save(); render();
  },
  start: el => { sfx.unlock(); startCat(el.dataset.id); },
  mistakes: () => { sfx.unlock(); startMistakes(); },

  newtest: () => { state.draft = newDraft(null); go("builder"); },
  edittest: el => { state.draft = newDraft(D.tests.find(t => t.id === el.dataset.id)); go("builder"); },
  playtest: el => { sfx.unlock(); const t = D.tests.find(x => x.id === el.dataset.id); if (t) playTest(t, t.id); },
  sharetest: el => { const t = D.tests.find(x => x.id === el.dataset.id); if (t) shareTest(t); },
  deltest: el => { const t = D.tests.find(x => x.id === el.dataset.id); if (t && confirm(`Toets "${t.name}" verwijderen?`)) { D.tests = D.tests.filter(x => x !== t); save(); render(); } },
  playpreset: el => { sfx.unlock(); playTest(PRESETS[+el.dataset.i], null); },
  addpreset: el => {
    const p = PRESETS[+el.dataset.i];
    D.tests.unshift({ id: "t" + Date.now().toString(36), name: p.name, parts: JSON.parse(JSON.stringify(p.parts)), count: p.count, limit: p.limit, best: null });
    save(); toast("Toegevoegd aan je toetsen", "good"); render();
  },
  ptoggle: el => {
    const c = el.dataset.cat, dr = state.draft;
    if (dr.parts[c]) delete dr.parts[c];
    else { const d = catDiff(c); dr.parts[c] = { d, tables: isTables(CAT[c]) ? TBL[d].list.slice() : undefined }; }
    render();
  },
  pdiff: el => {
    const p = state.draft.parts[el.dataset.cat]; p.d = +el.dataset.v;
    if (p.tables) p.tables = p.tables.filter(t => TBL[p.d].list.includes(t));
    render();
  },
  ptable: el => {
    const p = state.draft.parts[el.dataset.cat], t = +el.dataset.t, i = p.tables.indexOf(t);
    if (i > -1) p.tables.splice(i, 1); else p.tables.push(t);
    render();
  },
  pall: el => { const p = state.draft.parts[el.dataset.cat]; p.tables = TBL[p.d].list.slice(); render(); },
  pnone: el => { state.draft.parts[el.dataset.cat].tables = []; render(); },
  dcount: el => { state.draft.count = +el.dataset.v; render(); },
  dlimit: el => { state.draft.limit = +el.dataset.v; render(); },
  savetest: () => saveDraft(),

  set: el => {
    const k = el.dataset.key, v = el.dataset.v;
    if (k === "diff") { D.diff = +v; D.catDiff = {}; }
    else if (k === "sound" || k === "vibrate") { D.settings[k] = v === "true"; if (k === "sound" && D.settings.sound) { sfx.unlock(); sfx.good(); } }
    else D.settings[k] = v;
    save(); applyTheme(); render();
  },
  export: () => {
    const blob = new Blob([exportData()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `croupier-trainer-${(D.name || "backup").replace(/[^\w-]/g, "")}-${dayKey()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  import: () => $("importFile").click(),
  reset: () => { if (confirm("Al je voortgang en toetsen wissen? Dit kan niet ongedaan worden.")) resetProfile(); },

  obdone: () => {
    const i = $("obname"); if (i) state.obName = i.value;
    if (!state.obName.trim()) { toast("Vul eerst je naam in", "info"); return; }
    D.name = state.obName.trim().slice(0, 20);
    D.catDiff = {};
    D.onboarded = true; save();
    sfx.unlock();
    state.screen = "home";
    importFromHash();
    render();
  },

  retry: () => {
    const r = state.lastResult;
    startQuiz({ kind: "retry", title: "Fouten oefenen", mode: "toets", count: Math.max(5, Math.min(20, r.retryItems.length * 2)), parts: [{ items: r.retryItems }] });
  },
  again: () => startQuiz(state.lastResult.cfg)
};

document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (fn) fn(el, e);
});
$("importFile").addEventListener("change", async e => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  try {
    const obj = JSON.parse(await f.text());
    if (!confirm("Je huidige voortgang vervangen door deze back-up?")) return;
    if (!importData(obj)) toast("Dit is geen geldige back-up", "bad");
  } catch (err) { toast("Dit bestand kon niet gelezen worden", "bad"); }
});
window.addEventListener("hashchange", () => { if (D.onboarded && location.hash.startsWith("#t=")) { importFromHash(); render(); } });
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);

/* ================= opstarten ================= */
initQuiz(res => { state.lastResult = res; go("result", res); });
applyTheme();
state.obName = D.name;
if (!D.onboarded) state.screen = "onboard";
else importFromHash();
render();

if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => {});
