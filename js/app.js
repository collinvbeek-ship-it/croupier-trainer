// Croupier Trainer: schermen, navigatie en acties.
import { D, meta, save, dayKey, today, streaks, levelInfo, switchProfile, createProfile, deleteProfile, resetProfile, exportData, importData } from "./store.js";
import { CATS, CAT, MIXABLE, DIFFS, TBL, THEMES, AVATARS, FREE_AVATARS, FRAMES, POWERUPS, PRESETS, range, seeded, setRng, pick } from "./content.js";
import { BADGES, tableStars, tableDiff, catStars, catDiff, totalStars, applyFreezes, checkBadges, addCoins } from "./game.js";
import { initQuiz, startQuiz } from "./quiz.js";
import { sfx, confetti, toast } from "./fx.js";
import { $, esc, ICON, starsHtml, tablesLabel, dateNL, keyNL } from "./ui.js";

const state = { screen: "home", arg: null, prev: null, shopTab: "theme", draft: null, ob: { step: 0, name: "", avatar: "fox" }, lastResult: null };
const avatarE = id => (AVATARS.find(a => a.id === id) || AVATARS[0]).e;
const frameCss = id => (FRAMES.find(f => f.id === id) || FRAMES[0]).css;
const ring = (av = D.avatar, fr = D.frame) => `<span class="av-ring" style="--ring:${frameCss(fr)}"><span>${avatarE(av)}</span></span>`;
const coinPill = (n, act = true) => `<${act ? 'button data-act="go" data-to="shop"' : "span"} class="coin-pill">${ICON.coin}<b>${n}</b></${act ? "button" : "span"}>`;
const backBtn = to => `<button class="icon-btn" data-act="go" data-to="${to}" aria-label="Terug">${ICON.back}</button>`;
const seg = (act, items, cur, extra = "") => `<div class="seg">${items.map(([v, l]) => `<button data-act="${act}" data-v="${v}" ${extra} class="${String(v) === String(cur) ? "on" : ""}">${l}</button>`).join("")}</div>`;

