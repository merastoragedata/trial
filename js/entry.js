// "Add test results": a careful entry form that writes straight to the Google Sheet.
// One test, one bay / unit, its sister elements side by side (R, Y, B phases; HV, IV, LV bushings; top and
// bottom oil samples), one row per reading as in the sheet. Every reading is checked as it is typed (number,
// plausible range, jump from the last test), and the calculated columns are worked out live exactly as the
// sheet does: corrected tan δ (temperature factor from the sheet's own table), tan δ rise, change in C,
// CRM millivolts, DGA TDCG; with the circular's colour and the next due date.
import { DB, TESTS, KEY, fmt, fmtDate, unitName, isTF } from './data.js?v=20270101.1629';
import { COLS, cellSev, fullName, model } from './results.js?v=20270101.1629';
import { dueFrom } from './rules.js?v=20270101.1629';
import { makeK } from './edit.js?v=20270101.1629';
import { esc, $, $$, modal } from './ui.js?v=20270101.1629';
import { LIVE, onLive, signIn, signOut, canEnter, saveResults, outbox, syncNow, setOwnServiceUrl } from './live.js?v=20270101.1629';
import { sessionOf } from './sheetparse.js?v=20270101.1629';
import { phase } from './ui.js?v=20270101.1629';
import { detailChips, wireDetailChips, detailsOf, onMeta } from './eqdetails.js?v=20270101.1629';
import { cbNameplateSection, ctNameplateSection, nameplateSection, plateBlock, genericPlate, wireNameplates } from './nameplate.js?v=20270101.1629';

const RANGE = {   // [hard min, hard max, usual min, usual max]
  C: [1, 200000, 50, 60000], tand: [0, 10, 0.05, 1.5], U: [0.5, 12, 2, 10.5], I: [0, 1e7, 0, 1e6], phi: [45, 90.5, 85, 90.2], P: [0, 1e7, 0, 1e6], F: [40, 60, 49, 51], temp: [0, 80, 10, 60],
  R: [1, 5000, 20, 300], open1: [5, 200, 10, 60], co1: [5, 400, 20, 200], close: [10, 400, 30, 150], open2: [5, 200, 10, 60], co2: [5, 400, 20, 200],
  Ith: [0, 10000, 0, 300], Icorr: [0, 10000, 0, 150], Itotal: [0, 100000, 0, 5000], IRt: [0, 1e8, 0, 1e7], IRm: [0, 1e8, 0, 1e7], IRb: [0, 1e8, 0, 1e7], IRtot: [0, 1e8, 0, 1e7],
  H2: [0, 1e5, 0, 100], CH4: [0, 1e5, 0, 120], CO: [0, 1e5, 0, 350], CO2: [0, 1e6, 0, 2500], C2H4: [0, 1e5, 0, 50], C2H6: [0, 1e5, 0, 65], C2H2: [0, 1e5, 0, 1], O2: [0, 1e6, 0, 40000], N2: [0, 1e6, 0, 90000],
  TGC: [0, 100, 0, 15], BDV: [0, 150, 50, 100], H2O: [0, 500, 0, 20], acidity: [0, 2, 0, 0.1], DDF: [0, 2, 0, 0.1], resistivity: [0, 1e6, 1, 1e5],
};
const CALC = { ct: ['tand20', 'dTand', 'dC'], bushing: ['tand20', 'dTand', 'dC'], winding: ['tand20', 'dTand', 'dC'], cb_crm: ['mV'], dga: ['TDCG'], cb_timing: [], sf6: [], la: [] };
const MODES = ['UST', 'GST', 'GSTg'];
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const seasonOf = (d) => { const m = +d.slice(5, 7); return m >= 3 && m <= 6 ? 'Pre Monsoon' : 'Post Monsoon'; };
const num = (s) => { s = String(s ?? '').trim().replace(/,/g, ''); if (!s) return null; const n = Number(s); return Number.isFinite(n) ? n : NaN; };

