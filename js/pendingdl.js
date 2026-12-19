// Excel and PDF of the Upcoming / pending tests page, laid out exactly like the page:
// heading and filter summary → one card per test (pending, overdue) → one section per test with
// the same table: Bay / unit · element · last tested · last result (key values) · next due · days.
import { DB, TESTS, fmt, fmtDate, unitName, bayTitle, isTF } from './data.js?v=20261219.1549';
import { oltcHeld, oltcRemark } from './rules.js?v=20261219.1549';
import { fullName, cellSev, NOUN } from './results.js?v=20261219.1549';
import { KEYV } from './pages.js?v=20261219.1549';
import { newPdf } from './downloads.js?v=20261219.1549';
import { loadXlsx, autoTable } from './vendor.js?v=20261219.1549';

const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const days = (d) => Math.round((d - DB.today) / 864e5);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const subOf = (u) => isTF(u) ? (DB.site.units[u]?.rating || '') : bayTitle(u);
const hasPh = (t, xs) => xs.some(x => x.e.L?.ph && x.e.L.ph !== '-');
/** key-value columns actually present in this test's list (same rule as the page grid) */
const keysOf = (t, L) => KEYV[t].filter(([k]) => L.some(x => x.e.L?.v?.[k] != null));
const dueStr = (t, x) => oltcHeld(t, x.e.sub) ? 'Not scheduled' : x.due ? fmtDate(x.due) : '—';
const daysStr = (t, x) => oltcHeld(t, x.e.sub) ? 'no date — see remark above' : !x.due ? '—' : x.due < DB.today ? `${-days(x.due)} d overdue` : `in ${days(x.due)} d`;
const secLine = (S) => `${S.L.length} ${NOUN[S.t][S.L.length === 1 ? 0 : 1]} in ${S.byU.size} ${S.byU.size === 1 ? 'bay / unit' : 'bays / units'} · ${S.od} overdue`;
const sumLine = (P) => `${P.all.length} pending up to ${fmtDate(P.horizon)} · ${P.od} overdue · ${P.all.filter(x => x.due && x.due >= P.today).length} falling due${P.all.some(x => !x.due) ? ` · ${P.all.filter(x => !x.due).length} OLTC not scheduled` : ''}`;
const fname = (P, ext) => `Karjat_Pending_Tests_${P.tSel === 'all' ? 'All' : TESTS[P.tSel].short.replace(/[^\w]+/g, '_')}_upto_${iso(P.horizon)}.${ext}`;

// ------------------------------------------------------------------ PDF
const BRAND = [11, 83, 148], INK = [25, 32, 44], DIM = [100, 110, 125], LINE = [190, 200, 212];
const SEV = { watch: [255, 243, 205], alert: [254, 226, 200], critical: [253, 215, 215] };
const RED = [185, 28, 28], RED_BG = [253, 226, 226], YEL_BG = [254, 243, 199], GRN_BG = [220, 245, 228];

