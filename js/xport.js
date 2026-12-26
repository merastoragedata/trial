// Shared download kit. Every Excel and PDF the portal makes goes through here, so all files look alike.
// Colour that survives a black-and-white printer: a dark navy header with white text, pale tinted
// bands and phase cells (they print as distinct light greys), black body text, and nothing said by
// colour alone (flagged values are also bold; overdue says so in words).
// Excel: cells wrap, columns are sized to their content, rows are tall enough for their text.
// PDF: Oswald (narrow) for tables, DejaVu Sans Condensed for any character Oswald lacks (δ, Ω, ≤ …).

export const loadScript = (src) => ((window.__ls ||= {})[src] ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete window.__ls[src]; s.remove(); rej(new Error('Could not load ' + src)); }; document.head.appendChild(s); }));
export const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export const plain = (s) => String(s ?? '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

// Page orientation for every download (PDF page, Excel print setup); all columns always fit the page width.
export const PAGE = { get orient() { return localStorage.getItem('ehv-page-orient') || 'landscape'; }, set orient(v) { localStorage.setItem('ehv-page-orient', v); } };
export const orientPicker = () => `<div class="seg pg-or" role="group" aria-label="Page orientation"><span class="pg-or-l">Page</span>${[['landscape', 'Landscape'], ['portrait', 'Portrait']].map(([k, l]) => `<button type="button" data-orient="${k}" class="${PAGE.orient === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
export function wireOrient(root) { root.querySelectorAll('[data-orient]').forEach(b => b.onclick = (e) => { e.preventDefault(); PAGE.orient = b.dataset.orient; root.querySelectorAll('[data-orient]').forEach(x => x.classList.toggle('on', x === b)); }); }

// ------------------------------------------------------------------ Excel
export async function XL() { await loadScript('vendor/xlsx-style.min.js'); return window.XLSX; }
const LINE = { style: 'thin', color: { rgb: '8C8C8C' } }, BOX = { top: LINE, bottom: LINE, left: LINE, right: LINE };
const FONT = 'Calibri';
const ST = {
  title: { font: { name: FONT, sz: 15, bold: true, color: { rgb: '183A63' } }, alignment: { vertical: 'center', wrapText: true } },
  sub: { font: { name: FONT, sz: 10.5, color: { rgb: '333333' } }, alignment: { vertical: 'center', wrapText: true } },
  note: { font: { name: FONT, sz: 10.5, italic: true, color: { rgb: '333333' } }, alignment: { vertical: 'top', wrapText: true } },
  section: { font: { name: FONT, sz: 12.5, bold: true, color: { rgb: '183A63' } }, alignment: { vertical: 'center', wrapText: true }, border: { bottom: { style: 'medium', color: { rgb: '183A63' } } } },
  head: { font: { name: FONT, sz: 11, bold: true, color: { rgb: 'FFFFFF' } }, fill: { patternType: 'solid', fgColor: { rgb: '1E6F8A' } }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: { ...BOX, bottom: { style: 'medium', color: { rgb: '000000' } } } },
  group: { font: { name: FONT, sz: 11.5, bold: true, color: { rgb: '10284A' } }, fill: { patternType: 'solid', fgColor: { rgb: 'DCE6F3' } }, alignment: { vertical: 'center', wrapText: true }, border: BOX },
  part: { font: { name: FONT, sz: 11, bold: true, color: { rgb: '1F3550' } }, fill: { patternType: 'solid', fgColor: { rgb: 'EFF4FA' } }, alignment: { vertical: 'center', wrapText: true, indent: 1 }, border: BOX },
  body: { font: { name: FONT, sz: 11, color: { rgb: '000000' } }, alignment: { vertical: 'center', wrapText: true }, border: BOX },
};
const LH = { title: 20, section: 17, sub: 14, note: 14, head: 15, group: 15, part: 15, body: 15 };
const XPH = { R: 'F2C4BC', Y: 'F3DE97', B: 'BCD3F0', N: 'D8D8D8' };   // phase heading fills (stronger than the cell tints)
// pale phase tints (R / Y / B) and flag fills, for Excel cells
export const XFILL = { R: 'F9DED9', Y: 'FBF0C8', B: 'DAE7F7', N: 'E8E8E8', alert: 'FCE0D8', critical: 'F7C9BE', watch: 'FFF1CC' };
const textOf = (v, z) => v == null ? '' : v instanceof Date ? 'dd-mmm-yyyy' : typeof v === 'number' ? (z && /0\.(0+)/.test(z) ? v.toFixed(z.match(/0\.(0+)/)[1].length) : String(v)) : String(v);
const linesIn = (s, w, k = 1) => String(s).split('\n').reduce((a, p) => a + Math.max(1, Math.ceil(p.length * k / Math.max(1, w - 1.5))), 0);

/**
 * Add one sheet. rows: [{ r: 'title'|'sub'|'note'|'section'|'head'|'group'|'body'|'blank', v: [...], z: [...formats], b: [...bold flags], a: [...'l'|'c'] }].
 * title / sub / note / section / group rows are merged across the table width.
 * opt: { cols: number, min: [..], max: [..], fixed: [..widths], filter: bool }.
 */
export function addSheet(X, wb, name, rows, opt = {}) {
  const n = opt.cols || Math.max(...rows.filter(r => r.r === 'head' || r.r === 'body').map(r => r.v.length), 1);
  // column widths from the header words and body content
  const W = Array.from({ length: n }, (_, c) => {
    if (opt.fixed?.[c]) return opt.fixed[c];
    let w = 6;
    for (const r of rows) {
      if (r.r === 'body') w = Math.max(w, Math.min(opt.max?.[c] ?? 46, textOf(r.v[c], r.z?.[c]).split('\n').reduce((m, p) => Math.max(m, p.length), 0) + 2));
      if (r.r === 'head') w = Math.max(w, ...String(r.v[c] ?? '').split(/\s+/).map(x => x.length * 1.1 + 2));
    }
    return Math.max(opt.min?.[c] ?? 8, Math.round(w));
  });
  const total = W.reduce((a, b) => a + b, 0), ws = {}, merges = [], hts = [];
  rows.forEach((row, R) => {
    const role = row.r, wide = ['title', 'sub', 'note', 'section', 'group', 'part'].includes(role);
    if (role === 'blank') { hts[R] = { hpt: 8 }; return; }
    let lines = 1;
    const cells = wide ? [row.v[0]] : row.v;
    for (let c = 0; c < (wide ? n : n); c++) {
      if (!wide && c >= row.v.length) continue;
      const v = wide ? (c === 0 ? row.v[0] : '') : row.v[c];
      const cell = v instanceof Date ? { t: 'd', v } : typeof v === 'number' ? { t: 'n', v } : { t: 's', v: v == null ? '' : String(v) };
      const z = row.z?.[c]; if (z) cell.z = z; if (v instanceof Date) cell.z = z || 'dd-mmm-yyyy';
      const s = JSON.parse(JSON.stringify(ST[role] || ST.body));
      if (role === 'body' || role === 'head') {
        const al = row.a?.[c] || (role === 'head' || typeof v === 'number' || v instanceof Date || /^[\d.,−\-–+% ]{1,14}$|^—$/.test(String(v ?? '')) ? 'c' : 'l');
        s.alignment.horizontal = al === 'c' ? 'center' : 'left';
        if (row.b?.[c]) s.font.bold = true;
        if (role === 'body' && opt.zebra !== false && row.zebra) s.fill = { patternType: 'solid', fgColor: { rgb: 'F7F9FC' } };
        if (role === 'body' && row.f?.[c]) s.fill = { patternType: 'solid', fgColor: { rgb: row.f[c] } };
      }
      if (role === 'part' && row.ph && XPH[row.ph]) s.fill = { patternType: 'solid', fgColor: { rgb: XPH[row.ph] } };
      if (wide && role !== 'title' && role !== 'sub' && role !== 'note') s.border = s.border || {};
      cell.s = s; ws[X.utils.encode_cell({ r: R, c })] = cell;
      if (!wide) lines = Math.max(lines, linesIn(textOf(v, z), W[c], role === 'head' ? 1.12 : 1));
    }
    if (wide) { merges.push({ s: { r: R, c: 0 }, e: { r: R, c: n - 1 } }); lines = linesIn(cells[0] ?? '', total * (role === 'title' ? 0.72 : 0.92)); }
    hts[R] = { hpt: Math.ceil(lines * LH[role] + 5) };
  });
  ws['!ref'] = X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, rows.length - 1), c: n - 1 } });
  ws['!cols'] = W.map(wch => ({ wch })); ws['!rows'] = hts; ws['!merges'] = merges;
  ws['!margins'] = { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 };
  const h = rows.findIndex(r => r.r === 'head');
  if (opt.filter && h >= 0) ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: h, c: 0 }, e: { r: rows.length - 1, c: n - 1 } }) };
  ws.__head = h; ws.__title = String(name);
  X.utils.book_append_sheet(wb, ws, String(name).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
  return ws;
}
/**
 * Save the workbook with print settings SheetJS cannot write: A4 landscape, all columns on one
 * page width, the header row repeated on every printed page and frozen on screen, page numbers.
 */
