// Black-and-white preparation for page snapshots (bay / phase-unit reports, page PDFs and images).
// Run on the copy that is about to be captured, never on the live page. It
//  • maps every colour to grey: light grey backgrounds, black text, mid-grey rules;
//  • spells out what colour alone said: due dates get "(overdue)" / "(due soon)";
//  • turns photos into pencil sketches and drawings into pencil line art;
//  • darkens chart canvases so light lines (yellow phase, pale bands) still print.
const lum = (c) => { const m = String(c).match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/); if (!m) return null; if (m[4] !== undefined && +m[4] < 0.08) return null; return (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255; };
const g = (v) => { const n = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${n},${n},${n})`; };

export function sketchImage(img) {
  const w = img.naturalWidth, h = img.naturalHeight; if (!w || !h) return null;
  const s = Math.min(1, 1400 / Math.max(w, h)), W = Math.round(w * s), H = Math.round(h * s);
  const a = document.createElement('canvas'); a.width = W; a.height = H; const x = a.getContext('2d', { willReadFrequently: true });
  try { x.drawImage(img, 0, 0, W, H); var base = x.getImageData(0, 0, W, H); } catch (e) { return null; }      // cross-origin photo: leave it out
  const gray = new Uint8ClampedArray(W * H); for (let i = 0; i < W * H; i++) gray[i] = 0.299 * base.data[i * 4] + 0.587 * base.data[i * 4 + 1] + 0.114 * base.data[i * 4 + 2];
  // inverted, blurred copy, then colour dodge = pencil sketch
  const b = document.createElement('canvas'); b.width = W; b.height = H; const y = b.getContext('2d', { willReadFrequently: true });
  const inv = y.createImageData(W, H); for (let i = 0; i < W * H; i++) { const v = 255 - gray[i]; inv.data[i * 4] = inv.data[i * 4 + 1] = inv.data[i * 4 + 2] = v; inv.data[i * 4 + 3] = 255; }
  y.putImageData(inv, 0, 0); const c = document.createElement('canvas'); c.width = W; c.height = H; const z = c.getContext('2d', { willReadFrequently: true });
  z.filter = `blur(${Math.max(2, Math.round(W / 220))}px)`; z.drawImage(b, 0, 0); const bl = z.getImageData(0, 0, W, H).data;
  const out = x.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { const d = gray[i], m = bl[i * 4]; let v = m >= 255 ? 255 : Math.min(255, d * 255 / (255 - m)); v = 255 - Math.min(255, (255 - v) * 2.6); out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = Math.max(0, Math.min(255, v)); out.data[i * 4 + 3] = 255; }
  x.putImageData(out, 0, 0); return a.toDataURL('image/jpeg', 0.9);
}
function lineArt(svg) {
  const r = svg.getBoundingClientRect(); if (r.width < 40 && r.height < 40) return;   // icons stay as they are
  svg.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line').forEach(el => {
    const cs = getComputedStyle(el), f = cs.fill, st = cs.stroke, fl = lum(f), sl = lum(st);
    if (fl !== null) el.style.fill = fl < 0.25 ? '#4a4a4a' : fl < 0.6 ? '#dcdcdc' : '#ffffff';
    el.style.stroke = (sl !== null || fl !== null) ? '#2b2b2b' : 'none';
    if (sl === null && fl !== null) el.style.strokeWidth = '0.8';
    el.style.strokeLinecap = 'round'; el.style.strokeLinejoin = 'round'; el.style.filter = 'none'; el.style.opacity = cs.opacity < 0.3 ? cs.opacity : 1;
  });
  svg.querySelectorAll('text,tspan').forEach(t => { t.style.fill = '#000'; t.style.stroke = 'none'; });
  svg.querySelectorAll('linearGradient stop,radialGradient stop').forEach(s => { const l = lum(getComputedStyle(s).stopColor); if (l !== null) s.style.stopColor = g(0.82 + 0.18 * l); });
}
function darkenCanvas(cv) {
  try { const x = cv.getContext('2d', { willReadFrequently: true }), d = x.getImageData(0, 0, cv.width, cv.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 8) continue; const l = (0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]); const sat = Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]);
      const v = l > 238 && sat < 18 ? l : sat > 40 ? Math.min(l, 90) : l * 0.85; p[i] = p[i + 1] = p[i + 2] = v; }
    x.putImageData(d, 0, 0); } catch (e) { }
}
export async function bwPrep(root) {
  const all = [root, ...root.querySelectorAll('*')];
  for (const el of all) {
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
    const cs = getComputedStyle(el), bg = lum(cs.backgroundColor);
    if (bg !== null) el.style.setProperty('background-color', bg < 0.35 ? '#d9d9d9' : g(0.86 + 0.14 * bg), 'important');
    if (cs.backgroundImage && cs.backgroundImage !== 'none' && !/url\(/.test(cs.backgroundImage)) el.style.setProperty('background-image', 'none', 'important');
    if (/url\(/.test(cs.backgroundImage) && el !== root) el.style.setProperty('background-image', 'none', 'important');
    const tl = lum(cs.color); if (tl !== null) el.style.setProperty('color', tl > 0.62 && bg !== null && bg < 0.35 ? '#000' : tl < 0.62 ? (tl < 0.4 ? '#000' : '#333') : '#000', 'important');
    for (const s of ['Top', 'Right', 'Bottom', 'Left']) { const w = parseFloat(cs[`border${s}Width`]); if (w > 0) el.style.setProperty(`border-${s.toLowerCase()}-color`, '#6b6b6b', 'important'); }
    if (cs.boxShadow !== 'none') el.style.setProperty('box-shadow', 'none', 'important');
    if (cs.textShadow !== 'none') el.style.setProperty('text-shadow', 'none', 'important');
  }
  root.querySelectorAll('.due-red,.due-yel').forEach(el => { const w = el.classList.contains('due-red') ? ' (overdue)' : ' (due soon)'; if (!el.textContent.includes(w.trim())) el.append(w); el.style.setProperty('font-weight', '700', 'important'); });
  const MK = { watch: 'W', alert: 'B', critical: 'C' };
  root.querySelectorAll('[class*="c-watch"],[class*="c-alert"],[class*="c-critical"]').forEach(el => { if (el.querySelector('.rmk')) return; const k = (el.className.match(/(?:^|\s)h?c-(watch|alert|critical)\b/) || [])[1]; if (!k) return; const m = document.createElement('sup'); m.className = 'rmk'; m.textContent = MK[k]; m.style.cssText = 'font-weight:700;font-size:10px;margin-left:2px;color:#000'; el.appendChild(m); el.style.setProperty('font-weight', '700', 'important'); });
  root.querySelectorAll('svg').forEach(lineArt);
  root.querySelectorAll('canvas').forEach(darkenCanvas);
  await Promise.all([...root.querySelectorAll('img')].map(async (im) => {
    if (!im.complete) await new Promise(r => { im.onload = im.onerror = r; setTimeout(r, 4000); });
    const s = sketchImage(im); if (s) { im.src = s; im.style.filter = 'none'; } else im.style.visibility = 'hidden';
  }));
}