export async function pendingPdf(P) {
  const pdf = await newPdf(), site = DB.site.substation, PW = 297, M = 10, W = PW - 2 * M;
  const foot = () => { pdf.setFont('dj', 'normal'); pdf.setFontSize(8); pdf.setTextColor(120); pdf.text(`Pending tests · ${site.name} · generated ${fmtDate(iso(new Date()))}`, M, 205); pdf.text(`Page ${pdf.getNumberOfPages()}`, PW - M, 205, { align: 'right' }); };
  // heading (page hero)
  pdf.setFont('dj', 'normal'); pdf.setFontSize(8.5); pdf.setTextColor(...BRAND); pdf.text('PLANNING', M, 12);
  pdf.setFont('dj', 'bold'); pdf.setFontSize(18); pdf.setTextColor(...INK); pdf.text('Pending tests', M, 20);
  pdf.setFont('dj', 'normal'); pdf.setFontSize(8.6); pdf.setTextColor(...DIM);
  pdf.text(pdf.splitTextToSize(`${site.name} · ${site.org}. Every CT, bushing, winding insulation, oil sampling point, CB pole and LA whose next due date falls on or before the chosen date — counted from its own latest completed test (never tested: commissioning + circular interval). Overdue items are always included.`, W), M, 26);
  // filter summary (page filter card)
  let y = 35;
  pdf.setDrawColor(...LINE); pdf.setFillColor(246, 248, 251); pdf.roundedRect(M, y, W, 14, 2, 2, 'FD');
  pdf.setFontSize(8.6); pdf.setTextColor(...DIM); pdf.text('Due within', M + 3, y + 5); pdf.text('Test', M + 3, y + 10.5);
  pdf.setFont('dj', 'bold'); pdf.setTextColor(...INK); pdf.text(cap(P.hLabel), M + 24, y + 5); pdf.text(P.tLabel, M + 24, y + 10.5);
  pdf.setFont('dj', 'normal'); pdf.text(sumLine(P), PW - M - 3, y + 5, { align: 'right' });
  y += 18;
  // one card per test (page summary cards)
  if (P.tSel === 'all') {
    const n = P.tests.length, gap = 3, cw = (W - gap * (n - 1)) / n, ch = 21;
    P.sects.forEach((S, i) => { const x = M + i * (cw + gap), zero = !S.L.length;
      pdf.setDrawColor(...LINE); pdf.setFillColor(...(zero ? [246, 248, 251] : [255, 255, 255])); pdf.roundedRect(x, y, cw, ch, 2, 2, 'FD');
      pdf.setFont('dj', 'bold'); pdf.setFontSize(16); pdf.setTextColor(...(zero ? DIM : INK)); pdf.text(String(S.L.length), x + 3, y + 8);
      pdf.setFontSize(7.6); pdf.setTextColor(...INK); pdf.text(pdf.splitTextToSize(TESTS[S.t].name, cw - 6).slice(0, 2), x + 3, y + 12.5);
      pdf.setFont('dj', S.od ? 'bold' : 'normal'); pdf.setFontSize(7.6); pdf.setTextColor(...(S.od ? RED : DIM)); pdf.text(S.od ? `${S.od} overdue` : 'none overdue', x + 3, y + 19);
    });
    y += ch + 5;
  }
  // one section per test (page collapsible sections, shown open in the file)
  const sects = P.sects.filter(S => S.L.length);
  if (!sects.length) { pdf.setFontSize(11); pdf.setTextColor(...DIM); pdf.text('Nothing pending up to this date.', M, y + 6); foot(); pdf.save(fname(P, 'pdf')); return; }
  for (const S of sects) {
    const t = S.t, keys = keysOf(t, S.L), ph = hasPh(t, S.L);
    if (y > 170) { pdf.addPage(); y = 14; }
    pdf.setFillColor(230, 239, 249); pdf.setDrawColor(...LINE); pdf.roundedRect(M, y, W, 8, 1.5, 1.5, 'FD');
    pdf.setFont('dj', 'bold'); pdf.setFontSize(10.5); pdf.setTextColor(...BRAND); pdf.text(TESTS[t].name, M + 3, y + 5.5);
    pdf.setFont('dj', 'normal'); pdf.setFontSize(8.6); pdf.setTextColor(...DIM); pdf.text(secLine(S), PW - M - 3, y + 5.5, { align: 'right' });
    y += 9.5;
    if (t === 'dga') { pdf.setFillColor(243, 237, 255); pdf.rect(M, y, W, 6.5, 'F'); pdf.setFont('dj', 'bold'); pdf.setFontSize(8); pdf.setTextColor(91, 33, 182); pdf.text('OLTC DGA', M + 2.5, y + 4.4); pdf.setFont('dj', 'normal'); pdf.setTextColor(...INK); pdf.text(pdf.splitTextToSize(oltcRemark(), W - 26)[0], M + 21, y + 4.4); y += 8; }
    const noun = cap(NOUN[t][0]), nk = keys.length + (ph ? 1 : 0);
    const head = [[{ content: 'Bay / unit', rowSpan: 2 }, { content: noun, rowSpan: 2 }, { content: 'Last tested', rowSpan: 2 }, { content: 'Last result', colSpan: Math.max(1, nk) }, { content: 'Next due', rowSpan: 2 }, { content: 'Days', rowSpan: 2 }],
      nk ? [...(ph ? [''] : []), ...keys.map(([, lab, un]) => `${lab} (${un})`)] : ['']];
    const body = [];
    for (const [u, xs] of S.byU) xs.forEach((x, i) => {
      const L = x.e.L, row = [];
      if (i === 0) row.push({ content: `${unitName(u)}\n${subOf(u)}`, rowSpan: xs.length, styles: { halign: 'left', valign: 'top', fontStyle: 'bold' } });
      row.push({ content: fullName(t, u, x.e.sub, true), styles: { halign: 'left' } });
      row.push(L ? fmtDate(L.date) : { content: 'never tested', styles: { textColor: DIM } });
      if (!nk) row.push(L ? 'no reading' : '—');
      if (ph) row.push(L?.ph && L.ph !== '-' ? { content: L.ph, styles: { fontStyle: 'bold', textColor: { R: [196, 22, 28], Y: [160, 120, 0], B: [26, 95, 194] }[L.ph] || INK } } : '');
      keys.forEach(([k, , , dp]) => { const v = L?.v?.[k], sv = v == null ? '' : cellSev(t, k, v, L); row.push({ content: v == null ? '—' : fmt(v, dp), styles: SEV[sv] ? { fillColor: SEV[sv], fontStyle: 'bold' } : {} }); });
      const held = oltcHeld(t, x.e.sub), od = x.due && x.due < DB.today, soon = x.due && !od && days(x.due) <= 30;
      row.push({ content: dueStr(t, x), styles: held ? { textColor: [91, 33, 182], fontStyle: 'bold' } : { fontStyle: 'bold', fillColor: od ? RED_BG : soon ? YEL_BG : GRN_BG, textColor: od ? RED : INK } });
      row.push({ content: daysStr(t, x), styles: held ? { textColor: DIM, fontSize: 7 } : od ? { textColor: RED, fontStyle: 'bold' } : {} });
      body.push(row);
    });
    const cs = { 0: { cellWidth: 62 }, 1: { cellWidth: 56 }, 2: { cellWidth: 24 } };
    const kw = Math.max(16, Math.min(30, (W - 62 - 56 - 24 - 26 - 30) / Math.max(1, nk)));
    for (let c = 3; c < 3 + Math.max(1, nk); c++) cs[c] = { cellWidth: ph && c === 3 ? 9 : kw };
    cs[3 + Math.max(1, nk)] = { cellWidth: 26 };
    autoTable(pdf, { head, body, startY: y, theme: 'grid', margin: { left: M, right: M, top: 14, bottom: 12 }, rowPageBreak: 'avoid',
      styles: { font: 'dj', fontSize: 8, cellPadding: 1.3, halign: 'center', valign: 'middle', lineColor: LINE, lineWidth: 0.15, textColor: INK, overflow: 'linebreak' },
      headStyles: { font: 'dj', fontStyle: 'bold', fillColor: BRAND, textColor: 255, halign: 'center', valign: 'middle', fontSize: 7.8 },
      columnStyles: cs, didDrawPage: foot });
    y = pdf.lastAutoTable.finalY + 7;
  }
  pdf.save(fname(P, 'pdf'));
}