/* ================= thema ================= */
function applyTheme() {
  const th = THEMES.find(t => t.id === D.theme) || THEMES[0], root = document.documentElement;
  root.style.setProperty("--acc-l", th.l);
  root.style.setProperty("--acc-d", th.d);
  root.dataset.mode = D.settings.dark;
  const dark = D.settings.dark === "dark" || (D.settings.dark === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelector('meta[name="theme-color"]').setAttribute("content", dark ? "#0e1116" : th.l);
}

/* ================= navigatie ================= */
const TABS = [["home", "Start", "home"], ["tests", "Toetsen", "list"], ["shop", "Winkel", "bag"], ["badges", "Badges", "medal"], ["me", "Ik", "user"]];
const TAB_OF = { home: "home", tests: "tests", shop: "shop", badges: "badges", me: "me" };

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
function dailyCard() {
  const d = today(), s = streaks(), g = D.settings.goal;
  const txt = d.n >= g ? "Dagdoel gehaald. Morgen weer, dan groeit je reeks."
    : s.current && !s.todayMet ? `Nog ${g - d.n} vragen om je reeks van ${s.current} ${s.current === 1 ? "dag" : "dagen"} te houden.`
    : `Nog ${g - d.n} vragen voor je dagdoel.`;
  return `<div class="card daily">
    <div class="daily-top"><span class="streak ${s.current ? "" : "off"}">${ICON.flame}<b>${s.current} ${s.current === 1 ? "dag" : "dagen"}</b></span>
    <span class="muted small">${d.n} / ${g} vandaag</span></div>
    <div class="bar ${d.n >= g ? "done" : ""}"><div style="width:${Math.min(100, (d.n / g) * 100)}%"></div></div>
    <div class="muted small mt8">${txt}</div></div>`;
}

function catSub(C) {
  const d = catDiff(C.id);
  if (C.tables) {
    const T = TBL[d];
    const n = T.list.filter(t => tableStars(C.id, t, d) > 0).length;
    return `<small>${C.levels[d]} · ${n}/${T.list.length} met ster</small>`;
  }
  return `<small>${DIFFS[d]}</small>${starsHtml(catStars(C.id, d))}`;
}

function vHome() {
  const li = levelInfo(D.xp), dd = D.daily[dayKey()], mist = Object.keys(D.mistakes).length;
  return `
  <header class="top">
    <button class="avatar-btn" data-act="go" data-to="me" aria-label="Mijn profiel">${ring()}</button>
    <div class="hello"><b>Hoi ${esc(D.name) || "daar"}!</b><span>Level ${li.L} · ${li.title}</span><div class="xpbar"><div style="width:${li.pct * 100}%"></div></div></div>
    ${coinPill(D.coins)}
  </header>
  ${dailyCard()}
  <button class="feature ${dd ? "done" : "hot"}" data-act="daily">
    <span class="f-ic">${ICON.bolt}</span>
    <span class="f-txt"><b>Dagelijkse uitdaging</b><small>${dd ? `Voltooid met ${dd.pct}%. Morgen weer een nieuwe.` : "10 gemengde vragen · +20 munten"}</small></span>
    ${dd ? `<span class="f-done">${ICON.check}</span>` : '<span class="f-go">Start</span>'}
  </button>
  ${mist ? `<button class="feature" data-act="mistakes"><span class="f-ic red">${ICON.box}</span><span class="f-txt"><b>Foutenbak</b><small>${mist} ${mist === 1 ? "vraag" : "vragen"} om te herhalen. Twee keer goed en ze zijn weg.</small></span><span class="f-go">Oefen</span></button>` : ""}
  <h2>Onderwerpen</h2>
  <div class="cats">${CATS.map((C, i, all) => `
    <button class="catc ${C.wide || (!all[i + 1] || all[i + 1].wide) && all.filter(x => !x.wide).length % 2 && !C.wide ? "wide" : ""}" data-act="cat" data-id="${C.id}" style="--c:${C.color}">
      <span class="cat-ic ${C.sym.length > 2 ? "long" : ""}">${C.sym}</span>
      <span class="cat-txt"><b>${C.name}</b>${catSub(C)}</span>
    </button>`).join("")}
  </div>`;
}

/* ================= onderdeel ================= */
function recordKey(id) {
  const C = CAT[id], d = catDiff(id);
  return C.tables ? `${id}|${d}|${tablesLabel(D.sel[id] || [])}` : `${id}|${d}`;
}
function vCat(id) {
  const C = CAT[id], d = catDiff(id), sel = D.sel[id] || [];
  let info = "";
  if (D.mode === "race") {
    const rec = (!C.tables || sel.length) && D.records[recordKey(id)];
    info = `Zoveel mogelijk goed in 60 seconden. ${rec ? `Jouw record: ${rec.n}.` : "Zet je eerste record neer."}`;
  } else if (D.mode === "oefen") info = "Oefen zo lang je wilt. Foute vragen komen een paar vragen later terug.";
  else info = C.tables ? "Kies hieronder de tafels voor je toets." : "Haal 60% voor 1 ster, 85% voor 2 en alles goed voor 3 sterren.";

  let tables = "";
  if (C.tables) {
    const T = TBL[d];
    tables = `<h2>Kies tafels</h2><div class="card">
      <div class="grid big" style="grid-template-columns:repeat(5,1fr)">
      ${T.list.map(t => {
        const df = tableDiff(id, t, d);
        return `<button class="t ${sel.includes(t) ? "sel" : ""}" data-act="ttable" data-t="${t}" aria-label="Tafel van ${t}"><span class="n">${t}</span>${starsHtml(tableStars(id, t, d))}${df !== null && df >= 3.5 ? '<i class="dot"></i>' : ""}</button>`;
      }).join("")}</div>
      <div class="row mt12"><button class="btn small sec" data-act="tall">Alles</button><button class="btn small sec" data-act="tweak">Lastigste</button><button class="btn small ghost" data-act="tnone">Wissen</button></div>
      <div class="legend"><span>${starsHtml(3)} beheersing</span><span><i></i>lastige tafel</span></div><p class="muted small mt8">1 ster: de helft goed. 2 sterren: alle sommen goed. 3 sterren: alles goed en gemiddeld binnen 5 seconden.</p></div>`;
  }
  const n = sel.length, verb = { toets: "Start toets", oefen: "Start oefenen", race: "Start race" }[D.mode];
  const disabled = C.tables && !n;
  return `
  <header class="hdr"><div class="title">${backBtn("home")}<h1>${C.name}</h1></div></header>
  <div class="cat-hero" style="--c:${C.color}"><span class="cat-ic big ${C.sym.length > 2 ? "long" : ""}">${C.sym}</span><p>${C.desc}</p></div>
  <h2>Niveau</h2>
  ${seg("cdiff", DIFFS.map((l, i) => [i, l]), d, `data-id="${id}"`)}
  <p class="sub small">${C.levels[d]}</p>
  <h2>Hoe wil je oefenen?</h2>
  ${seg("mode", [["toets", "Toets"], ["oefen", "Oefenen"], ["race", "Race"]], D.mode)}
  ${D.mode === "toets" ? `<div class="row mt10"><span class="muted small">Aantal vragen</span><div style="flex:1">${seg("count", [[10, "10"], [25, "25"], [50, "50"]], D.count)}</div></div>` : ""}
  <p class="sub small">${info}</p>
  ${tables}
  <div class="foot"><button class="btn" data-act="start" data-id="${id}" ${disabled ? "disabled" : ""}>${disabled ? "Kies een of meer tafels" : verb + (C.tables ? ` (${n} ${n === 1 ? "tafel" : "tafels"})` : "")}</button></div>`;
}

function startCat(id) {
  const C = CAT[id], d = catDiff(id), tables = C.tables ? (D.sel[id] || []).slice() : undefined;
  const label = `${C.name} · ${DIFFS[d]}${C.tables ? " · tafels " + tablesLabel(tables) : ""}`;
  startQuiz({ kind: "cat", title: C.name, mode: D.mode, count: D.count, parts: [{ cat: id, d, tables }], recordKey: recordKey(id), recordLabel: label, bestKey: C.tables ? null : `${id}|${d}` });
}

function startDaily() {
  const k = dayKey(), rng = seeded(k + "|" + D.diff);
  setRng(rng);
  const fixed = range(10).map(i => {
    const id = MIXABLE[(Math.floor(rng() * MIXABLE.length) + i) % MIXABLE.length];
    return CAT[id].gen(D.diff);
  });
  setRng(null);
  startQuiz({ kind: "daily", title: "Dagelijkse uitdaging", mode: "toets", fixed, parts: [] });
}
function startMistakes() {
  const items = Object.values(D.mistakes);
  if (!items.length) return;
  startQuiz({ kind: "mistakes", title: "Foutenbak", mode: "toets", count: Math.min(20, Math.max(5, items.length)), parts: [{ items }] });
}

/* ================= eigen toetsen ================= */
function partsLabel(parts) {
  return parts.map(p => CAT[p.cat].name + (p.tables ? ` (${tablesLabel(p.tables)})` : "") + ` · ${DIFFS[p.d].toLowerCase()}`).join(", ");
}
function testMeta(t) { return `${t.count} vragen${t.limit ? ` · ${t.limit} s per som` : ""}`; }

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
  <header class="hdr"><h1>Mijn toetsen</h1>${coinPill(D.coins)}</header>
  <p class="sub">Stel je eigen toets samen uit alle onderwerpen. Handig om te oefenen voor een echte toets, of om te delen met je groep.</p>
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
      body = `<div class="part-b">${seg("pdiff", DIFFS.map((l, i) => [i, l]), p.d, `data-cat="${C.id}"`)}<small class="muted">${C.levels[p.d]}</small>`;
      if (C.tables) {
        const T = TBL[p.d];
        body += `<div class="grid mini mt8" style="grid-template-columns:repeat(5,1fr)">${T.list.map(t =>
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
  <input class="input" id="tname" maxlength="40" value="${esc(dr.name)}" placeholder="Bijvoorbeeld: Toets hoofdstuk 4" autocomplete="off">
  <h2>Wat moet erin?</h2>
  <p class="sub small">Kies een of meer onderwerpen. De vragen komen door elkaar.</p>
  <div class="parts">${rows}</div>
  <h2>Aantal vragen</h2>
  ${seg("dcount", [[10, "10"], [20, "20"], [25, "25"], [50, "50"]], dr.count)}
  <h2>Tijd per som</h2>
  ${seg("dlimit", [[0, "Geen"], [20, "20 s"], [10, "10 s"], [5, "5 s"]], dr.limit)}
  <div class="foot"><button class="btn" data-act="savetest">Toets opslaan</button></div>`;
}

function saveDraft() {
  const dr = state.draft;
  const parts = Object.entries(dr.parts).map(([cat, p]) => ({ cat, d: p.d, ...(CAT[cat].tables ? { tables: p.tables.length ? p.tables.slice().sort((a, b) => a - b) : TBL[p.d].list.slice() } : {}) }));
  if (!parts.length) { toast("Kies minstens één onderwerp", "bad"); return; }
  const name = dr.name.trim() || `Mijn toets ${D.tests.length + 1}`;
  if (dr.id) Object.assign(D.tests.find(t => t.id === dr.id), { name, parts, count: dr.count, limit: dr.limit });
  else D.tests.unshift({ id: "t" + Date.now().toString(36), name, parts, count: dr.count, limit: dr.limit, best: null });
  showEvents(checkBadges({}));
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
    if (navigator.share) { await navigator.share({ title: t.name, text: `Oefen mijn toets "${t.name}" in Croupier Trainer`, url }); return; }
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
    const parts = (o.p || []).filter(p => CAT[p.cat] && p.cat !== "mix" && [0, 1, 2].includes(p.d)).map(p => ({ cat: p.cat, d: p.d, ...(CAT[p.cat].tables ? { tables: (p.tables || []).filter(t => TBL[p.d].list.includes(t)) } : {}) }));
    if (!parts.length) return;
    const name = String(o.n || "Gedeelde toets").slice(0, 40);
    if (confirm(`Toets "${name}" toevoegen aan je toetsen?`)) {
      D.tests.unshift({ id: "t" + Date.now().toString(36), name, parts, count: [10, 20, 25, 50].includes(o.c) ? o.c : 20, limit: [0, 5, 10, 20].includes(o.l) ? o.l : 0, best: null });
      save(); toast("Toets toegevoegd", "good"); state.screen = "tests";
    }
  } catch (e) { toast("Deze link kon niet gelezen worden", "bad"); }
}

