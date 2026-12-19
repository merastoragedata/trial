# Compares the transcribed pre-commissioning notebook (data/precomm.json, 10 kV readings) with the
# diagnostic sheet's Sep 2021 records (data/karjat.json) and stores the result in precomm.json['check'].
import json, math
P = json.load(open('data/precomm.json')); D = json.load(open('data/karjat.json'))['records']
S = [r for r in D if r['t'] in ('bushing', 'winding') and r['date'] < '2021-12-31']
norm = lambda p: p.replace(' ', '').replace('.', '').replace('-', '').upper()
cut = lambda x, n: math.floor(x * 10 ** n + 1e-9) / 10 ** n
NAME = {'ICT1': 'ICT 1', 'ICT2': 'ICT 2', 'SPARE_ICT': 'Spare ICT'}
CFGN = {('HV-LV', 'UST'): 'Winding HV–LV (UST)', ('HV-LV', 'GSTg'): 'Winding HV–earth (GSTg)', ('HV-LV', 'GST'): 'Winding HV–(LV+earth) (GST)',
        ('LV-HV', 'UST'): 'Winding LV–HV (UST)', ('LV-HV', 'GSTg'): 'Winding LV–earth (GSTg)', ('LV-HV', 'GST'): 'Winding LV–(HV+earth) (GST)'}
rows = []
for key, u in P['units'].items():
    un, ph = key.split('|'); unit = NAME[un] + ('' if ph == '-' else f' {ph}')
    for b in u['bushing']:
        m = [r for r in S if r['t'] == 'bushing' and r['unit'] == un and (r['ph'] == ph or ph == '-') and norm(r['pos']) == norm(b['pos'])]
        if m: rows.append([unit, f"Bushing {b['pos']}", b['c10'], m[0]['v']['C'], b['t10'], m[0]['v']['tand'], m[0]['date']])
    for cfg, w in zip(P['cfg'], u['winding']):
        m = [r for r in S if r['t'] == 'winding' and r['unit'] == un and (r['ph'] == ph or ph == '-') and r['pos'] == cfg[1] and r['mode'] == cfg[2]]
        if m: rows.append([unit, CFGN[(cfg[1], cfg[2])], w[3], m[0]['v']['C'], w[2], m[0]['v']['tand'], m[0]['date']])
VERD = {
 ('ICT 1 B', 'Winding LV–earth (GSTg)'): ['notebook', 'GST 9104 − UST 2381 = 6723 pF, so the notebook’s 6726 is right; the sheet has two digits swapped (6762).', 'Corrected in sheet (19 Dec 2026)'],
 ('ICT 2 R', 'Bushing HV'): ['sheet', 'The same bushing reads 537.0 pF at 5 kV, and 537–540 pF in every later test, so the sheet’s 536 is right; 526.8 in the notebook is a slip for 536.8 (corrected in the portal).', 'None — sheet is right'],
 ('ICT 2 R', 'Winding LV–earth (GSTg)'): ['notebook', 'GST tan δ 0.314 % = (2465 × 0.247 + 7435 × tan δ) ÷ 9896 gives tan δ = 0.336 %, so the notebook is right; the sheet’s 0.32 was wrong.', 'Corrected in sheet (19 Dec 2026)'],
 ('ICT 2 B', 'Winding LV–earth (GSTg)'): ['notebook', 'GST 9396 − UST 2420 = 6976 pF, so the notebook’s 6979 is right; the sheet’s 6879 is a typing error.', 'Corrected in sheet (19 Dec 2026)'],
 ('SPARE_ICT', ''): None,
 ('Spare ICT', 'Winding HV–LV (UST)'): ['notebook', 'The notebook page, zoomed, clearly reads 2457 (the 7 is written the same as in 6171 above it). The sheet’s 2451 was a typing error; the difference is only 0.24 % and changes no assessment.', 'Corrected in sheet (19 Dec 2026)'],
}
# Sheet values before the corrections of 19 Dec 2026 (the sheet now holds the notebook values)
OLD = {('ICT 1 B', 'Winding LV–earth (GSTg)'): (6762, 0.26), ('ICT 2 R', 'Winding LV–earth (GSTg)'): (7435, 0.32),
       ('ICT 2 B', 'Winding LV–earth (GSTg)'): (6879, 0.30), ('Spare ICT', 'Winding HV–LV (UST)'): (2451, 0.23)}
out = []; n_same = n_round = 0
for unit, item, c, sc, t, st, date in rows:
    fixed = (unit, item) in OLD
    if fixed: sc, st = OLD[(unit, item)]
    cOK = abs(sc - c) < 0.6 or abs(sc - cut(c, 0)) < 0.01
    tOK = abs(st - t) < 0.0015 or abs(st - cut(t, 2)) < 0.0005
    tR = abs(st - round(t, 2)) < 0.0005
    if cOK and (tOK or tR): st_ = 'same'; n_same += 1
    else: st_ = 'fixed' if fixed else 'diff'
    v = VERD.get((unit, item)) if st_ != 'same' else None
    out.append({'unit': unit, 'item': item, 'cN': c, 'cS': sc, 'tN': t, 'tS': st, 'date': date, 's': st_, 'who': v[0] if v else '', 'why': v[1] if v else '', 'act': v[2] if v else ''})
P['check'] = {'n': len(out), 'same': n_same, 'rows': out}
for u in P['units'].values():
    for b in u['bushing']:
        if b['sr'] == 'S74216' and b['c10'] == 526.8:
            b['c10'] = 536.8; b['note'] = '10 kV C1 written 526.8 in the notebook; the 5 kV reading (537.0), the sheet (536) and every later test (537–540) show it is 536.8'
json.dump(P, open('data/precomm.json', 'w'), ensure_ascii=False, indent=1)
print(len(out), 'compared,', n_same, 'same'); [print(o['unit'], o['item'], o['who']) for o in out if o['s'] == 'diff']
