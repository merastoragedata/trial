// "Add test results": a careful entry form that writes straight to the Google Sheet.
// One test, one bay / unit, its sister elements side by side (R, Y, B phases; HV, IV, LV bushings; top and
// bottom oil samples), one row per reading as in the sheet. Every reading is checked as it is typed (number,
// plausible range, jump from the last test), and the calculated columns are worked out live exactly as the
// sheet does: corrected tan δ (temperature factor from the sheet's own table), tan δ rise, change in C,
// CRM millivolts, DGA TDCG; with the circular's colour and the next due date.
import { DB, TESTS, KEY, fmt, fmtDate, unitName, isTF } from './data.js?v=20261226.1118';
import { COLS, cellSev, fullName, model } from './results.js?v=20261226.1118';
import { dueFrom } from './rules.js?v=20261226.1118';
import { makeK } from './edit.js?v=20261226.1118';
import { esc, $, $$, modal } from './ui.js?v=20261226.1118';
import { LIVE, onLive, signIn, signOut, canEnter, saveResults, outbox, syncNow, setOwnServiceUrl } from './live.js?v=20261226.1118';
import { sessionOf } from './sheetparse.js?v=20261226.1118';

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
  const S = { t, u, date: today(), mode: 'UST', season: seasonOf(today()), sel: new Set(es.filter(e => !sub || e.sub === sub || !isTF(u) || ['bushing', 'winding', 'dga'].includes(t)).map(e => e.sub)), vals: {}, rem: {} };
  if (sub && !isTF(u) && ['ct', 'cb_crm', 'cb_timing', 'sf6', 'la'].includes(t)) es.forEach(e => S.sel.add(e.sub));   // a bay: all three phases are usually tested together
  if (S.sel.size === 0) es.forEach(e => S.sel.add(e.sub));
  const lastDone = Object.fromEntries(es.map(e => [e.sub, e.done.filter(r => (r.tv || 10) === 10).at(-1) || null]));

  mount.innerHTML = heroHead('Data entry · goes straight to the Google Sheet', 'Add test results',
    `${esc(TESTS[t].name)} · ${esc(unitName(u))}. Type the readings as they are on the test sheet. The calculated columns, the colour against the circular and the next due date appear as you type.`)
    + `<div class="ent">
    <div class="card ent-c"><div class="ent-h"><span class="ent-n">1</span><b>What was tested</b></div>
      <div class="ent-grid">
        <label>Test<select class="inp" id="enT">${Object.values(TESTS).map(T => `<option value="${T.key}" ${T.key === t ? 'selected' : ''}>${esc(T.name)}</option>`).join('')}</select></label>
        <label>${isTF(u) ? 'Equipment' : 'Bay'}<select class="inp" id="enU">${units.map(x => `<option value="${esc(x)}" ${x === u ? 'selected' : ''}>${esc(unitName(x))}</option>`).join('')}</select></label>
      </div>
      <div class="ent-els"><span class="dim">Elements tested on this day</span>${es.map(e => `<label class="el-chip ${S.sel.has(e.sub) ? 'on' : ''}"><input type="checkbox" value="${esc(e.sub)}" ${S.sel.has(e.sub) ? 'checked' : ''}>${esc(fullName(t, u, e.sub, true) || 'Unit')}</label>`).join('')}</div>
    </div>
    <div class="card ent-c"><div class="ent-h"><span class="ent-n">2</span><b>When and how</b></div>
      <div class="ent-grid">
        <label>Date of test<input class="inp" type="date" id="enD" value="${S.date}" max="${today()}"></label>
        <label>Financial year<input class="inp" id="enS" value="${sessionOf(S.date)}" readonly tabindex="-1"></label>
        ${t === 'la' ? `<label>Season<select class="inp" id="enSe">${['Pre Monsoon', 'Post Monsoon'].map(s => `<option ${s === S.season ? 'selected' : ''}>${s}</option>`).join('')}</select></label>` : ''}
        ${['ct', 'bushing'].includes(t) ? `<label>Mode<select class="inp" id="enM">${MODES.map(m => `<option>${m}</option>`).join('')}</select></label>` : ''}
        ${['ct', 'bushing', 'winding'].includes(t) ? `<div class="ent-note">Test voltage: <b>10 kV</b> (the voltage every judgement uses). Corrected tan δ uses the sheet's own temperature-correction table.</div>` : ''}
      </div>
    </div>
    <div class="card ent-c"><div class="ent-h"><span class="ent-n">3</span><b>Readings</b><span class="dim">grey line under each box = the last test of that element</span></div>
      <div class="ent-tw" id="enTbl"></div>
    </div>
    <div class="card ent-c"><div class="ent-h"><span class="ent-n">4</span><b>Check and save</b></div>
      <div id="enSum"></div>
      <div id="enAuth"></div>
      <div class="ent-act"><button class="btn pri lg" id="enSave">Save to the Google Sheet</button><a class="btn lg" href="#/test/${t}">Cancel</a></div>
      <div id="enMsg"></div>
    </div></div>`;

  const sel = () => es.filter(e => S.sel.has(e.sub));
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
    if (p != null && p !== 0 && !['temp', 'F', 'U', 'phi'].includes(k) && Math.abs((x - p) / p) > 0.3 && Math.abs(x - p) > (R ? (R[3] - R[2]) * 0.02 : 0)) return ['warn', `${x > p ? '+' : '−'}${fmt(Math.abs((x - p) / p * 100), 0)} % from the last test (${fmt(p, 3)}) — please re-check`];
    if (R && (x < R[2] || x > R[3])) return ['warn', `Unusual value (typical ${R[2]} – ${R[3]})`];
    return null;
  };

  function drawTable() {
    const E = sel();
    if (!E.length) { $('#enTbl', mount).innerHTML = '<div class="dim">Tick at least one element above.</div>'; return drawSum(); }
    const head = `<tr><th class="ent-lab">Reading</th>${E.map(e => `<th>${esc(fullName(t, u, e.sub, true) || 'Unit')}<div class="dim sm">${lastDone[e.sub] ? 'last ' + fmtDate(lastDone[e.sub].date) : 'first test'}</div></th>`).join('')}</tr>`;
    const inRow = (c) => `<tr><td class="ent-lab">${c.label}${E.length > 1 ? `<button class="ent-fill" data-fill="${c.k}" title="Copy the first value to every element">→ all</button>` : ''}</td>${E.map(e => {
      const raw = S.vals[e.sub]?.[c.k] ?? '', ck = checkCell(e, c.k, raw), p = lastDone[e.sub]?.v?.[c.k];
      return `<td><input class="inp num ${ck ? 'is-' + ck[0] : ''}" inputmode="decimal" autocomplete="off" data-e="${esc(e.sub)}" data-k="${c.k}" value="${esc(raw)}" ${ck ? `title="${esc(ck[1])}"` : ''}><div class="ent-last">${p != null ? fmt(p, c.dp) : '—'}${ck ? `<span class="ck-${ck[0]}">${esc(ck[1])}</span>` : ''}</div></td>`; }).join('')}</tr>`;
    const calcRow = (k) => { const c = COLS[t].find(x => x.k === k); return `<tr class="ent-calc"><td class="ent-lab">${c.label}<span class="tag calc">calculated</span></td>${E.map(e => { const { out } = calcFor(e), x = out[k], sv = x != null ? cellSev(t, k, x, { unit: u, pos: elemInfo(t, e).pos }) : '';
      return `<td class="r ${sv ? 'c-' + sv : ''}" data-c="${k}" data-e="${esc(e.sub)}">${calcTxt(out, k, c)}</td>`; }).join('')}</tr>`; };
    const remRow = `<tr><td class="ent-lab">Remarks</td>${E.map(e => `<td><input class="inp" data-rem="${esc(e.sub)}" value="${esc(S.rem[e.sub] || '')}" placeholder="optional"></td>`).join('')}</tr>`;
    $('#enTbl', mount).innerHTML = `<table class="t ent-t"><thead>${head}</thead><tbody>${cols.map(inRow).join('')}${calc.map(calcRow).join('')}${remRow}</tbody></table>`;
    $$('input[data-k]', mount).forEach(inp => {
      inp.oninput = () => { (S.vals[inp.dataset.e] ||= {})[inp.dataset.k] = inp.value; dyn(); };
      inp.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); const all = $$('input[data-k], input[data-rem]', mount), i = all.indexOf(inp); (all[i + 1] || $('#enSave', mount)).focus(); } };
    });
    $$('input[data-rem]', mount).forEach(inp => inp.oninput = () => { S.rem[inp.dataset.rem] = inp.value; });
    $$('[data-fill]', mount).forEach(b => b.onclick = () => { const k = b.dataset.fill, v = S.vals[E[0].sub]?.[k]; if (v == null || v === '') return; E.forEach(e => (S.vals[e.sub] ||= {})[k] = v); drawTable(); });
    dyn();
  }
  const calcTxt = (out, k, c) => out[k] != null ? fmt(out[k], c.dp) : `<span class="dim">${out.kErr && k === 'tand20' ? esc(out.kErr) : '—'}</span>`;
  // live update while typing: the box's check, the calculated rows and the summary (no redraw, focus stays)
  function dyn() {
    const byE = Object.fromEntries(sel().map(e => [e.sub, e]));
    $$('input[data-k]', mount).forEach(inp => {
      const e = byE[inp.dataset.e]; if (!e) return; const k = inp.dataset.k, ck = checkCell(e, k, inp.value), c = cols.find(x => x.k === k), p = lastDone[e.sub]?.v?.[k];
      inp.classList.toggle('is-err', ck?.[0] === 'err'); inp.classList.toggle('is-warn', ck?.[0] === 'warn'); inp.title = ck ? ck[1] : '';
      inp.nextElementSibling.innerHTML = `${p != null ? fmt(p, c.dp) : '—'}${ck ? `<span class="ck-${ck[0]}">${esc(ck[1])}</span>` : ''}`;
    });
    $$('td[data-c]', mount).forEach(td => {
      const e = byE[td.dataset.e]; if (!e) return; const k = td.dataset.c, c = COLS[t].find(x => x.k === k), { out } = calcFor(e);
      const sv = out[k] != null ? cellSev(t, k, out[k], { unit: u, pos: elemInfo(t, e).pos }) : '';
      td.className = 'r' + (sv ? ' c-' + sv : ''); td.innerHTML = calcTxt(out, k, c);
    });
    drawSum();
  }
  function entries() {
    return sel().map(e => {
      const { v } = calcFor(e), info = elemInfo(t, e), vv = {}; for (const k in v) if (v[k] != null) vv[k] = v[k];
      return { test: t, unit: u, ph: info.ph, pos: info.pos, acting: info.acting, mode: t === 'ct' || t === 'bushing' ? S.mode : info.mode, season: t === 'la' ? S.season : undefined, date: S.date, v: vv, rem: (S.rem[e.sub] || '').trim(), _e: e };
    }).filter(x => Object.keys(x.v).length || x.rem);
  }
  function problems() {
    const P = [];
    if (!S.date || S.date > today()) P.push('Enter a date of test that is not in the future.');
    for (const e of sel()) for (const c of cols) { const ck = checkCell(e, c.k, S.vals[e.sub]?.[c.k]); if (ck && ck[0] === 'err') P.push(`${fullName(t, u, e.sub, true) || 'Unit'} · ${c.label.replace(/<[^>]+>/g, '')}: ${ck[1]}`); }
    const en = entries();
    if (!en.length) P.push('Type at least one reading.');
    for (const x of en) {
      if (!KEY[t].some(k => x.v[k] != null) && !x.rem) P.push(`${fullName(t, u, x._e.sub, true) || 'Unit'}: the main reading (${KEY[t].join(' / ')}) is empty — add it or a remark saying why.`);
      if (['ct', 'bushing', 'winding'].includes(t) && x.v.tand != null && x.v.temp == null) P.push(`${fullName(t, u, x._e.sub, true) || 'Unit'}: temperature is needed for corrected tan δ.`);
      if (x._e.rows.some(r => r.date === S.date && (r.tv || 10) === 10)) P.push(`${fullName(t, u, x._e.sub, true) || 'Unit'}: a test on ${fmtDate(S.date)} is already in the sheet.`);
    }
    return P;
  }
  function drawSum() {
    const en = entries(), P = problems(), warns = $$('.inp.is-warn', mount).length;
    $('#enSum', mount).innerHTML = en.length ? `<table class="t ent-s"><thead><tr><th>Element</th><th>Readings</th><th>Next due date</th></tr></thead><tbody>${en.map(x => `<tr><td>${esc(fullName(t, u, x._e.sub, true) || unitName(u))}</td><td>${Object.keys(x.v).length} value(s)${x.rem ? ' · remark' : ''}</td><td>${t === 'dga' && x.pos === 'OLTC' ? '—' : fmtDate(dueFrom(t, u, S.date).toISOString().slice(0, 10))}</td></tr>`).join('')}</tbody></table>` : '';
    $('#enSum', mount).innerHTML += P.length ? `<div class="callout warn"><b>Before saving:</b><ul>${P.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>` : warns ? `<div class="callout">${warns} value(s) marked amber differ from the usual range or from the last test. Check them against the test sheet; you can still save.</div>` : en.length ? '<div class="callout ok">All readings pass the checks.</div>' : '';
    const auth = $('#enAuth', mount), ak = [LIVE.state === 'off' && !LIVE.url, LIVE.user?.name, LIVE.user?.role].join('|');
    if (auth.dataset.k === ak) { $('#enSave', mount).disabled = !!P.length || !canEnter() || !en.length; return; }
    auth.dataset.k = ak;
    if (LIVE.state === 'off' && !LIVE.url) auth.innerHTML = `<div class="callout warn">The data service is not connected yet, so results cannot be sent to the sheet from here. An admin can connect it (see apps-script/DEPLOY.md).</div>`;
    else if (!LIVE.user) { auth.innerHTML = `<div class="ent-si"><b>Sign in to save</b> · EPM user ID and password${signInForm()}</div>`; wireSignIn(auth, () => drawSum()); }
    else if (!canEnter()) auth.innerHTML = `<div class="callout warn">Signed in as ${esc(LIVE.user.name)} (view only). Ask the EPM admin for operator rights to add results.</div>`;
    else auth.innerHTML = `<div class="dim">Saving as <b>${esc(LIVE.user.name)}</b> · ${esc(LIVE.user.role)}. Every save is logged in the sheet (tab Portal_Log).</div>`;
    $('#enSave', mount).disabled = !!P.length || !canEnter() || !en.length;
  }

  $('#enT', mount).onchange = (e) => { location.hash = entryHref(e.target.value, ''); };
  $('#enU', mount).onchange = (e) => { location.hash = entryHref(t, e.target.value); };
  $$('.ent-els input', mount).forEach(cb => cb.onchange = () => { cb.checked ? S.sel.add(cb.value) : S.sel.delete(cb.value); cb.parentElement.classList.toggle('on', cb.checked); drawTable(); });
  $('#enD', mount).onchange = (e) => { S.date = e.target.value; $('#enS', mount).value = sessionOf(S.date); if (t === 'la') { S.season = seasonOf(S.date); $('#enSe', mount).value = S.season; } dyn(); };
  const se = $('#enSe', mount); if (se) se.onchange = () => { S.season = se.value; };
  const md = $('#enM', mount); if (md) md.onchange = () => { S.mode = md.value; };
  $('#enSave', mount).onclick = async () => {
    const en = entries(); if (problems().length) return drawSum();
    const lines = en.map(x => `${fullName(t, u, x._e.sub, true) || unitName(u)}: ${Object.entries(x.v).map(([k, v]) => `${k} ${v}`).join(', ')}`).join('\n');
    if (!confirm(`Save ${en.length} result(s) of ${fmtDate(S.date)} to the Google Sheet?\n\n${lines}`)) return;
    const b = $('#enSave', mount); b.disabled = true; b.textContent = 'Saving to the sheet…';
    try {
      const r = await saveResults(en.map(({ _e, ...x }) => x));
      if (r.queued) { $('#enMsg', mount).innerHTML = `<div class="callout warn">${esc(r.error)}</div>`; b.textContent = 'Kept in this browser'; return; }
      const ok = (r.saved || []).map(s => `<li>Row <b>${esc(s.src)}</b>${s.due ? ` · next due date in the sheet: <b>${fmtDate(s.due)}</b>` : ''}</li>`).join('');
      $('#enMsg', mount).innerHTML = `<div class="callout ${r.ok ? 'ok' : 'warn'}"><b>${r.ok ? 'Saved to the Google Sheet.' : 'Some results were not saved.'}</b><ul>${ok}${(r.failed || []).map(f => `<li class="c-alert">${esc(f.error)}</li>`).join('')}</ul>
        <div class="ent-act"><a class="btn pri" href="#/test/${t}">See the results</a><a class="btn" href="${entryHref(t, u)}" onclick="setTimeout(()=>location.reload(),0)">Add more for this ${isTF(u) ? 'unit' : 'bay'}</a></div></div>`;
      b.textContent = r.ok ? 'Saved' : 'Save to the Google Sheet'; b.disabled = r.ok;
    } catch (x) { $('#enMsg', mount).innerHTML = `<div class="callout warn">${esc(x.message)}</div>`; b.disabled = false; b.textContent = 'Save to the Google Sheet'; }
  };
  const off = onLive((w) => { if (!document.body.contains(mount) || !$('#enSum', mount)) { off(); return; } if (w === 'auth' || w === 'expired') drawSum(); });
  drawTable();
}