// ------------------------------------------------------------------ Excel
export async function pendingXlsx(P) {
  const X = await loadXlsx(), wb = X.utils.book_new(), site = DB.site.substation;
  const top = [['Pending tests'], [`${site.name} · ${site.org}`],
    ['Due within', cap(P.hLabel)], ['Test', P.tLabel], ['Summary', sumLine(P)], [`Generated ${fmtDate(iso(new Date()))} from the EHV Diagnostic Portal · overdue items are always included`], [],
    ['Test', 'Pending', 'Bays / units', 'Overdue', 'Falling due']];
  P.sects.forEach(S => top.push([TESTS[S.t].name, S.L.length, S.byU.size, S.od, S.L.filter(x => x.due && x.due >= P.today).length]));
  top.push(['Total', P.all.length, '', P.od, P.all.filter(x => x.due && x.due >= P.today).length]);
  const ws0 = X.utils.aoa_to_sheet(top); ws0['!cols'] = [{ wch: 34 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 12 }];
  X.utils.book_append_sheet(wb, ws0, 'Summary');
  for (const S of P.sects) {
    if (!S.L.length) continue;
    const t = S.t, keys = keysOf(t, S.L), ph = hasPh(t, S.L), noun = cap(NOUN[t][0]);
    const aoa = [[TESTS[t].name], [secLine(S)]];
    if (t === 'dga') aoa.push([`OLTC DGA: ${oltcRemark()}`]);
    aoa.push([]);
    const hr = aoa.length;
    aoa.push(['Bay / unit', 'Rating / bay', noun, 'Last tested', ...(ph ? ['Phase'] : []), ...keys.map(([, lab, un]) => `Last result · ${lab} (${un})`), 'Next due', 'Days', 'Status']);
    const merges = [];
    for (const [u, xs] of S.byU) {
      const r0 = aoa.length;
      xs.forEach((x, i) => { const L = x.e.L, held = oltcHeld(t, x.e.sub), od = x.due && x.due < DB.today;
        aoa.push([i ? '' : unitName(u), i ? '' : subOf(u), fullName(t, u, x.e.sub, true), L ? new Date(L.date + 'T00:00:00') : 'never tested',
          ...(ph ? [L?.ph && L.ph !== '-' ? L.ph : ''] : []), ...keys.map(([k]) => L?.v?.[k] ?? ''),
          held ? 'Not scheduled' : x.due || '', daysStr(t, x), held ? 'Not scheduled' : od ? 'Overdue' : 'Falling due']); });
      if (xs.length > 1) { merges.push({ s: { r: r0, c: 0 }, e: { r: r0 + xs.length - 1, c: 0 } }, { s: { r: r0, c: 1 }, e: { r: r0 + xs.length - 1, c: 1 } }); }
    }
    const ws = X.utils.aoa_to_sheet(aoa, { cellDates: true });
    const kc = 4 + (ph ? 1 : 0), dueC = kc + keys.length;
    for (let r = hr + 1; r < aoa.length; r++) {
      const d = ws[X.utils.encode_cell({ r, c: 3 })]; if (d && d.t === 'd') d.z = 'dd-mmm-yyyy';
      const n = ws[X.utils.encode_cell({ r, c: dueC })]; if (n && n.t === 'd') n.z = 'dd-mmm-yyyy';
      keys.forEach(([, , , dp], i) => { const c = ws[X.utils.encode_cell({ r, c: kc + i })]; if (c && c.t === 'n') c.z = dp ? '0.' + '0'.repeat(dp) : '0'; });
    }
    ws['!merges'] = merges;
    ws['!cols'] = [{ wch: 40 }, { wch: 34 }, { wch: 30 }, { wch: 13 }, ...(ph ? [{ wch: 7 }] : []), ...keys.map(() => ({ wch: 16 })), { wch: 14 }, { wch: 18 }, { wch: 13 }];
    ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: hr, c: 0 }, e: { r: aoa.length - 1, c: dueC + 2 } }) };
    X.utils.book_append_sheet(wb, ws, TESTS[t].short.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
  }
  X.writeFile(wb, fname(P, 'xlsx'));
}