// ------------------------------------------------------------------ header chip: live link + sign-in
export function mountLiveChip() {
  let chip = $('#liveChip');
  if (!chip) { chip = document.createElement('button'); chip.id = 'liveChip'; chip.className = 'live-chip'; $('#themeBtn').before(chip); chip.onclick = openLivePanel; }
  const st = LIVE.state, q = outbox().length;
  chip.dataset.st = st;
  chip.innerHTML = `<span class="ld"></span><span class="lt">${st === 'live' ? 'Live · sheet' : st === 'connecting' ? 'Connecting…' : st === 'offline' ? 'Offline' : 'Saved copy'}${q ? ` · ${q} waiting` : ''}</span>${LIVE.user ? `<span class="lu">${esc(LIVE.user.name)}</span>` : ''}`;
  chip.title = st === 'live' ? `Linked to the Google Sheet · checked ${LIVE.at ? LIVE.at.toLocaleTimeString() : ''}` : st === 'off' ? 'The data service is not connected yet: showing the last saved copy of the sheet' : LIVE.err || '';
}
export function openLivePanel() {
  const st = LIVE.state;
  modal('Google Sheet link', `<div class="lp">
    <div class="lp-row"><span class="ld big" data-st="${st}"></span><div><b>${st === 'live' ? 'Live: the portal shows the sheet as it is now' : st === 'connecting' ? 'Connecting to the sheet…' : st === 'offline' ? 'The sheet cannot be reached just now' : 'Not connected: showing the last saved copy'}</b>
      <div class="dim">${LIVE.at ? 'Last checked ' + LIVE.at.toLocaleTimeString() + ' · checked every 15 seconds' : ''}${LIVE.err ? ' · ' + esc(LIVE.err) : ''}</div></div></div>
    ${outbox().length ? `<div class="callout warn">${outbox().length} result(s) saved in this browser are waiting to go to the sheet. They are sent automatically.</div>` : ''}
    <div class="lp-sec">${LIVE.user ? `<p>Signed in as <b>${esc(LIVE.user.name)}</b> · ${esc(LIVE.user.role)}${LIVE.user.role === 'Viewer' ? ' (view only)' : ''}</p><button class="btn" id="lpOut">Sign out</button>`
      : `<p>Sign in with your <b>EPM user ID and password</b> to add test results.</p>${signInForm()}`}</div>
    <div class="lp-sec"><button class="btn" id="lpSync">Check the sheet now</button></div>
    ${LIVE.user?.role === 'Admin' || st === 'off' ? `<details class="lp-adv"><summary>Data service link (admin)</summary><p class="dim">Normally read from the database. Paste a link here only to try a new deployment in this browser.</p><input class="inp" id="lpUrl" placeholder="https://script.google.com/macros/s/…/exec"><button class="btn sm mt" id="lpSet">Use in this browser</button></details>` : ''}
  </div>`, (bg) => {
    wireSignIn(bg, () => { bg.remove(); });
    const o = $('#lpOut', bg); if (o) o.onclick = () => { signOut(); bg.remove(); };
    $('#lpSync', bg).onclick = async () => { $('#lpSync', bg).textContent = 'Checking…'; await syncNow(); bg.remove(); };
    const s = $('#lpSet', bg); if (s) s.onclick = () => { setOwnServiceUrl($('#lpUrl', bg).value); location.reload(); };
  });
}
/** Opened from Lines with ?signin=1: ask for the login unless this browser already has one. */
export function askSignIn() {
  const u = new URL(location.href); if (!u.searchParams.has('signin')) return;
  u.searchParams.delete('signin'); history.replaceState(null, '', u);
  let open = false;
  const ask = () => { if (LIVE.user || open) return; open = true; modal('Sign in to the Diagnostic Portal', `<div class="lp"><div class="lp-sec"><p>Sign in with your <b>EPM user ID and password</b>.</p>${signInForm()}</div></div>`, (bg) => { wireSignIn(bg, () => { bg.remove(); }); const i = $('input[name=u]', bg); if (i) i.focus(); }); };
  ask(); onLive((w) => { if (w === 'expired') ask(); });
}
const signInForm = () => `<form class="si" autocomplete="on"><label>User ID<input class="inp" name="u" autocomplete="username" required></label><label>Password<input class="inp" name="p" type="password" autocomplete="current-password" required></label>
  <label class="chk"><input type="checkbox" name="r" checked> Remember me on this device (30 days)</label><div class="si-err"></div><button class="btn pri" type="submit">Sign in</button></form>`;
