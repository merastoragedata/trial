# Builds data/xtests.json: record formats for the additional (recommended) tests listed in the
# "Pending Tests" tab of the diagnostic sheet. One folder per test in the store.
import json
TF = ['ICT1|R', 'ICT1|Y', 'ICT1|B', 'ICT2|R', 'ICT2|Y', 'ICT2|B', 'SPARE_ICT|-', 'BUS_REACTOR|-']
TAPS = [str(i) for i in range(1, 9)] + ['9a', '9b', '9c'] + [str(i) for i in range(10, 18)]
LINES400, LINES220 = ['404', '407', '410', '413'], ['205', '206', '209', '210', '211', '212']
CVT = [f'{b}|{p}' for b in LINES400 + LINES220 for p in 'RYB'] + [f'BUS400-{n}|{p}' for n in ('I', 'II') for p in 'RYB'] + [f'BUS220-{n}|{p}' for n in ('I', 'II') for p in 'RYB']
num = lambda k, l, u='', dp=2, **o: {'k': k, 'label': l, 'unit': u, 'type': 'num', 'dp': dp, **o}
txt = lambda k, l, **o: {'k': k, 'label': l, 'type': 'text', **o}
sel = lambda k, l, opts, **o: {'k': k, 'label': l, 'type': 'select', 'opts': opts, **o}
calc = lambda k, l, f, u='', dp=2: {'k': k, 'label': l, 'unit': u, 'type': 'calc', 'f': f, 'dp': dp}
PDF = {'k': 'report', 'label': 'Signed test report (PDF / scan)', 'accept': '.pdf,image/*', 'req': True}
RAW = lambda l, acc: {'k': 'raw', 'label': l, 'accept': acc, 'req': True}
PHOTO = {'k': 'photo', 'label': 'Photos of set-up / nameplate', 'accept': 'image/*', 'req': False}
T = [
 {'id': 'cvt', 'name': 'CVT / PT capacitance & tan δ', 'short': 'CVT C & tan δ', 'eq': 'Line CVTs and bus PTs', 'scope': 'list', 'items': CVT,
  'freq': 'Every 2 years (and before return to service after any fault)', 'std': ['IEC 61869-5', 'IEC 60358', 'CEA / CBIP manual on maintenance of CVTs'],
  'head': [txt('make', 'CVT make / type'), txt('sr', 'CVT Sr no.'), num('ratedC', 'Nameplate total capacitance', 'pF', 0), num('oiltemp', 'Ambient / CVT temperature', '°C', 1)],
  'table': {'rows': ['C1 (top stack)', 'C2 (middle stack)', 'C3 (bottom stack)', 'Total stack', 'EMU / intermediate PT'], 'rowLabel': 'Element',
   'cols': [sel('mode', 'Mode', ['UST', 'GST', 'GSTg']), num('kv', 'Test V', 'kV', 1), num('Cn', 'Nameplate C', 'pF', 0), num('C', 'Measured C', 'pF', 1), calc('dC', 'ΔC', '(C-Cn)/Cn*100', '%', 2), num('tand', 'tan δ', '%', 3)]},
  'guide': ['ΔC within ±2 %: normal · 2–3 %: re-test, test more often · above 3 %: replace (element failure in the stack)', 'tan δ up to 0.5 %: normal for oil-paper stacks; a rising trend matters more than the value'],
  'files': [PDF, RAW('Test-kit file (export from the tan δ kit)', '*'), PHOTO]},
 {'id': 'dcrm', 'name': 'CB dynamic contact resistance (DCRM)', 'short': 'CB DCRM', 'eq': '400 kV and 220 kV circuit breakers', 'scope': 'cb',
  'freq': 'Every 2 years for SF₆ breakers, and after any major overhaul or heavy fault interruption', 'std': ['IEC 62271-100', 'IEEE C37.10', 'CIGRE TB 304'],
  'head': [txt('make', 'CB make / type'), txt('sr', 'CB Sr no.'), num('ops', 'Operation counter', '', 0), num('sf6', 'SF₆ pressure at test (20 °C)', 'bar', 2), num('Itest', 'Injected current', 'A', 0)],
  'table': {'rows': ['R-pole', 'Y-pole', 'B-pole'], 'rowLabel': 'Pole',
   'cols': [num('Rs', 'Static CRM', 'µΩ', 1), num('Rm', 'Main contact R (DCRM)', 'µΩ', 1), num('Ra', 'Arcing contact R', 'µΩ', 0), num('wipe', 'Arcing contact wipe', 'mm', 1), num('travel', 'Total travel', 'mm', 1), num('vC', 'Close speed', 'm/s', 2), num('vO', 'Open speed', 'm/s', 2), num('tO', 'Open time', 'ms', 1)]},
  'guide': ['Main contact resistance and arcing-contact wipe compared with the maker’s values and the first (baseline) signature', 'A shortened arcing-contact wipe or a spiky / rising arcing-contact resistance points to arcing-contact erosion'],
  'files': [PDF, RAW('DCRM signature file (kit export)', '*'), PHOTO]},
 {'id': 'battery', 'name': 'Battery capacity (discharge) test', 'short': 'Battery capacity', 'eq': 'Station batteries', 'scope': 'list', 'items': ['220V-1', '220V-2', '48V'],
  'freq': 'At commissioning, then every 2 years; every year once capacity falls below 90 % or the battery is near end of life', 'std': ['IEEE 450 (lead-acid) / IEEE 1106 (Ni-Cd)', 'IEC 60896-11', 'IS 1651'],
  'head': [sel('chem', 'Type', ['Lead-acid (flooded)', 'VRLA', 'Ni-Cd']), num('cells', 'Number of cells', '', 0), num('Ah', 'Rated capacity (C10)', 'Ah', 0), num('Idis', 'Discharge current', 'A', 1), num('Vend', 'End cell voltage', 'V', 2), num('Tel', 'Electrolyte temperature', '°C', 1), num('Trated', 'Rated duration', 'h', 1), num('Tact', 'Actual duration to end voltage', 'h', 2), calc('cap', 'Capacity', 'Tact/Trated*100', '%', 1)],
  'table': {'rows': ['Start', '1 h', '2 h', '3 h', '4 h', '5 h', '6 h', '7 h', '8 h', '9 h', '10 h'], 'rowLabel': 'Time',
   'cols': [num('Vb', 'Battery voltage', 'V', 1), num('I', 'Current', 'A', 1), num('Vmin', 'Lowest cell', 'V', 3), txt('cell', 'Lowest cell no.'), num('Ta', 'Pilot cell temp', '°C', 1)]},
  'guide': ['Capacity ≥ 90 %: good · 80–90 %: test every year · below 80 %: replace the battery (IEEE 450)', 'Record every cell voltage at least hourly (attach the cell-wise sheet)'],
  'files': [PDF, RAW('Cell-wise voltage sheet / discharge-unit log', '.xlsx,.xls,.csv,.pdf,*'), PHOTO]},
 {'id': 'earth', 'name': 'Earth resistance', 'short': 'Earth resistance', 'eq': 'Earth grid and earth pits', 'scope': 'list', 'items': ['YARD400', 'YARD220', 'YARD33', 'CR'],
  'freq': 'Every year, in the dry season (before monsoon)', 'std': ['IEEE 81', 'IEEE 80', 'IS 3043'],
  'head': [sel('method', 'Method', ['Fall of potential (3-pole)', '4-pole Wenner (soil resistivity)', 'Clamp-on', 'High-current injection']), sel('soil', 'Soil condition', ['Dry', 'Moist', 'Wet']), num('dC', 'Current probe distance', 'm', 0)],
  'table': {'free': True, 'rowLabel': 'Pit / point', 'cols': [txt('pit', 'Pit / point'), num('dP', 'Potential probe distance', 'm', 1), num('R', 'Resistance', 'Ω', 2), txt('cond', 'Pit condition')]},
  'guide': ['EHV substation earth grid: 1 Ω or less (IS 3043 / CBIP)', 'Individual pits compared year on year; a rising value points to a corroded or loose connection'],
  'files': [PDF, {'k': 'layout', 'label': 'Pit layout / location sketch', 'accept': '.pdf,image/*', 'req': False}, PHOTO]},
 {'id': 'oltc', 'name': 'OLTC tap continuity & dynamic winding resistance', 'short': 'OLTC continuity', 'eq': 'ICT on-load tap changers', 'scope': 'list', 'items': TF[:7],
  'freq': 'Every 2 years, and after OLTC maintenance', 'std': ['IEC 60076-1', 'IEEE C57.152', 'CIGRE TB 445'],
  'head': [txt('oltc', 'OLTC make / type'), num('opc', 'OLTC operation counter', '', 0), num('Itest', 'Test current', 'A', 1), num('Toil', 'Top-oil temperature', '°C', 1), sel('wdg', 'Winding measured', ['HV–N (series + common)', 'IV–N (common)'])],
  'table': {'rows': TAPS, 'rowLabel': 'Tap',
   'cols': [num('R', 'Winding resistance', 'mΩ', 3), num('ripple', 'Ripple during transition', '%', 1), num('tt', 'Transition time', 'ms', 1), sel('cont', 'Continuity', ['OK', 'Open / break', 'Not tested'])]},
  'guide': ['No open circuit during any tap change; transition time and ripple similar on every tap and phase', 'Winding resistance changes evenly from tap to tap; compare phases at the same tap (within 2 %)'],
  'files': [PDF, RAW('Kit file with transition graphs', '*'), PHOTO]},
 {'id': 'dfr', 'name': 'Dielectric frequency response (DFR / FDS)', 'short': 'DFR', 'eq': 'ICTs and bus reactor', 'scope': 'list', 'items': TF,
  'freq': 'At commissioning (baseline), then every 4–5 years or when tan δ or moisture rises', 'std': ['IEEE C57.161', 'CIGRE TB 254 & TB 414', 'IEC 60422 (oil)'],
  'head': [num('Toil', 'Top-oil temperature', '°C', 1), num('Twdg', 'Winding temperature', '°C', 1), num('kv', 'Test voltage', 'V', 0), txt('frange', 'Frequency range', placeholder='1 kHz – 1 mHz')],
  'table': {'rows': ['CHL (UST)', 'CH (GST guard)', 'CL (GST guard)', 'CHL (UST) · IV–LV'], 'rowLabel': 'Insulation',
   'cols': [num('C', 'Capacitance', 'pF', 1), num('tdf', 'tan δ at 50 Hz', '%', 3), num('td1', 'tan δ at 1 Hz', '%', 3), num('td01', 'tan δ at 0.1 Hz', '%', 3), num('moist', 'Moisture in cellulose', '%', 2), num('cond', 'Oil conductivity', 'pS/m', 2)]},
  'guide': ['Moisture in solid insulation (XY model): below 1 % dry · 1–2 % moderately wet · 2–3 % wet · above 3 % very wet (IEEE C57.161 / CIGRE TB 254)', 'Keep the raw file — later results are judged against this curve'],
  'files': [PDF, RAW('Raw DFR file (instrument export)', '*'), PHOTO]},
 {'id': 'exc', 'name': 'Excitation (magnetising) current', 'short': 'Excitation current', 'eq': 'ICTs and bus reactor', 'scope': 'list', 'items': TF,
  'freq': 'Every 4 years with the winding tests, and after a through-fault, transport or relocation', 'std': ['IEEE C57.152', 'IEC 60076-1'],
  'head': [num('kv', 'Test voltage', 'kV', 1), sel('wdg', 'Energised winding', ['HV (400 kV)', 'IV (220 kV)'])],
  'table': {'rows': ['1', '9b', '17'], 'rowLabel': 'Tap',
   'cols': [num('I', 'Current', 'mA', 2), num('W', 'Watts', 'W', 1), num('L', 'Inductance', 'H', 1), num('Iprev', 'Previous / pre-commissioning', 'mA', 2), calc('dI', 'Change', '(I-Iprev)/Iprev*100', '%', 1)]},
  'guide': ['Same phase, same tap, same voltage: within about 10 % of the previous or pre-commissioning value', 'Phase pattern of a 3-phase bank of single-phase units: all three similar (no high-low-high pattern expected)'],
  'files': [PDF, RAW('Kit file', '*'), PHOTO]},
 {'id': 'irpi', 'name': 'Insulation resistance & polarisation index (IR / PI)', 'short': 'IR / PI', 'eq': 'ICTs and bus reactor', 'scope': 'list', 'items': TF,
  'freq': 'Every year, and before re-energising after a long outage or repair', 'std': ['IEEE C57.152', 'IEEE 43 (method)', 'IS 2026'],
  'head': [num('kv', 'Test voltage', 'kV DC', 1), num('Toil', 'Top-oil temperature', '°C', 1)],
  'table': {'rows': ['HV–E', 'IV–E', 'LV–E', 'HV–IV', 'HV–LV', 'IV–LV', 'Core–E', 'Core–frame'], 'rowLabel': 'Insulation',
   'cols': [num('R15', 'IR 15 s', 'MΩ', 0), num('R60', 'IR 60 s', 'MΩ', 0), num('R600', 'IR 600 s', 'MΩ', 0), calc('DAR', 'DAR (60/15)', 'R60/R15', '', 2), calc('PI', 'PI (600/60)', 'R600/R60', '', 2)]},
  'guide': ['PI above 2: good · 1.25–2: acceptable · below 1.25: investigate (moisture / contamination) — IEEE C57.152 guide values', 'Core insulation: above 100 MΩ at 1 kV (new) — below 1 MΩ needs attention'],
  'files': [PDF, RAW('Kit export / readings sheet', '*'), PHOTO]},
]
COMMON = [{'k': 'date', 'label': 'Date of test', 'type': 'date', 'req': True}, {'k': 'eq', 'label': 'Equipment', 'type': 'eq', 'req': True},
  sel('reason', 'Reason', ['Routine (periodic)', 'Pre-commissioning', 'After fault / trip', 'After repair / overhaul', 'Special / investigation'], req=True),
  num('amb', 'Ambient temperature', '°C', 1), num('rh', 'Relative humidity', '%', 0), sel('wx', 'Weather', ['Clear', 'Cloudy', 'Humid', 'Rain', 'Windy']),
  txt('kit', 'Test kit make & model', req=True), txt('kitsr', 'Kit Sr no.'), {'k': 'cal', 'label': 'Kit calibration valid till', 'type': 'date'},
  txt('by', 'Tested by', req=True), txt('wit', 'Witnessed by')]
