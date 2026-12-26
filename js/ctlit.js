// CT literature: collapsed section on the CT pages, drawn by the field-guide renderer (js/ctguide.js).
// Content is data/ct_literature.json, built with the PDF, Word and offline HTML guide by tools/build_ct_literature.py.
import { BUILD } from './data.js?v=20261226.0943';
import { $, $$ } from './ui.js?v=20261226.0943';
import { IC } from './icons.js?v=20261226.0943';
import { renderGuide, wireGuide } from './ctguide.js?v=20261226.0943';

let LIT = null;
const load = () => LIT ||= fetch(`data/ct_literature.json?v=${BUILD}`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { LIT = null; throw e; });
const DL = { base: 'docs/literature/', pdf: `docs/literature/CT_Literature.pdf?v=${BUILD}`, docx: `docs/literature/CT_Literature.docx?v=${BUILD}`, html: `docs/literature/CT_Literature.html?v=${BUILD}` };

export const ctLiterature = () => `<details class="sec lit" data-lit><summary><span class="sec-t">${IC.standards} Literature · current transformers</span><span class="dim">field guide: every test with connection, calculation and limits · cores, burden, construction, test tap</span><span class="caret">▾</span></summary><div class="sec-b" data-lit-body><div class="empty">Loading the field guide…</div></div></details>`;

export function wireCtLiterature(root) {
  $$('[data-lit]', root).forEach(sec => sec.addEventListener('toggle', () => {
    if (!sec.open || sec.dataset.done) return;
    const body = $('[data-lit-body]', sec);
    load().then(L => { sec.dataset.done = '1'; body.innerHTML = renderGuide(L, { mode: 'screen', dl: DL }); wireGuide(body, L); })
      .catch(() => { body.innerHTML = '<div class="empty">The field guide could not be loaded. Close and open this section to try again.</div>'; });
  }));
}