function wireSignIn(root, done) {
  const f = $('form.si', root); if (!f) return;
  f.onsubmit = async (e) => { e.preventDefault(); const b = $('button', f), er = $('.si-err', f); b.disabled = true; b.textContent = 'Signing in…'; er.textContent = '';
    try { await signIn(f.u.value, f.p.value, f.r.checked); done && done(); } catch (x) { er.textContent = x.message; b.disabled = false; b.textContent = 'Sign in'; } };
}

// ------------------------------------------------------------------ the entry page
export function entryHref(t, u, sub) { return `#/add?t=${t}&u=${encodeURIComponent(u)}${sub ? '&sub=' + encodeURIComponent(sub) : ''}`; }

function sisters(t, u, sub) {
  const M = model(t), U = M.units.find(x => x.u === u); if (!U) return [];
  let es = U.es;
  if (sub && isTF(u) && ['bushing', 'winding', 'dga'].includes(t)) { const ph = sub.split('|')[0]; es = es.filter(e => e.sub.split('|')[0] === ph); }
  return es;
}
function elemInfo(t, e) {
  const last = e.rows.at(-1) || {}, [a, b] = e.sub.split('|');
  const ph = /^[RYBN]$/.test(a) ? a : (last.ph || '-');
  const pos = t === 'bushing' ? (b ?? last.pos ?? '') : t === 'dga' ? (b === 'OLTC' ? 'OLTC' : 'Top') : (last.pos || '');
  return { ph, pos, acting: t === 'winding' ? (b || last.acting) : undefined, mode: last.mode || 'UST' };
}

