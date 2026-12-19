// Oil-history resets: after oil filtration / degassing the dissolved-gas history starts again.
// Results before the reset stay on record as history; rates, baselines and trends use only the new series.
export const RESETS = [
  { t: 'dga', unit: 'ICT2', ph: 'Y', date: '2026-10-21', when: 'Oct 2026',
    what: 'Oil filtered and HV neutral bushing connecting rod replaced',
    note: 'DGA history reset — the post-filtration series starts with the 21 Oct 2026 baseline sample. Results before this are kept as pre-filtration history; they remain relevant if the fault returns.',
    caseHref: '#/case/ict2-y-nb' },
];
export const resetOf = (t, u, ph) => RESETS.find(x => x.t === t && x.unit === u && (x.ph === ph || x.ph === '-')) || null;
export const sinceReset = (t, u, ph, rs) => { const R = resetOf(t, u, ph); return R ? rs.filter(r => (r.date || r.d) >= R.date) : rs; };