TAIL = [sel('verdict', 'Result', ['Satisfactory', 'Monitor', 'Planned action', 'Priority action'], req=True), {'k': 'rem', 'label': 'Remarks / observations', 'type': 'area'}]
EQN = {'220V-1': '220 V battery set 1', '220V-2': '220 V battery set 2', '48V': '48 V battery set', 'YARD400': '400 kV yard', 'YARD220': '220 kV yard', 'YARD33': '33 kV yard', 'CR': 'Near control room',
  'BUS400-I': '400 kV Bus I PT / CVT', 'BUS400-II': '400 kV Bus II PT / CVT', 'BUS220-I': '220 kV Main Bus I PT', 'BUS220-II': '220 kV Main Bus II PT'}
out = {'title': 'Additional tests (recommended)', 'source': "'Pending Tests' tab of Diagnostic Test Data Karjat (18 Dec 2026)",
  'note': 'Record formats follow the standards named on each test. Guide values are the usual industry benchmarks; where the MSETCL circular gives a limit, the circular applies.',
  'folder': 'xtests/{ss}/{test}/{equipment}/{date}_{record}/', 'common': COMMON, 'tail': TAIL, 'eqNames': EQN, 'tests': T}
json.dump(out, open('data/xtests.json', 'w'), ensure_ascii=False, indent=1)
print(len(T), 'tests')