export function saveBook(X, wb, filename) {
  const z = X.CFB.read(new Uint8Array(X.write(wb, { type: 'array', bookType: 'xlsx' })), { type: 'array' });
  const get = (p) => { const f = X.CFB.find(z, '/' + p); return f ? new TextDecoder().decode(f.content) : null; };
  const put = (p, t) => { const f = X.CFB.find(z, '/' + p); f.content = new TextEncoder().encode(t); f.size = f.content.length; };
  const xesc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const names = [];
  wb.SheetNames.forEach((nm, i) => {
    const path = `xl/worksheets/sheet${i + 1}.xml`; let x = get(path); if (!x) return;
    const ws = wb.Sheets[nm], h = ws.__head ?? -1;
    x = x.replace(/<sheetPr[^>]*\/>|<sheetPr[^>]*>[\s\S]*?<\/sheetPr>/, '');
    x = x.replace(/(<worksheet[^>]*>)/, '$1<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
    const view = h >= 0 ? `<sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="${h + 1}" topLeftCell="B${h + 2}" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="B${h + 2}" sqref="B${h + 2}"/></sheetView></sheetViews>` : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';
    const reV = /<sheetViews[\s\S]*?<\/sheetViews>|<sheetViews\/>/;
    x = reV.test(x) ? x.replace(reV, view) : x.replace(/(<dimension[^>]*\/>)/, '$1' + view);
    x = x.replace(/<pageSetup[^>]*\/>/, '').replace(/<headerFooter[\s\S]*?<\/headerFooter>/, '');
    const ps = `<pageSetup paperSize="9" orientation="${PAGE.orient}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;L&amp;8${xesc(ws.__title || nm)}&amp;R&amp;8Page &amp;P of &amp;N</oddFooter></headerFooter>`;
    x = /<pageMargins[^>]*\/>/.test(x) ? x.replace(/(<pageMargins[^>]*\/>)/, '$1' + ps) : x.replace('</worksheet>', '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>' + ps + '</worksheet>');
    put(path, x);
    if (h >= 0) names.push(`<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${xesc(nm.replace(/'/g, "''"))}'!$A:$A,'${xesc(nm.replace(/'/g, "''"))}'!$${h + 1}:$${h + 1}</definedName>`);
  });
  if (names.length) {
    let w = get('xl/workbook.xml');
    w = /<definedNames>/.test(w) ? w.replace('<definedNames>', '<definedNames>' + names.join('')) : w.replace('</sheets>', '</sheets><definedNames>' + names.join('') + '</definedNames>');
    put('xl/workbook.xml', w);
  }
  const out = X.CFB.write(z, { type: 'array', fileType: 'zip', compression: true });
  const blob = new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = filename;
  document.body.appendChild(link); link.click();
  setTimeout(() => { URL.revokeObjectURL(link.href); link.parentNode && link.parentNode.removeChild(link); }, 2000);
}

/** Mark alternate body rows (call after building the rows). */
export const zebra = (rows) => { let i = 0; rows.forEach(r => { if (r.r === 'body') r.zebra = (i++ % 2) === 1; else if (r.r !== 'blank') i = 0; }); return rows; };

// ------------------------------------------------------------------ PDF
const OSW = /^[\n\u000d\u0020-\u007e\u00a0-\u00ac\u00ae-\u00ff\u0102\u0131\u0152-\u0153\u02bb-\u02bc\u02c6\u02da\u02dc\u0300-\u0301\u0303-\u0304\u0308-\u0309\u0323\u2013-\u2014\u2018-\u201a\u201c-\u201e\u2022\u2026\u2032-\u2033\u2039-\u203a\u2044\u20ac\u2122\u2212\u2215]*$/;
export const BW = { text: [0, 0, 0], soft: [70, 82, 98], rule: [168, 178, 192], head: [30, 111, 138], headInk: [255, 255, 255], navy: [24, 58, 99], group: [220, 230, 243], groupInk: [16, 40, 74], part: [239, 244, 250], zebra: [248, 250, 253],
  ph: { R: [249, 222, 217], Y: [251, 240, 200], B: [218, 231, 247], N: [232, 232, 232] }, phH: { R: [242, 196, 188], Y: [243, 222, 151], B: [188, 211, 240], N: [216, 216, 216] }, line: { R: [190, 40, 40], Y: [176, 120, 0], B: [31, 90, 184], N: [70, 70, 70] }, flag: { alert: [252, 224, 216], critical: [247, 201, 190], watch: [255, 241, 204] }, bad: [140, 28, 16] };
let FONTS = null;
const b64 = (buf) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
export async function pdfDoc(orientation = PAGE.orient) {
  await loadScript('vendor/jspdf.umd.min.js'); await loadScript('vendor/jspdf.plugin.autotable.min.js');
  if (!FONTS) FONTS = await Promise.all(['DejaVuSansCondensed', 'DejaVuSansCondensed-Bold', 'Oswald-Regular', 'Oswald-SemiBold'].map(f => fetch(`vendor/fonts/${f}.ttf`).then(r => { if (!r.ok) throw new Error('font ' + f + ' missing'); return r.arrayBuffer(); }).then(b64)));
  const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation });
  if (typeof pdf.autoTable !== 'function') { const AT = window.jspdf_autotable || window; if (AT && AT.applyPlugin) AT.applyPlugin(window.jspdf.jsPDF); const fn = AT && (AT.autoTable || AT.default); if (typeof pdf.autoTable !== 'function' && typeof fn === 'function') pdf.autoTable = (o) => fn(pdf, o); }
  if (typeof pdf.autoTable !== 'function') throw new Error('the PDF table module did not load; please reload the page and try again');
  [['dj.ttf', 'dj', 'normal', 0], ['djb.ttf', 'dj', 'bold', 1], ['os.ttf', 'os', 'normal', 2], ['osb.ttf', 'os', 'bold', 3]].forEach(([f, n, s, i]) => { pdf.addFileToVFS(f, FONTS[i]); pdf.addFont(f, n, s); });
  pdf.setFont('os', 'normal'); pdf.setTextColor(0);
  pdf.PW = orientation === 'landscape' ? 297 : 210; pdf.PH = orientation === 'landscape' ? 210 : 297;
  return pdf;
}
export const fontFor = (s) => OSW.test(String(s ?? '')) ? 'os' : 'dj';
/** Text in Oswald, or DejaVu when the text has a character Oswald lacks. */
export function say(pdf, s, x, y, { size = 10, bold = false, color = BW.text, ...o } = {}) {
  pdf.setFont(fontFor(s), bold ? 'bold' : 'normal'); pdf.setFontSize(size); pdf.setTextColor(...color); pdf.text(s, x, y, o);
}
/** Page heading: title, one line of context; returns the y below it. */
export function heading(pdf, title, sub, y = 13) {
  pdf.setFillColor(...BW.navy); pdf.rect(10, y - 5.2, 1.6, 6.4, 'F');
  say(pdf, title, 14, y, { size: 16, bold: true, color: BW.navy });
  let yy = y + 6;
  if (sub) { pdf.setFont(fontFor(sub), 'normal'); pdf.setFontSize(9.5); const L = pdf.splitTextToSize(sub, pdf.PW - 24); pdf.setTextColor(...BW.soft); pdf.text(L, 14, yy); yy += L.length * 4.2; }
  pdf.setDrawColor(...BW.navy); pdf.setLineWidth(0.6); pdf.line(10, yy - 1.6, pdf.PW - 10, yy - 1.6);
  return yy + 2;
}
export const footer = (pdf, txt) => () => { say(pdf, txt, 10, pdf.PH - 5, { size: 8, color: BW.soft }); say(pdf, `Page ${pdf.getNumberOfPages()}`, pdf.PW - 10, pdf.PH - 5, { size: 8, color: BW.soft, align: 'right' }); };
/** autoTable with the black-and-white house style and per-cell font fallback. */
export function table(pdf, o) {
  const user = o.didParseCell, k = (pdf.PW - 20) / 277;
  if (k < 0.99) {                                  // portrait: same columns, scaled to the narrower page
    o = { ...o, columnStyles: Object.fromEntries(Object.entries(o.columnStyles || {}).map(([i, c]) => [i, c.cellWidth ? { ...c, cellWidth: c.cellWidth * k } : c])),
      styles: { ...(o.styles || {}), fontSize: ((o.styles || {}).fontSize || 8.6) * 0.84, cellPadding: { top: 0.9, bottom: 0.9, left: 0.9, right: 0.9 } } };
  }
  return pdf.autoTable({ theme: 'grid', margin: { left: 10, right: 10, top: 14, bottom: 12 }, ...o,
    styles: { font: 'os', fontSize: 8.6, cellPadding: { top: 1.1, bottom: 1.1, left: 1.4, right: 1.4 }, halign: 'center', valign: 'middle', lineColor: BW.rule, lineWidth: 0.18, textColor: BW.text, overflow: 'linebreak', ...(o.styles || {}) },
    headStyles: { font: 'os', fontStyle: 'bold', fillColor: BW.head, textColor: BW.headInk, halign: 'center', valign: 'middle', lineColor: BW.head, lineWidth: 0.25, ...(o.headStyles || {}) },
    alternateRowStyles: { fillColor: BW.zebra, ...(o.alternateRowStyles || {}) },
    didParseCell: (d) => { if (user) user(d); if (fontFor(d.cell.text.join(' ')) === 'dj') d.cell.styles.font = 'dj'; } });
}
/** Group band row spanning n columns. */
export const band = (txt, n) => [{ content: txt, colSpan: n, styles: { fillColor: BW.group, fontStyle: 'bold', halign: 'left', fontSize: 9.6, textColor: BW.groupInk } }];
/** Lighter sub-band (a part of the equipment: HV bushings, IV bushings …). */
export const part = (txt, n) => [{ content: txt, colSpan: n, styles: { fillColor: BW.part, fontStyle: 'bold', halign: 'left', fontSize: 8.8, textColor: BW.groupInk, cellPadding: { top: 0.9, bottom: 0.9, left: 4, right: 1.4 } } }];
/** Heading of one phase of an element: stronger R / Y / B tint across the table. */
export const phBand = (txt, p, n) => [{ content: txt, colSpan: n, styles: { fillColor: BW.phH[p] || BW.part, fontStyle: 'bold', halign: 'left', fontSize: 9, textColor: [20, 20, 20], cellPadding: { top: 1.1, bottom: 1.1, left: 4, right: 1.4 } } }];
/** Phase cell: pale R / Y / B tint, bold letter. */
export const phCell = (p) => ({ content: p === 'N' ? 'N' : p || '—', styles: { fillColor: BW.ph[p] || undefined, fontStyle: 'bold' } });

