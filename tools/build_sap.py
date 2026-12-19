"""Build data/sap_equipment.json from the SAP 'Dynamic List Display' equipment export (pipe table)."""
import json, re, sys
src, dst = sys.argv[1], sys.argv[2]
H = None; rows = []
for l in open(src, encoding='utf-8', errors='replace'):
    if not l.startswith('|'): continue
    c = [x.strip() for x in l.rstrip('\n').strip('|').split('|')]
    if c[1] == 'Equipment': H = c; continue
    rows.append(dict(zip(H, c)))
BAY = {'400KV GRWL 1': '404', '400KV GRWL 2': '407', '400KV LNKND 1': '410', '400KV LNKND 2': '413',
       '400KV RT1 TIE': '402', '400KV GW1 TIE': '405', '400KV GW2 TIE': '408', '400KV LK1 TIE': '411', '400KV LK2 TIE': '414',
       'ICT 1 HV': '403', 'ICT 2 HV': '406', 'ICT 1 LV': '204', 'ICT 2 LV': '203', 'REACTOR 1': '401',
       '220KV AHMDNGR': '205', '220KV BHOSE': '206', '220KV BC': '207', '220KV TBC': '208', '220KV SHRSPHL': '209',
       '220KV BHIGWAN': '210', '220KV JEUR 1': '211', '220KV JEUR 2': '212'}
def phase(d):
    m = re.search(r'(?:^|[\s(])([RYB])(?:[\s-]*PH(?:ASE)?\b)', d)
    return m.group(1) if m else ''
out = []
for x in rows:
    fl = x['Functional Location']; key = fl.split('/')[-1]
    bay = BAY.get(key, '')
    if key == 'SPARE 167MVA': bay = '200' if x['Volt Ratng'].startswith('220') else '400'
    unit = {'ICT 1 HV': 'ICT1', 'ICT 2 HV': 'ICT2', 'SPARE 167MVA': 'SPARE_ICT', 'REACTOR 1': 'BUS_REACTOR'}.get(key, '') if x['ObjectType'] in ('XMER_ICT1P', 'REACTR_BUS') else ''
    d = x['Description of Technical Object']
    out.append({'id': x['Equipment'], 'loc': x['Location'], 'desc': d, 'type': x['ObjectType'], 'cls': x['C'], 'kv': x['Volt Ratng'],
                'start': x['Start-up'], 'make': x['Manufacturer of asset'], 'sr': x['ManufSerialNo.'], 'model': x['Model number'],
                'fl': fl, 'fld': x['Description of functional location'], 'plant': x['Plnt'], 'cy': x['ConY'], 'cm': x['CM'],
                'pg': x['PG'], 'wc': x['Mn.wk.ctr'], 'cc': x['Cost Ctr'], 'sys': x['SysStatus'], 'usr': x['UserStatus'],
                'from': x['Valid From'], 'to': x['Valid To'], 'bay': bay, 'unit': unit, 'ph': phase(d)})
json.dump({'source': 'SAP PM equipment list (Dynamic List Display) dated 19.12.2026', 'count': len(out), 'items': out}, open(dst, 'w'), indent=0, ensure_ascii=False)
print(len(out), 'items;', sum(1 for o in out if o['bay']), 'mapped to bays')