export function entryPage(mount, q, heroHead, setCrumbs) {
  const t = TESTS[q.get('t')] ? q.get('t') : 'ct';
  const units = model(t).units.map(U => U.u);
  const u = units.includes(q.get('u')) ? q.get('u') : units[0];
  const sub = q.get('sub') || '';
  setCrumbs([['Test results', '#/test/' + t], [TESTS[t].name, '#/test/' + t], ['Add test results']]);
  const es = sisters(t, u, sub), K = makeK(DB.site.tempCorrection);
  const cols = COLS[t].filter(c => !c.f && !c.txt), calc = CALC[t];
  const DK = `ehv-draft-v2|${t}|${u}`;
  const saved = (() => { try { return JSON.parse(localStorage.getItem(DK)); } catch { return null; } })();
  const S = { t, u, date: today(), mode: 'UST', season: seasonOf(today()), sel: new Set(es.filter(e => !sub || e.sub === sub || !isTF(u) || ['bushing', 'winding', 'dga'].includes(t)).map(e => e.sub)), vals: {}, rem: {}, at: {}, did: {}, st: {}, msg: {} };
  if (sub && !isTF(u) && ['ct', 'cb_crm', 'cb_timing', 'sf6', 'la'].includes(t)) es.forEach(e => S.sel.add(e.sub));
  if (S.sel.size === 0) es.forEach(e => S.sel.add(e.sub));
  if (saved) { Object.assign(S, { date: saved.date || S.date, mode: saved.mode || S.mode, season: saved.season || S.season, vals: saved.vals || {}, rem: saved.rem || {}, at: saved.at || {}, did: saved.did || {} }); if (saved.sel?.length) S.sel = new Set(saved.sel.filter(x => es.some(e => e.sub === x))); for (const k in S.at) S.st[k] = 'sheet'; }
  const lastDone = Object.fromEntries(es.map(e => [e.sub, e.done.filter(r => (r.tv || 10) === 10).at(-1) || null]));
  const phOf = (e) => elemInfo(t, e).ph, nm = (e) => fullName(t, u, e.sub, true) || 'Unit';

  mount.innerHTML = heroHead('Data entry · saved as you type', 'Add test results',
    `${esc(TESTS[t].name)} · ${esc(unitName(u))}. Every value is saved on this device the moment you type it, and each element goes to the Google Sheet by itself once its readings are complete. Later corrections update the same row.`)
    + `<div class="ent2">
    <div class="e2-bar"><div class="e2-bt"><b>${esc(TESTS[t].short || TESTS[t].name)}</b><span>${esc(unitName(u))}</span></div><span class="e2-sv" id="e2Sv"></span><button class="btn sm" id="e2New" title="Clear this draft and start again">New entry</button></div>
    <section class="card e2-s"><div class="ent-h"><span class="ent-n">1</span><b>What and when</b></div>
      <div class="ent-grid">
        <label>Test<select class="inp" id="enT">${Object.values(TESTS).map(T => `<option value="${T.key}" ${T.key === t ? 'selected' : ''}>${esc(T.name)}</option>`).join('')}</select></label>
        <label>${isTF(u) ? 'Equipment' : 'Bay'}<select class="inp" id="enU">${units.map(x => `<option value="${esc(x)}" ${x === u ? 'selected' : ''}>${esc(unitName(x))}</option>`).join('')}</select></label>
        <label>Date of test<input class="inp" type="date" id="enD" value="${S.date}" max="${today()}"></label>
        <label>Financial year<input class="inp" id="enS" value="${sessionOf(S.date)}" readonly tabindex="-1"></label>
        ${t === 'la' ? `<label>Season<select class="inp" id="enSe">${['Pre Monsoon', 'Post Monsoon'].map(s => `<option ${s === S.season ? 'selected' : ''}>${s}</option>`).join('')}</select></label>` : ''}
        ${['ct', 'bushing'].includes(t) ? `<label>Mode<select class="inp" id="enM">${MODES.map(m => `<option ${m === S.mode ? 'selected' : ''}>${m}</option>`).join('')}</select></label>` : ''}
      </div>
      ${['ct', 'bushing', 'winding'].includes(t) ? `<div class="ent-note">Test voltage <b>10 kV</b>. Corrected tan δ uses the sheet's own temperature-correction table.</div>` : ''}
      <div class="ent-els"><span class="dim">Tested on this day</span>${es.map(e => `<label class="el-chip ph-${phOf(e)} ${S.sel.has(e.sub) ? 'on' : ''}"><input type="checkbox" value="${esc(e.sub)}" ${S.sel.has(e.sub) ? 'checked' : ''}>${esc(nm(e))}</label>`).join('')}</div>
    </section>
    <div id="enAuth"></div>
    <div class="e2-cards" id="e2Cards"></div>
    <section class="card e2-s"><div class="ent-h"><span class="ent-n">3</span><b>Nameplate</b><span class="dim">change the details above in each card · upload a photo or PDF of the plate here</span></div><div id="e2Np"></div></section>
  </div>`;

  const sel = () => es.filter(e => S.sel.has(e.sub));
  const saveDraft = () => { try { localStorage.setItem(DK, JSON.stringify({ date: S.date, mode: S.mode, season: S.season, sel: [...S.sel], vals: S.vals, rem: S.rem, at: S.at, did: S.did, time: new Date().toISOString() })); } catch { } S.lastDev = new Date(); drawBar(); };
  const calcFor = (e) => {
    const v = {}; for (const c of cols) { const x = num(S.vals[e.sub]?.[c.k]); v[c.k] = Number.isNaN(x) ? null : x; }
    const p = lastDone[e.sub]?.v || {}, out = {};
    if (calc.includes('tand20') && v.tand != null && v.temp != null) { try { out.tand20 = v.tand / K(v.temp); } catch { out.tand20 = null; out.kErr = `No correction factor for ${v.temp} °C in the sheet`; } }
    if (calc.includes('dTand') && out.tand20 != null && p.tand20 != null) out.dTand = out.tand20 - p.tand20;
    if (calc.includes('dC') && v.C != null && p.C) out.dC = (v.C - p.C) / p.C * 100;
    if (calc.includes('mV') && v.R != null && v.I != null) out.mV = v.R * v.I / 1000;
    if (calc.includes('TDCG') && ['H2', 'CH4', 'CO', 'C2H4', 'C2H6', 'C2H2'].every(k => v[k] != null)) out.TDCG = ['H2', 'CH4', 'CO', 'C2H4', 'C2H6', 'C2H2'].reduce((a, k) => a + v[k], 0);
    return { v, out };
  };
  const checkCell = (e, k, raw) => {
    if (raw === '' || raw == null) return null;
    const x = num(raw); if (Number.isNaN(x)) return ['err', 'Not a number'];
    const R = RANGE[k]; if (R && (x < R[0] || x > R[1])) return ['err', `Outside ${R[0]} – ${R[1]}`];
    const p = lastDone[e.sub]?.v?.[k];
    if (p != null && p !== 0 && !['temp', 'F', 'U', 'phi'].includes(k) && Math.abs((x - p) / p) > 0.3 && Math.abs(x - p) > (R ? (R[3] - R[2]) * 0.02 : 0)) return ['warn', `${x > p ? '+' : '−'}${fmt(Math.abs((x - p) / p * 100), 0)} % from the last test — re-check`];
    if (R && (x < R[2] || x > R[3])) return ['warn', `Unusual (typical ${R[2]} – ${R[3]})`];
    return null;
  };
  const sevOf = (e, k, x) => x == null ? '' : cellSev(t, k, x, { unit: u, pos: elemInfo(t, e).pos });
  const entryOf = (e) => { const { v } = calcFor(e), info = elemInfo(t, e), vv = {}; for (const k in v) if (v[k] != null) vv[k] = v[k];
    return { test: t, unit: u, ph: info.ph, pos: info.pos, acting: info.acting, mode: t === 'ct' || t === 'bushing' ? S.mode : info.mode, season: t === 'la' ? S.season : undefined, date: S.date, v: vv, rem: (S.rem[e.sub] || '').trim(), did: (S.did[e.sub] ||= `${t}|${u}|${e.sub}|${Date.now().toString(36)}`), ...(S.at[e.sub] ? { at: S.at[e.sub] } : {}) }; };
  const why = (e) => {   // what still stops this element from going to the sheet ('' = ready)
    if (!S.date || S.date > today()) return 'Date of test is missing or in the future.';
    for (const c of cols) { const ck = checkCell(e, c.k, S.vals[e.sub]?.[c.k]); if (ck && ck[0] === 'err') return `${c.label.replace(/<[^>]+>/g, '')}: ${ck[1]}`; }
    const x = entryOf(e);
    if (!Object.keys(x.v).length && !x.rem) return 'No reading yet.';
    if (!KEY[t].some(k => x.v[k] != null) && !x.rem) return `Main reading (${KEY[t].join(' / ')}) is empty — add it, or a remark saying why.`;
    if (['ct', 'bushing', 'winding'].includes(t) && x.v.tand != null && x.v.temp == null) return 'Temperature is needed for corrected tan δ.';
    if (!S.at[e.sub] && e.rows.some(r => r.date === S.date && (r.tv || 10) === 10)) return `A test on ${fmtDate(S.date)} is already in the sheet.`;
    return '';
  };

  // ---------------------------------------------------------------- per-element autosave to the sheet
  const timers = {}, busy = {}, again = {};
  const schedule = (e, ms = 1200) => { clearTimeout(timers[e.sub]); timers[e.sub] = setTimeout(() => send(e), ms); };
  async function send(e) {
    const w = why(e);
    if (w) { S.st[e.sub] = S.at[e.sub] ? 'changed' : 'draft'; S.msg[e.sub] = w; return paint(e); }
    if (!canEnter()) { S.st[e.sub] = 'signin'; S.msg[e.sub] = ''; paint(e); return drawAuth(); }
    if (busy[e.sub]) { again[e.sub] = true; return; }
    busy[e.sub] = true; S.st[e.sub] = 'saving'; paint(e);
    try {
      const r = await saveResults([entryOf(e)]);
      if (r.queued) { S.st[e.sub] = 'queued'; S.msg[e.sub] = 'No connection: kept on this device, sent automatically later.'; }
      else if (r.saved?.[0]) { const s = r.saved[0]; S.at[e.sub] = { tab: s.tab, row: s.row }; S.st[e.sub] = 'sheet'; S.msg[e.sub] = `${s.updated ? 'Updated' : 'Saved'} · row ${s.src}${s.due ? ` · next due ${fmtDate(s.due)}` : ''}`; S.lastSheet = new Date(); saveDraft(); }
      else { S.st[e.sub] = 'error'; S.msg[e.sub] = (r.failed || []).map(f => f.error).join(' · ') || r.error || 'Not saved.'; if (/moved/i.test(S.msg[e.sub])) delete S.at[e.sub]; }
    } catch (x) { S.st[e.sub] = 'error'; S.msg[e.sub] = x.message; }
    busy[e.sub] = false; paint(e); drawBar();
    if (again[e.sub]) { again[e.sub] = false; send(e); }
  }
  const ST = { draft: ['Draft', 'on this device'], changed: ['Changed', 'on this device · updates the sheet when complete'], saving: ['Saving…', 'to the sheet'], sheet: ['In the sheet', ''], queued: ['Waiting', 'no connection'], error: ['Not saved', ''], signin: ['Sign in', 'to send to the sheet'] };
  function paint(e) {
    const card = mount.querySelector(`.e2-card[data-e="${CSS.escape(e.sub)}"]`); if (!card) return;
    const st = S.st[e.sub] || 'draft', [a, b] = ST[st];
    const el = card.querySelector('.e2-st'); el.dataset.st = st; el.innerHTML = `<b>${a}</b><span>${esc(S.msg[e.sub] || b)}</span>`;
  }
  function drawBar() {
    const sts = sel().map(e => S.st[e.sub] || 'draft'), n = sts.filter(s => s === 'sheet').length, bar = $('#e2Sv', mount); if (!bar) return;
    bar.innerHTML = `<span class="e2-dot d-dev"></span>${S.lastDev ? `Saved on this device ${S.lastDev.toLocaleTimeString()}` : 'Nothing typed yet'}<span class="sep">·</span><span class="e2-dot ${n ? 'd-sh' : 'd-no'}"></span>${n}/${sts.length} in the sheet${S.lastSheet ? ' · ' + S.lastSheet.toLocaleTimeString() : ''}${outbox().length ? ` · ${outbox().length} waiting` : ''}`;
  }

  // ---------------------------------------------------------------- cards
  function drawCards() {
    const E = sel(), box = $('#e2Cards', mount);
    if (!E.length) { box.innerHTML = '<div class="card e2-s dim">Tick at least one element above.</div>'; return; }
    const seen = new Set();
    box.innerHTML = `<div class="ent-h e2-ch"><span class="ent-n">2</span><b>Readings</b><span class="dim">grey figure under each box = the last test${E.length > 1 ? ' · → copies a value to the other cards' : ''}</span></div>` + E.map((e, i) => {
      const ph = phOf(e), L = lastDone[e.sub];
      return `<article class="e2-card ph-${ph}" data-e="${esc(e.sub)}">
        <header class="e2-h">${/^[RYB]$/.test(ph) ? phase(ph) : ''}<div class="e2-hn"><b>${esc(nm(e))}</b><span>${L ? 'last test ' + fmtDate(L.date) : 'first test'}</span></div><div class="e2-st"></div></header>
        <div class="e2-det">${(() => { const D = detailsOf(t, u, e.sub); if (seen.has(D.key)) return `<span class="dim e2-same">Same ${esc(D.label.toLowerCase())}: details on the first card</span>`; seen.add(D.key); return detailChips(t, u, e.sub, { compact: true }); })()}</div>
        <div class="e2-rows">${cols.map(c => { const raw = S.vals[e.sub]?.[c.k] ?? '', p = L?.v?.[c.k];
          return `<div class="e2-r"><label class="e2-l" for="i-${i}-${c.k}">${c.h || c.label}</label><div class="e2-in"><input id="i-${i}-${c.k}" class="inp num" inputmode="decimal" autocomplete="off" data-e="${esc(e.sub)}" data-k="${c.k}" value="${esc(raw)}">${E.length > 1 && i === 0 ? `<button class="ent-fill" data-fill="${c.k}" title="Copy to the other cards" aria-label="Copy to the other cards">→</button>` : ''}</div><div class="ent-last">${p != null ? 'last ' + fmt(p, c.dp) : ''}</div><div class="e2-ck"></div></div>`; }).join('')}</div>
        ${calc.length ? `<div class="e2-calc">${calc.map(k => { const c = COLS[t].find(x => x.k === k); return `<div class="e2-cv" data-c="${k}"><span>${c.h || c.label}</span><b></b></div>`; }).join('')}</div>` : ''}
        <label class="e2-rem"><span>Remarks</span><input class="inp" data-rem="${esc(e.sub)}" value="${esc(S.rem[e.sub] || '')}" placeholder="optional"></label>
      </article>`; }).join('');
    $$('input[data-k]', box).forEach(inp => {
      inp.oninput = () => { (S.vals[inp.dataset.e] ||= {})[inp.dataset.k] = inp.value; saveDraft(); live(inp.dataset.e); schedule(es.find(x => x.sub === inp.dataset.e)); };
      inp.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); const all = $$('input[data-k], input[data-rem]', mount), j = all.indexOf(inp); all[j + 1]?.focus(); } };
      inp.onblur = () => schedule(es.find(x => x.sub === inp.dataset.e), 150);
    });
    $$('input[data-rem]', box).forEach(inp => { inp.oninput = () => { S.rem[inp.dataset.rem] = inp.value; saveDraft(); schedule(es.find(x => x.sub === inp.dataset.rem), 1500); }; });
    $$('[data-fill]', box).forEach(b => b.onclick = () => { const k = b.dataset.fill, v = S.vals[E[0].sub]?.[k]; if (v == null || v === '') return; E.forEach(e => { (S.vals[e.sub] ||= {})[k] = v; const x = box.querySelector(`input[data-e="${CSS.escape(e.sub)}"][data-k="${k}"]`); if (x) x.value = v; live(e.sub); schedule(e); }); saveDraft(); });
    wireDetailChips(box, () => { drawCards(); drawNp(); });
    E.forEach(e => { live(e.sub); paint(e); });
  }
  function live(subId) {   // checks, colours and calculated values of one card, without redrawing it
    const e = es.find(x => x.sub === subId), card = mount.querySelector(`.e2-card[data-e="${CSS.escape(subId)}"]`); if (!e || !card) return;
    const { v, out } = calcFor(e);
    $$('input[data-k]', card).forEach(inp => { const k = inp.dataset.k, ck = checkCell(e, k, inp.value), sv = ck?.[0] === 'err' ? '' : sevOf(e, k, v[k]);
      inp.classList.toggle('is-err', ck?.[0] === 'err'); inp.classList.toggle('is-warn', ck?.[0] === 'warn');
      ['ok', 'watch', 'alert', 'critical'].forEach(s => inp.classList.toggle('c-' + s, sv === s));
      inp.closest('.e2-r').querySelector('.e2-ck').innerHTML = ck ? `<span class="ck-${ck[0]}">${esc(ck[1])}</span>` : ''; });
    $$('[data-c]', card).forEach(d => { const k = d.dataset.c, c = COLS[t].find(x => x.k === k), x = out[k], sv = sevOf(e, k, x);
      d.className = 'e2-cv' + (sv ? ' c-' + sv : ''); d.querySelector('b').innerHTML = x != null ? fmt(x, c.dp) + (k === 'dC' ? ' %' : '') : `<span class="dim">${out.kErr && k === 'tand20' ? esc(out.kErr) : '—'}</span>`; });
  }
  function drawNp() {
    const keys = new Map(); sel().forEach(e => { const ph = phOf(e);
      let k, h;
      if (['cb_crm', 'cb_timing', 'sf6'].includes(t)) { k = 'cb'; h = () => cbNameplateSection(u, { open: true }); }
      else if (t === 'ct') { k = 'ct'; h = () => ctNameplateSection(u, null, { open: true }); }
      else if (isTF(u)) { k = 'tf' + ph; h = () => nameplateSection(u, /^[RYB]$/.test(ph) ? ph : null, { open: false }); }
      else { k = 'g' + ph; const D = detailsOf(t, u, e.sub); h = () => plateBlock(D.key, `Nameplate · ${unitName(u)} · ${D.label}`, 'made from the details · upload a photo or PDF', genericPlate(D, TESTS[t].name), [], { open: false }); }
      if (!keys.has(k)) keys.set(k, h); });
    const html = [...keys.values()].map(h => h()).filter(Boolean).join('');
    $('#e2Np', mount).innerHTML = html || '<div class="dim">No nameplate on record for this equipment.</div>';
    wireNameplates($('#e2Np', mount));
  }
  function drawAuth() {
    const auth = $('#enAuth', mount), ak = [LIVE.state === 'off' && !LIVE.url, LIVE.user?.name, LIVE.user?.role].join('|');
    if (auth.dataset.k === ak) return; auth.dataset.k = ak;
    if (LIVE.state === 'off' && !LIVE.url) auth.innerHTML = `<div class="callout warn">The data service is not connected yet: everything you type is kept on this device and is sent to the sheet once it is connected.</div>`;
    else if (!LIVE.user) { auth.innerHTML = `<div class="ent-si card"><b>Sign in to send to the sheet</b> · EPM user ID and password. What you type is already saved on this device.${signInForm()}</div>`; wireSignIn(auth, () => { drawAuth(); sel().forEach(e => schedule(e, 50)); }); }
    else if (!canEnter()) auth.innerHTML = `<div class="callout warn">Signed in as ${esc(LIVE.user.name)} (view only). Ask the EPM admin for operator rights to add results.</div>`;
    else auth.innerHTML = '';
  }

  $('#enT', mount).onchange = (e) => { location.hash = entryHref(e.target.value, ''); };
  $('#enU', mount).onchange = (e) => { location.hash = entryHref(t, e.target.value); };
  $$('.ent-els input', mount).forEach(cb => cb.onchange = () => { cb.checked ? S.sel.add(cb.value) : S.sel.delete(cb.value); cb.parentElement.classList.toggle('on', cb.checked); saveDraft(); drawCards(); drawNp(); drawBar(); });
  const resend = () => sel().forEach(e => { if (S.at[e.sub] || Object.keys(S.vals[e.sub] || {}).length) schedule(e, 400); });
  $('#enD', mount).onchange = (e) => { S.date = e.target.value; $('#enS', mount).value = sessionOf(S.date); if (t === 'la') { S.season = seasonOf(S.date); $('#enSe', mount).value = S.season; } saveDraft(); resend(); };
  const se = $('#enSe', mount); if (se) se.onchange = () => { S.season = se.value; saveDraft(); resend(); };
  const md = $('#enM', mount); if (md) md.onchange = () => { S.mode = md.value; saveDraft(); resend(); };
  $('#e2New', mount).onclick = () => { if (!confirm('Clear this draft and start a new entry? Results already in the sheet stay there.')) return; localStorage.removeItem(DK); location.reload(); };
  const off = onLive((w) => { if (!document.body.contains(mount) || !$('#e2Cards', mount)) { off(); return; } if (w === 'auth' || w === 'expired') { drawAuth(); if (w === 'auth') resend(); } drawBar(); });
  const offM = onMeta(() => { if (!document.body.contains(mount)) { offM(); return; } });
  drawCards(); drawNp(); drawAuth(); drawBar();
  if (saved?.time) { $('#e2Sv', mount).insertAdjacentHTML('afterbegin', `<span class="e2-rest">Draft of ${new Date(saved.time).toLocaleString()} restored · </span>`); }
}