// ---------------------------------------------------------------- preview: the real PDF, page by page, exactly as it will print
let PDFJS = null;
const pdfjs = () => PDFJS ||= import(new URL('../vendor/pdf.min.mjs', import.meta.url).href).then(m => { m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href; return m; });
/** Show a jsPDF document in a pop-up as its own pages; "Download PDF" saves the same file. */
export async function pdfPreview(pdf, title, fileName, modalFn) {
  const close = modalFn(title, `<div class="pdfv"><div class="pdfv-bar"><span class="pdfv-n">Preparing the preview…</span><button type="button" class="btn sm pri" data-pdfdl>Download this PDF</button></div><div class="pdfv-pages" aria-live="polite"></div></div>`,
    (bg) => { bg.querySelector('.modal').classList.add('pdfv-m'); bg.querySelector('[data-pdfdl]').onclick = () => pdf.save(fileName); });
  const bg = document.querySelector('.modal-bg:last-of-type'), box = bg.querySelector('.pdfv-pages'), n = bg.querySelector('.pdfv-n');
  try {
    const lib = await pdfjs(), doc = await lib.getDocument({ data: pdf.output('arraybuffer') }).promise;
    n.textContent = `${doc.numPages} page${doc.numPages > 1 ? 's' : ''} · A4 ${PAGE.orient} · exactly as the downloaded file`;
    const W = Math.min(box.clientWidth || 900, 1100), dpr = Math.min(2, window.devicePixelRatio || 1);
    for (let i = 1; i <= doc.numPages; i++) {
      if (!document.body.contains(box)) return;
      const pg = await doc.getPage(i), v0 = pg.getViewport({ scale: 1 }), sc = W / v0.width, v = pg.getViewport({ scale: sc * dpr });
      const cv = document.createElement('canvas'); cv.width = v.width; cv.height = v.height; cv.style.width = W + 'px'; cv.setAttribute('aria-label', `Page ${i}`);
      const f = document.createElement('figure'); f.className = 'pdfv-pg'; f.append(cv); f.insertAdjacentHTML('beforeend', `<figcaption>Page ${i} of ${doc.numPages}</figcaption>`); box.append(f);
      await pg.render({ canvasContext: cv.getContext('2d'), viewport: v }).promise;
    }
  } catch (e) { n.textContent = 'The preview could not be drawn on this device (' + e.message + '). The download still works.'; }
  return close;
}