/* ================= winkel ================= */
function buyBtn(kind, id, price) {
  const can = D.coins >= price;
  return `<button class="btn small buy" data-act="buy" data-kind="${kind}" data-id="${id}" ${can ? "" : "disabled"}>${ICON.coin}${price}</button>${can ? "" : `<small class="muted">nog ${price - D.coins}</small>`}`;
}
function vShop() {
  const tab = state.shopTab;
  let body = "";
  if (tab === "theme") {
    body = `<div class="shop-grid">${THEMES.map(t => {
      const owned = D.owned.theme.includes(t.id), active = D.theme === t.id;
      return `<div class="item ${active ? "active" : ""}"><div class="swatch" style="--a:${t.l};--b:${t.d}"><span></span><span></span></div><b>${t.name}</b>
        ${active ? '<span class="pill on">In gebruik</span>' : owned ? `<button class="btn small sec" data-act="usetheme" data-id="${t.id}">Gebruik</button>` : buyBtn("theme", t.id, t.price)}</div>`;
    }).join("")}</div>`;
  } else if (tab === "avatar") {
    const next = nextAvatar(), have = AVATARS.filter(a => D.owned.avatar.includes(a.id)).length;
    body = `<p class="sub small" style="margin-top:0">${have} van de ${AVATARS.length} avatars. Je speelt ze op volgorde vrij: koop de volgende om er weer één verder te komen.</p>
      <div class="shop-grid av">${AVATARS.map(a => {
      const owned = D.owned.avatar.includes(a.id), active = D.avatar === a.id;
      let foot;
      if (active) foot = '<span class="pill on">Jij</span>';
      else if (owned) foot = `<button class="btn small sec" data-act="useavatar" data-id="${a.id}">Kies</button>`;
      else if (next && a.id === next.id) foot = buyBtn("avatar", a.id, a.price);
      else foot = `<span class="locked-tag">${ICON.lock}${a.price}</span>`;
      const locked = !owned && !(next && a.id === next.id);
      return `<div class="item ${active ? "active" : ""} ${locked ? "locked" : ""} ${next && a.id === next.id ? "next" : ""}"><div class="av-big">${a.e}</div>${foot}</div>`;
    }).join("")}</div>`;
  } else if (tab === "frame") {
    body = `<div class="shop-grid av">${FRAMES.map(f => {
      const owned = D.owned.frame.includes(f.id), active = D.frame === f.id;
      return `<div class="item ${active ? "active" : ""}"><div class="frame-prev">${ring(D.avatar, f.id)}</div><b>${f.name}</b>
        ${active ? '<span class="pill on">In gebruik</span>' : owned ? `<button class="btn small sec" data-act="useframe" data-id="${f.id}">Gebruik</button>` : buyBtn("frame", f.id, f.price)}</div>`;
    }).join("")}</div>`;
  } else {
    const ic = { joker: ICON.wand, time: ICON.clock, freeze: ICON.shield, boost: ICON.bolt };
    body = `<div class="tlist">${POWERUPS.map(p => `
      <div class="pu"><span class="pu-ic">${ic[p.id]}</span><span class="pu-txt"><b>${p.name}</b><small>${p.desc}</small><small class="muted">Je hebt er ${D.inv[p.id]}</small></span><span class="pu-buy">${buyBtn("power", p.id, p.price)}</span></div>`).join("")}</div>`;
  }
  return `
  <header class="hdr"><h1>Winkel</h1>${coinPill(D.coins, false)}</header>
  <p class="sub">Verdien munten met 5 goed op rij, volledige toetsen, je dagdoel, de dagelijkse uitdaging, sterren, levels en badges.</p>
  <div class="seg tabs4">${[["theme", "Thema's"], ["avatar", "Avatars"], ["frame", "Kaders"], ["power", "Power-ups"]].map(([v, l]) => `<button data-act="shoptab" data-v="${v}" class="${v === tab ? "on" : ""}">${l}</button>`).join("")}</div>
  <div class="mt12">${body}</div>`;
}
// De eerstvolgende avatar die je nog niet hebt; alleen die kun je kopen.
function nextAvatar() { return AVATARS.find(a => a.price && !D.owned.avatar.includes(a.id)); }

