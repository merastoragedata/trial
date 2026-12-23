// Major works register: equipment problems and the major work done on them, newest first.
// Each entry opens its case report; the full case file (HTML, with every attachment) is on Drive.
import { esc } from './ui.js?v=20261223.1024';
import { IC } from './icons.js?v=20261223.1024';

export const WORKS = [
  { id: 'ict2-y-nb', period: 'Sep – Dec 2026', start: '2026-09-19', eq: 'ICT-2 · Y-phase unit', eqHref: '#/pu/ICT2/Y',
    title: 'HV neutral bushing hotspot and abnormal DGA',
    work: 'Neutral bushing connecting rod replaced and oil filtered (Oct 2026); post-maintenance tests on 21–22 Oct 2026; DGA history reset from the post-filtration baseline.',
    status: 'Under watch', statusNote: 'gassing has resumed after filtration, still below limits · resample DGA within 1–2 months',
    report: '#/case/ict2-y-nb',
    file: 'https://drive.google.com/file/d/1L7XAc1NbCFYPc8LOiaISXls1zYpeQujA/view',
    folder: 'https://drive.google.com/drive/folders/1ZkY1cHSFNmn1fLkpuh4WABrlZFGrNbsm' },
];
export const workOf = (id) => WORKS.find(w => w.id === id);
export const caseFileBtn = (w, cls = 'btn') => `<a class="${cls}" href="${w.file}" target="_blank" rel="noopener">${IC.doc || ''} Open case file (HTML, with attachments)</a>`;

export function worksPage(mount, heroHead, setCrumbs) {
  setCrumbs([['Major works']]);
  mount.innerHTML = heroHead('Equipment history', 'Major works',
    'Equipment problems and the major work done on them, newest first. Open an entry for its case report: sequence of events, test results before and after the work, and open points. The case file opens with every report and attachment.')
    + `<section class="card mt"><div class="card-b"><div class="tbl-wrap"><table class="t wk"><thead><tr><th style="width:56px">Sr</th><th style="width:150px">Period</th><th style="width:200px">Equipment</th><th>Problem and work done</th><th style="width:220px">Status</th><th style="width:250px"></th></tr></thead><tbody>
      ${WORKS.map((w, i) => `<tr><td class="r">${i + 1}</td><td>${esc(w.period)}</td><td><a href="${w.eqHref}"><b>${esc(w.eq)}</b></a></td>
        <td><a class="wk-t" href="${w.report}"><b>${esc(w.title)}</b></a><div class="wk-w">${esc(w.work)}</div></td>
        <td><span class="wk-s">${esc(w.status)}</span><div class="wk-w">${esc(w.statusNote)}</div></td>
        <td><div class="wk-b"><a class="btn sm pri" href="${w.report}">${IC.arrow} Open report</a>${caseFileBtn(w, 'btn sm')}</div></td></tr>`).join('')}
    </tbody></table></div></div></section>`;
}
