// CT literature: collapsed section on the CT pages. Content is data/ct_literature.json,
// generated with the PDF and Word files by tools/build_ct_literature.py. Loaded only when first opened.
import { BUILD } from './data.js?v=20261223.0651';
import { esc, $, $$ } from './ui.js?v=20261223.0651';
import { IC } from './icons.js?v=20261223.0651';

let LIT = null, TAB = 'tests', GRP = 'primary';
const load = () => LIT ||= fetch(`data/ct_literature.json?v=${BUILD}`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { LIT = null; throw e; });
const inl = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/_\{([^}]*)\}/g, '<sub>$1</sub>').replace(/\^\{([^}]*)\}/g, '<sup>$1</sup>');
const BLK = {
  p: (b) => `<p>${inl(b[1])}</p>`,
  h: (b) => `<h4>${inl(b[1])}</h4>`,
  ul: (b) => `<ul>${b[1].map(x => `<li>${inl(x)}</li>`).join('')}</ul>`,
  ol: (b) => `<ol>${b[1].map(x => `<li>${inl(x)}</li>`).join('')}</ol>`,
  eq: (b) => `<div class="lit-eq">${b[1].map(x => `<div>${inl(x)}</div>`).join('')}</div>`,
  warn: (b) => `<div class="lit-warn" role="note">${inl(b[1])}</div>`,
  tip: (b) => `<div class="lit-tip">${inl(b[1])}</div>`,
  table: (b) => `<div class="lit-tw"><table class="lit-t"><thead><tr>${b[1].map(x => `<th>${inl(x)}</th>`).join('')}</tr></thead><tbody>${b[2].map(r => `<tr>${r.map(x => `<td>${inl(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
  fig: (b) => `<figure>${b[1]}<figcaption>${inl(b[2])}</figcaption></figure>`,   // SVG from our own generated file
};
const topic = (t, open) => `<details class="lit-i" ${open ? 'open' : ''}><summary><span><b>${esc(t.title)}</b><small>${esc(t.sub)}</small></span><span class="caret">▾</span></summary><div class="lit-b">${t.blocks.map(b => BLK[b[0]]?.(b) ?? '').join('')}</div></details>`;

export const ctLiterature = () => `<details class="sec lit" data-lit><summary><span class="sec-t">${IC.standards} Literature · current transformers</span><span class="dim">tests with connections and calculations, cores, burden, construction, test tap</span><span class="caret">▾</span></summary><div class="sec-b" data-lit-body><div class="empty">Loading literature…</div></div></details>`;

function draw(body, L) {
  const T = L.tabs.find(t => t.id === TAB) || L.tabs[0], many = T.groups.length > 1;
  const G = many ? T.groups.find(g => g.id === GRP) || T.groups[0] : T.groups[0];
  body.innerHTML = `<div class="lit-bar"><div class="seg" role="group" aria-label="Literature topic">${L.tabs.map(t => `<button type="button" data-lt="${t.id}" aria-pressed="${t === T}" class="${t === T ? 'on' : ''}">${esc(t.label)}</button>`).join('')}</div>
    <div class="lit-dl"><a class="btn" href="docs/literature/CT_Literature.pdf?v=${BUILD}" download="CT_Literature.pdf">${IC.download} PDF</a><a class="btn" href="docs/literature/CT_Literature.docx?v=${BUILD}" download="CT_Literature.docx">${IC.download} Word</a></div></div>
    <div class="lit-sub">${many ? `<div class="seg" role="group" aria-label="Side of the CT">${T.groups.map(g => `<button type="button" data-lg="${g.id}" aria-pressed="${g === G}" class="${g === G ? 'on' : ''}">${esc(g.label)} (${g.items.length})</button>`).join('')}</div>` : ''}<button type="button" class="btn sm" data-lall>Open all</button></div>
    <div class="lit-l">${G.items.map(t => topic(t, G.items.length === 1)).join('')}</div><p class="lit-src">${esc(L.note)}</p>`;
  const go = (sel, f) => $$(sel, body).forEach(b => b.onclick = () => { f(b); draw(body, L); $(`${sel}.on`, body)?.focus({ preventScroll: true }); });
  go('[data-lt]', b => { TAB = b.dataset.lt; }); go('[data-lg]', b => { GRP = b.dataset.lg; });
  const all = $('[data-lall]', body), items = $$('.lit-i', body), label = () => { all.textContent = items.every(d => d.open) ? 'Close all' : 'Open all'; };
  all.onclick = () => { const o = !items.every(d => d.open); items.forEach(d => { d.open = o; }); label(); };
  items.forEach(d => d.addEventListener('toggle', label)); label();
}
export function wireCtLiterature(root) {
  $$('[data-lit]', root).forEach(sec => sec.addEventListener('toggle', () => {
    if (!sec.open || sec.dataset.done) return;
    const body = $('[data-lit-body]', sec);
    load().then(L => { sec.dataset.done = '1'; draw(body, L); }).catch(() => { body.innerHTML = '<div class="empty">Literature could not be loaded. Close and open this section to try again.</div>'; });
  }));
}