function buy(kind, id) {
  const list = { theme: THEMES, avatar: AVATARS, frame: FRAMES, power: POWERUPS }[kind];
  const it = list.find(x => x.id === id);
  if (!it || D.coins < it.price) return;
  if (kind === "avatar" && (!nextAvatar() || nextAvatar().id !== id)) return;
  D.coins -= it.price;
  if (kind === "theme") { D.owned.theme.push(id); D.theme = id; applyTheme(); }
  else if (kind === "avatar") { D.owned.avatar.push(id); D.avatar = id; }
  else if (kind === "frame") { D.owned.frame.push(id); D.frame = id; }
  else D.inv[id]++;
  sfx.coin();
  toast(kind === "power" ? `${it.name} gekocht` : "Gekocht en in gebruik", "coin");
  showEvents(checkBadges({ bought: true }));
  save(); render();
}

/* ================= badges ================= */
function vBadges() {
  const got = BADGES.filter(b => D.badges[b.id]).length;
  return `
  <header class="hdr"><h1>Badges</h1>${coinPill(D.coins)}</header>
  <p class="sub">${got} van de ${BADGES.length} verdiend. Elke badge levert munten op.</p>
  <div class="bar"><div style="width:${(got / BADGES.length) * 100}%"></div></div>
  <div class="badges mt12">${BADGES.map(b => {
    const has = D.badges[b.id];
    return `<div class="badge ${has ? "got" : ""}"><div class="b-ic">${has ? b.ic : ICON.lock}</div><b>${b.name}</b><small>${b.desc}</small>
      <span class="b-rw">${has ? keyNL(has) : `${ICON.coin}${b.reward}`}</span></div>`;
  }).join("")}</div>`;
}

/* ================= ik / voortgang ================= */
function vMe() {
  const li = levelInfo(D.xp), s = streaks();
  const tiles = [
    [s.current, "dagen reeks"], [s.longest, "langste reeks"], [D.bestCombo, "meeste op rij"],
    [D.stats.correct, "vragen goed"], [D.stats.total ? Math.round((D.stats.correct / D.stats.total) * 100) + "%" : "–", "goed"], [totalStars(), "sterren"]
  ];
  const catRows = CATS.filter(C => D.stats.cats[C.id] && D.stats.cats[C.id].n).map(C => {
    const c = D.stats.cats[C.id], p = Math.round((c.ok / c.n) * 100);
    return `<div class="crow"><span class="cat-ic xs ${C.sym.length > 2 ? "long" : ""}" style="--c:${C.color}">${C.sym}</span><span class="crow-n">${C.name}<small>${c.n} ${c.n === 1 ? "vraag" : "vragen"}</small></span><span class="crow-bar"><i style="width:${p}%"></i></span><b>${p}%</b></div>`;
  }).join("");
  const recs = Object.values(D.records).sort((a, b) => b.n - a.n).slice(0, 6);
  const dT = catDiff("tafels"), T = TBL[dT];
  return `
  <header class="hdr"><h1>Ik</h1><div class="row"><button class="icon-btn" data-act="go" data-to="profiles" aria-label="Profielen">${ICON.users}</button><button class="icon-btn" data-act="go" data-to="settings" aria-label="Instellingen">${ICON.gear}</button></div></header>
  <div class="card me-card">
    <div class="avatar-xl">${ring()}</div>
    <div class="me-txt"><b>${esc(D.name) || "Speler"}</b><span>Level ${li.L} · ${li.title}</span>
      <div class="xpbar"><div style="width:${li.pct * 100}%"></div></div><small class="muted">Nog ${li.toNext} XP tot level ${li.L + 1}</small></div>
  </div>
  <div class="row mt12 inv"><span class="pill">${ICON.coin}${D.coins} munten</span><span class="pill">${ICON.wand}${D.inv.joker} ${D.inv.joker === 1 ? "joker" : "jokers"}</span><span class="pill">${ICON.clock}${D.inv.time}× extra tijd</span><span class="pill">${ICON.bolt}${D.inv.boost} ${D.inv.boost === 1 ? "booster" : "boosters"}</span><span class="pill">${ICON.shield}${D.inv.freeze} ${D.inv.freeze === 1 ? "beschermer" : "beschermers"}</span></div>
  <div class="tiles mt12">${tiles.map(([v, l]) => `<div class="stat"><b>${v}</b><small>${l}</small></div>`).join("")}</div>
  <h2>Vragen per dag</h2>
  <div class="card chart-card" id="chartCard"><div id="chart"></div><div class="tip hidden" id="tip"></div>
    <details><summary>Bekijk als tabel</summary><div id="chartTable"></div></details></div>
  <h2>Per onderwerp</h2>
  ${catRows ? `<div class="card">${catRows}</div>` : '<div class="empty-card">Nog niks geoefend. Kies een onderwerp op het startscherm.</div>'}
  <h2>Race-records</h2>
  <div class="tlist">${recs.length ? recs.map(r => `<div class="li"><span>${esc(r.label || "")}</span><b>${r.n}</b></div>`).join("") : '<div class="empty-card">Nog geen records. Probeer de Race-modus.</div>'}</div>
  <h2>Sterren tafels (${DIFFS[dT].toLowerCase()})</h2>
  <div class="card"><div class="grid big" style="grid-template-columns:repeat(5,1fr)">
    ${T.list.map(t => `<div class="t static"><span class="n">${t}</span>${starsHtml(tableStars("tafels", t, dT))}</div>`).join("")}</div>
    <p class="muted small mt10">1 ster: de helft van de sommen goed. 2 sterren: alle sommen goed. 3 sterren: alles goed en gemiddeld binnen 5 seconden. Telt steeds je laatste antwoord per som.</p></div>`;
}

function renderChart() {
  const DAYS = 14, data = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const v = D.days[dayKey(d)] || { n: 0, ok: 0 };
    data.push({ d, n: v.n, ok: v.ok, frozen: v.frozen, today: i === 0 });
  }
  const goal = D.settings.goal, W = 340, H = 180, pl = 30, pr = 6, pt = 12, pb = 24, pw = W - pl - pr, ph = H - pt - pb;
  const max = Math.max(goal, ...data.map(x => x.n));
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
  svg += `<line class="goal" pointer-events="none" x1="${pl}" x2="${W - pr}" y1="${y(goal)}" y2="${y(goal)}"/><text x="${pl + 4}" y="${y(goal) - 5}">dagdoel ${goal}</text></svg>`;
  $("chart").innerHTML = svg;

  const tip = $("tip"), card = $("chartCard");
  const showTip = i => {
    const p = data[i], hit = card.querySelector(`.hit[data-i="${i}"]`);
    card.querySelectorAll(".hit").forEach(h => h.classList.toggle("active", h === hit));
    tip.textContent = `${dateNL(p.d)} · ${p.n} ${p.n === 1 ? "vraag" : "vragen"}` + (p.n ? ` · ${Math.round((p.ok / p.n) * 100)}% goed` : "") + (p.frozen ? " · beschermd" : "");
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
  <h2>Profiel</h2>
  <label class="lbl" for="sname">Naam</label>
  <input class="input" id="sname" maxlength="20" value="${esc(D.name)}" autocomplete="off">
  <label class="lbl mt12">Avatar</label>
  <div class="av-row">${D.owned.avatar.map(id => `<button class="av-pick ${D.avatar === id ? "on" : ""}" data-act="useavatar" data-id="${id}">${avatarE(id)}</button>`).join("")}</div>
  <p class="muted small">Meer avatars vind je in de winkel.</p>
  <h2>Standaardniveau</h2>
  ${seg("set", DIFFS.map((l, i) => [i, l]), D.diff, 'data-key="diff"')}
  <p class="sub small">Zet alle onderwerpen op dit niveau. Per onderwerp kun je het daarna nog aanpassen.</p>
  <h2>Dagdoel</h2>
  ${seg("set", [[25, "25"], [50, "50"], [100, "100"], [200, "200"]], st.goal, 'data-key="goal"')}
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
    <button class="btn danger" data-act="reset">Voortgang van dit profiel wissen</button>
    ${meta.profiles.length > 1 ? '<button class="btn danger" data-act="delprofile">Dit profiel verwijderen</button>' : ""}
  </div>
  <p class="muted small center mt16">Croupier Trainer 1.0</p>`;
}

function vProfiles() {
  return `
  <header class="hdr"><div class="title">${backBtn("me")}<h1>Profielen</h1></div></header>
  <p class="sub">Elk profiel heeft zijn eigen voortgang, munten en badges. Handig als je de app op één telefoon met iemand anders deelt.</p>
  <div class="tlist">${meta.profiles.map(p => {
    const li = levelInfo(p.xp || 0), active = p.id === meta.active;
    return `<button class="prof ${active ? "on" : ""}" data-act="switchprof" data-id="${p.id}"><span class="av-md">${avatarE(p.avatar)}</span><span class="prof-t"><b>${esc(p.name) || "Nieuw profiel"}</b><small>Level ${li.L} · ${li.title}</small></span>${active ? '<span class="pill on">Actief</span>' : ""}</button>`;
  }).join("")}</div>
  <div class="foot"><button class="btn" data-act="newprofile">${ICON.plus}Nieuw profiel</button></div>`;
}

/* ================= welkom ================= */
function vOnboard() {
  const ob = state.ob;
  if (ob.step === 0) return `
    <div class="onb-hero"><img src="icon-192.png" alt="" class="logo"><h1>Welkom bij Croupier Trainer</h1>
    <p class="sub">Oefen alles wat je voor de croupieropleiding moet kennen, per onderwerp of door elkaar. Verdien munten, sterren en badges terwijl je leert.</p></div>
    <label class="lbl" for="obname">Hoe heet je?</label>
    <input class="input" id="obname" maxlength="20" value="${esc(ob.name)}" placeholder="Je naam" autocomplete="off">
    <div class="foot"><button class="btn" data-act="ob" data-step="1">Volgende</button></div>`;
  if (ob.step === 1) return `
    <div class="onb-hero"><h1>Kies je avatar</h1><p class="sub">Later kun je er meer kopen in de winkel.</p></div>
    <div class="av-row big">${FREE_AVATARS.map(id => `<button class="av-pick ${ob.avatar === id ? "on" : ""}" data-act="obav" data-id="${id}">${avatarE(id)}</button>`).join("")}</div>
    <div class="foot"><button class="btn" data-act="ob" data-step="2">Volgende</button><button class="btn ghost" data-act="ob" data-step="0">Terug</button></div>`;
  return `
    <div class="onb-hero"><h1>Waar begin je?</h1><p class="sub">Dit bepaalt tot hoever de tafels gaan. Je kunt het altijd aanpassen.</p></div>
    <div class="lvls">
      <button class="lvl" data-act="obdone" data-v="0"><b>Makkelijk</b><span>Tafels tot en met ×10</span><small>Goed om de tafels eerst in je hoofd te krijgen</small></button>
      <button class="lvl" data-act="obdone" data-v="1"><b>Gemiddeld</b><span>Tafels tot en met ×20</span><small>Wat je voor de opleiding moet kennen</small></button>
      <button class="lvl" data-act="obdone" data-v="2"><b>Moeilijk</b><span>Tafels tot en met ×30</span><small>Extra uitdaging voor als ×20 vlot gaat</small></button>
    </div>
    <div class="foot"><button class="btn ghost" data-act="ob" data-step="1">Terug</button></div>`;
}

/* ================= resultaat ================= */
function vResult(res) {
  const sub = res.mode === "race" ? "goed in 60 seconden" : res.n ? `${res.good} van de ${res.n} goed` : "";
  const fmtS = s => s.toFixed(1).replace(".", ",") + "s";
  return `
  <div class="res-head">
    <h1>${res.title}</h1>
    <div class="score">${res.mode === "race" ? res.good : res.n ? res.pct + "%" : "–"}</div>
    <div class="score-sub">${sub}</div>
    <div class="row center mt10"><span class="coin-pill">${ICON.coin}<b>+${res.earned}</b></span><span class="pill xp">+${res.xp} XP</span></div>
  </div>
  <div class="highlights">${res.hl.map(h => `<div class="hl ${h.cls}">${h.emoji ? `<span class="hl-e">${h.emoji}</span>` : h.icon || ""}<span>${h.text}</span>${h.stars ? starsHtml(h.stars) : ""}</div>`).join("")}</div>
  <div class="stats">
    <div class="stat g"><b>${res.good}</b><small>goed</small></div>
    <div class="stat r"><b>${res.n - res.good}</b><small>fout</small></div>
    <div class="stat"><b>${fmtS(res.avg)}</b><small>gem. tijd</small></div>
  </div>
  ${res.weak.length ? `<h2>Hier mag je meer op oefenen</h2><div class="weak">${res.weak.map(q => `<span class="chip">${q.t}</span>`).join("")}</div>` : ""}
  ${res.wrong.length ? `<h2>Fouten</h2><div class="tlist">${res.wrong.map(x => `<div class="li"><span>${x.t}</span><span><span class="x">${x.given === null ? "tijd op" : x.given}</span> → <span class="c">${String(x.a).replace(".", ",").replace("-", "−")}</span></span></div>`).join("")}</div>` : ""}
  <div class="foot">
    ${res.retryItems.length ? '<button class="btn" data-act="retry">Oefen mijn fouten</button>' : ""}
    <button class="btn sec" data-act="again">${res.cfg.kind === "daily" ? "Nog een keer (zonder beloning)" : { toets: "Zelfde toets opnieuw", oefen: "Verder oefenen", race: "Nog een race" }[res.mode]}</button>
    <button class="btn ghost" data-act="go" data-to="home">Terug naar start</button>
  </div>`;
}

const VIEWS = { home: vHome, cat: vCat, tests: vTests, builder: vBuilder, shop: vShop, badges: vBadges, me: vMe, settings: vSettings, profiles: vProfiles, onboard: vOnboard, result: vResult };
const AFTER = {
  me: renderChart,
  builder: () => { $("tname").addEventListener("input", e => { state.draft.name = e.target.value; }); },
  settings: () => { $("sname").addEventListener("change", e => { D.name = e.target.value.trim().slice(0, 20); save(); toast("Naam opgeslagen", "good"); }); },
  onboard: () => { const i = $("obname"); if (i) i.addEventListener("input", e => { state.ob.name = e.target.value; }); }
};

function showEvents(ev) {
  ev.forEach(e => { if (e.type === "badge") { toast(`${e.b.ic} Badge: ${e.b.name} +${e.coins}`, "badge"); sfx.win(); } });
}

/* ================= acties ================= */
const ACT = {
  go: el => go(el.dataset.to),
  cat: el => go("cat", el.dataset.id),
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
  tweak: () => {
    const id = state.arg, d = catDiff(id);
    const list = TBL[d].list.map(t => [t, tableDiff(id, t, d)]).filter(x => x[1] !== null && x[1] >= 1.6);
    if (!list.length) { toast("Nog geen lastige tafels gevonden", "info"); return; }
    D.sel[id] = list.sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]).sort((a, b) => a - b);
    save(); render();
  },
  start: el => { sfx.unlock(); startCat(el.dataset.id); },
  daily: () => { sfx.unlock(); startDaily(); },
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
    showEvents(checkBadges({})); save(); toast("Toegevoegd aan je toetsen", "good"); render();
  },
  ptoggle: el => {
    const c = el.dataset.cat, dr = state.draft;
    if (dr.parts[c]) delete dr.parts[c];
    else { const d = catDiff(c); dr.parts[c] = { d, tables: CAT[c].tables ? TBL[d].list.slice() : undefined }; }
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

  shoptab: el => { state.shopTab = el.dataset.v; render(); },
  buy: el => buy(el.dataset.kind, el.dataset.id),
  usetheme: el => { D.theme = el.dataset.id; applyTheme(); save(); render(); },
  useframe: el => { if (D.owned.frame.includes(el.dataset.id)) { D.frame = el.dataset.id; save(); render(); } },
  useavatar: el => { if (D.owned.avatar.includes(el.dataset.id)) { D.avatar = el.dataset.id; save(); render(); } },

  set: el => {
    const k = el.dataset.key, v = el.dataset.v;
    if (k === "diff") { D.diff = +v; D.catDiff = {}; }
    else if (k === "goal") {
      D.settings.goal = +v;
      const t = D.days[dayKey()];
      if (t && !t.met && t.n >= D.settings.goal) { t.met = true; addCoins(20); toast("Dagdoel gehaald! +20 munten", "good"); }
    }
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
  reset: () => { if (confirm("Alle voortgang, munten, badges en toetsen van dit profiel wissen? Dit kan niet ongedaan worden.")) resetProfile(); },
  delprofile: () => { if (confirm(`Profiel "${D.name || "zonder naam"}" helemaal verwijderen?`)) deleteProfile(meta.active); },
  switchprof: el => { if (el.dataset.id !== meta.active) switchProfile(el.dataset.id); },
  newprofile: () => createProfile(),

  ob: el => {
    const i = $("obname"); if (i) state.ob.name = i.value;
    if (+el.dataset.step === 1 && !state.ob.name.trim()) { toast("Vul eerst je naam in", "info"); return; }
    state.ob.step = +el.dataset.step; render();
  },
  obav: el => { state.ob.avatar = el.dataset.id; render(); },
  obdone: el => {
    D.name = state.ob.name.trim().slice(0, 20); D.avatar = state.ob.avatar;
    D.diff = +el.dataset.v; D.catDiff = {};
    D.onboarded = true; addCoins(50); save();
    sfx.unlock(); sfx.win(); confetti();
    toast("Je krijgt 50 munten om mee te beginnen!", "coin");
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
    if (!confirm("De voortgang van dit profiel vervangen door deze back-up?")) return;
    if (!importData(obj)) toast("Dit is geen geldige back-up", "bad");
  } catch (err) { toast("Dit bestand kon niet gelezen worden", "bad"); }
});
window.addEventListener("hashchange", () => { if (D.onboarded && location.hash.startsWith("#t=")) { importFromHash(); render(); } });
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);

/* ================= opstarten ================= */
initQuiz(res => {
  state.lastResult = res;
  go("result", res);
  if (res.party) setTimeout(() => { confetti(); sfx.win(); }, 250);
});
applyTheme();
state.ob.name = D.name; state.ob.avatar = D.avatar;
const frozen = applyFreezes();
if (frozen) setTimeout(() => toast(`Je reeksbeschermer heeft je reeks gered (${frozen} ${frozen === 1 ? "dag" : "dagen"})`, "good"), 600);
if (!D.onboarded) state.screen = "onboard";
else importFromHash();
render();

if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => {});
