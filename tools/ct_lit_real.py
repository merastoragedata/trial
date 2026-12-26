"""Realistic, animated connection scenes and the step-by-step head build for the CT field guide (used by tools/build_ct_literature.py).

Each scene: the test set as a real instrument (case, handle, display, sockets), the live-tank CT
(tank head, P1/P2 pads, porcelain column, base, terminal box) and a zoomed terminal box (S1 S2 S3 of one
core, tap C, earth E, link C-E). Leads are drawn as cables with clips.
Static state (PDF, Word, reduced motion) = final display reading, set with presentation attributes;
css/ctguide.css animates the classes cgx-* on screen (display steps, current flow, knob, lamp, glow)."""
from html import escape as E

W, H = 1000, 560
RED, BLUE, BLK, GRN, COP = '#D33A2C', '#1F6FB2', '#2A2F36', '#2E8B57', '#C8501E'
F = "font-family=\"'Fira Sans',Arial,sans-serif\""
M = "font-family=\"'Fira Code',monospace\""

DEFS = '''<defs>
<linearGradient id="gxCase" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A4554"/><stop offset="1" stop-color="#1E2530"/></linearGradient>
<linearGradient id="gxTank" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E4E9EF"/><stop offset=".55" stop-color="#AEB9C5"/><stop offset="1" stop-color="#7C8896"/></linearGradient>
<linearGradient id="gxPorc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8E9AA7"/><stop offset=".4" stop-color="#EEF2F6"/><stop offset="1" stop-color="#9AA6B3"/></linearGradient>
<linearGradient id="gxSteel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7F8B98"/><stop offset=".5" stop-color="#C3CCD5"/><stop offset="1" stop-color="#7F8B98"/></linearGradient>
<linearGradient id="gxPad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F1F4F7"/><stop offset="1" stop-color="#A9B4BF"/></linearGradient>
<radialGradient id="gxGlow"><stop offset="0" stop-color="#FF9A55" stop-opacity=".55"/><stop offset="1" stop-color="#FF9A55" stop-opacity="0"/></radialGradient>
<pattern id="gxBraid" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#B8742E"/><path d="M0 8L8 0M-2 2L2-2M6 10L10 6" stroke="#F2C48A" stroke-width="1.6"/></pattern>
</defs>'''


def t(x, y, s, size=16, fill='#17263A', anchor='start', weight=400, extra=''):
    return f'<text x="{x}" y="{y}" {F} font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}"{extra}>{E(s)}</text>'


# ---------------------------------------------------------------- the CT
CX = 560
P1, P2 = (433, 118), (687, 118)                      # pad centres
TB = {'S1': 744, 'S2': 790, 'S3': 836, 'C': 892, 'E': 938}   # terminal centres in the zoom
TOPS, BOTS = 318, 366                                  # top / bottom screw rows


def ct(field=False, coil=False, pri=False, link='closed', shorted=True, tap=True):
    o = []
    if field:
        o.append(f'<ellipse class="cgx-field" cx="{CX}" cy="250" rx="190" ry="250" fill="url(#gxGlow)" opacity="0"/>')
    o.append(f'<rect x="458" y="500" width="204" height="18" rx="3" fill="#CBD2DA"/><path d="M440 518H680" stroke="#9AA5B1" stroke-width="2"/>')
    # base, terminal box, earth strap
    o.append(f'<rect x="500" y="440" width="120" height="60" rx="4" fill="url(#gxSteel)" stroke="#5C6875" stroke-width="1.5"/>')
    o.append(f'<rect x="604" y="446" width="58" height="48" rx="4" fill="#B7C0CA" stroke="#5C6875" stroke-width="1.5"/><path d="M612 452v36" stroke="#7C8896" stroke-width="1.5"/><circle cx="654" cy="470" r="2.5" fill="#5C6875"/>')
    o.append(f'<path d="M508 500v18" stroke="{GRN}" stroke-width="4"/><path d="M508 500v18" stroke="#E8C547" stroke-width="4" stroke-dasharray="5 5"/>')
    # column
    o.append(f'<rect x="547" y="180" width="26" height="262" fill="#9AA6B3"/>')
    for i in range(13):
        y = 192 + i * 19.5; rx = 46 if i % 2 == 0 else 37
        o.append(f'<ellipse cx="{CX}" cy="{y:.1f}" rx="{rx}" ry="7.5" fill="url(#gxPorc)" stroke="#7A8693" stroke-width="1"/>')
    o.append(f'<rect x="526" y="166" width="68" height="16" rx="3" fill="url(#gxSteel)" stroke="#5C6875"/><rect x="522" y="428" width="76" height="14" rx="3" fill="url(#gxSteel)" stroke="#5C6875"/>')
    # head
    o.append(f'<path d="M440 126 C440 70 500 58 {CX} 58 C620 58 680 70 680 126 C680 160 640 172 {CX} 172 C480 172 440 160 440 126Z" fill="url(#gxTank)" stroke="#5C6875" stroke-width="1.8"/>')
    o.append(f'<rect x="540" y="34" width="40" height="26" rx="6" fill="url(#gxSteel)" stroke="#5C6875" stroke-width="1.5"/><rect x="550" y="40" width="20" height="14" rx="2" fill="#DDEBF7" stroke="#5C6875"/><rect x="550" y="47" width="20" height="7" fill="#7FB2E5"/>')
    # cut-away window with cores and the primary bar
    o.append(f'<ellipse cx="{CX}" cy="120" rx="92" ry="34" fill="#F6F1EA" stroke="#5C6875" stroke-width="1.2" stroke-dasharray="4 3"/>')
    for i, x in enumerate((504, 532, 560, 588, 616)):
        o.append(f'<ellipse class="cgx-ring" style="--i:{i}" cx="{x}" cy="120" rx="9" ry="26" fill="none" stroke="#6A4FB3" stroke-width="3" opacity=".75"/>')
    o.append(f'<path d="M446 118H674" stroke="{COP}" stroke-width="9" stroke-linecap="round"/>')
    if pri:
        o.append(f'<path class="cgx-flow" d="M446 118H674" stroke="#FFE2CC" stroke-width="3" stroke-dasharray="7 18" stroke-opacity="0" fill="none"/>')
    for (x, y), n in ((P1, 'P1'), (P2, 'P2')):
        o.append(f'<rect x="{x-14}" y="{y-12}" width="28" height="24" rx="3" fill="url(#gxPad)" stroke="#5C6875" stroke-width="1.5"/><circle cx="{x-5}" cy="{y}" r="2.6" fill="#5C6875"/><circle cx="{x+5}" cy="{y}" r="2.6" fill="#5C6875"/>')
    o.append(t(P1[0] - 12, P1[1] + 40, 'P1', 18, COP, 'end', 700) + t(P2[0] + 12, P2[1] + 40, 'P2', 18, COP, 'start', 700))
    o.append(t(466, 300, 'Oil-paper', 15, '#5B6B7E', 'end') + t(466, 319, 'insulation', 15, '#5B6B7E', 'end'))
    # zoom cone and terminal box view
    o.append('<path d="M662 446L708 222M662 494L708 508" stroke="#8B96A3" stroke-width="1.4" stroke-dasharray="5 4" fill="none"/>')
    o.append('<rect x="708" y="214" width="276" height="300" rx="14" fill="#F4F6F9" stroke="#8B96A3" stroke-width="1.6"/>')
    o.append(t(724, 240, 'Terminal box', 16, '#17263A', 'start', 600))
    # core winding with taps to S1 S2 S3
    cl = 'cgx-coil' if coil else ''
    o.append(f'<g class="{cl}"><rect x="732" y="262" width="116" height="20" rx="3" fill="#B86A2C" stroke="#7A3F12"/>' + ''.join(f'<path d="M{738+k*8} 262l6 20" stroke="#E7B27C" stroke-width="2"/>' for k in range(14)) + '</g>')
    o.append(t(790, 256, 'One core', 14, '#5B6B7E', 'middle'))
    for n in ('S1', 'S2', 'S3'):
        x = TB[n]; xs = {'S1': 736, 'S2': 790, 'S3': 844}[n]
        o.append(f'<path d="M{xs} 282V296H{x}V{TOPS}" stroke="#B86A2C" stroke-width="2.4" fill="none"/>')
    if tap:
        o.append(f'<path d="M{TB["C"]} 262V{TOPS}" stroke="{BLUE}" stroke-width="2" stroke-dasharray="5 3"/>' + t(TB['C'] + 4, 256, 'Tap screen', 13.5, '#5B6B7E', 'middle'))
    # DIN rail and terminals
    o.append('<rect x="722" y="336" width="248" height="14" rx="2" fill="#9AA5B1"/>')
    for n, x in TB.items():
        fill = '#D3E9DA' if n == 'E' else '#F3E7C2' if n == 'C' else '#D5DCE3'
        o.append(f'<rect x="{x-19}" y="302" width="38" height="78" rx="4" fill="{fill}" stroke="#6B7785" stroke-width="1.4"/>')
        for yy in (TOPS, BOTS):
            o.append(f'<circle cx="{x}" cy="{yy}" r="7" fill="#EEF1F4" stroke="#56626F" stroke-width="1.6"/><path d="M{x-4} {yy}h8" stroke="#56626F" stroke-width="1.6"/>')
        o.append(t(x, 347, n, 15, '#17263A', 'middle', 700))
    # earth on E
    ex = TB['E']
    o.append(f'<path d="M{ex+19} 342H968V372M958 372h20M961 378h14M965 384h6" stroke="{GRN}" stroke-width="2.2" fill="none"/>')
    # link C-E
    cx_, y = TB['C'], 390
    if link == 'closed':
        o.append(f'<path d="M{cx_} {BOTS}V{y}H{ex}V{BOTS}" stroke="#B8862E" stroke-width="5" fill="none" stroke-linejoin="round"/>')
    elif link == 'open':
        o.append(f'<path d="M{ex} {BOTS}V{y}L{cx_+12} {y+16}" stroke="#B8862E" stroke-width="5" fill="none" stroke-linecap="round"/>')
    if shorted == 'core':
        o.append(f'<path d="M{TB["S1"]} {BOTS}V{y+16}H{TB["S3"]}V{BOTS}M{TB["S2"]} {BOTS}V{y+16}" stroke="#7A5A12" stroke-width="3" fill="none"/>')
    elif shorted:
        o.append(f'<path d="M{TB["S1"]} {BOTS}V{y+16}H{TB["S3"]}V{BOTS}M{TB["S2"]} {BOTS}V{y+16}M{TB["S3"]} {y+16}H{ex+12}V{y-30}H{ex+19}" stroke="{GRN}" stroke-width="3" fill="none" stroke-dasharray="7 4"/>')
    return ''.join(o)


# ---------------------------------------------------------------- the test set
IX, IY, IW, IH = 22, 150, 290, 330


def instrument(name, sockets, reads, lamp=False, knob=None, gauge=False):
    """sockets: [(label, colour)]; reads: 3 x (main, sub). knob: None | 'up' | 'down'."""
    o = [f'<path d="M{IX+70} {IY+2}V{IY-22}H{IX+IW-70}V{IY+2}" stroke="#3A4452" stroke-width="11" fill="none" stroke-linejoin="round"/>',
         f'<rect x="{IX}" y="{IY}" width="{IW}" height="{IH}" rx="18" fill="url(#gxCase)" stroke="#10151C" stroke-width="2"/>']
    for x, y in ((IX - 4, IY - 4), (IX + IW - 26, IY - 4), (IX - 4, IY + IH - 26), (IX + IW - 26, IY + IH - 26)):
        o.append(f'<rect x="{x}" y="{y}" width="30" height="30" rx="9" fill="#E8B323" stroke="#9C7410"/>')
    o.append(f'<rect x="{IX+16}" y="{IY+16}" width="{IW-32}" height="{IH-32}" rx="10" fill="#3C4757"/>')
    o.append(t(IX + 32, IY + 44, name, 17, '#FFFFFF', 'start', 600))
    dx, dy, dw, dh = IX + 30, IY + 58, IW - 60, 84
    if gauge:
        import math
        cx, cy = dx + dw / 2, dy + dh - 10
        o.append(f'<rect x="{dx}" y="{dy}" width="{dw}" height="{dh}" rx="6" fill="#F7F3E8" stroke="#5A6B7C" stroke-width="2"/>')
        o.append(f'<path d="M{cx-52:.1f} {cy-30} A60 60 0 0 1 {cx+52:.1f} {cy-30}" stroke="#17263A" stroke-width="2" fill="none"/>')
        for a, s_ in ((-62, '−'), (62, '+')):
            r = math.radians(a - 90)
            o.append(f'<text x="{cx + 74 * math.cos(r):.1f}" y="{cy + 74 * math.sin(r) + 8:.1f}" {F} font-size="20" font-weight="700" fill="#17263A" text-anchor="middle">{s_}</text>')
        o.append(f'<path d="M{cx} {cy-58}v8" stroke="#17263A" stroke-width="2"/>')
        o.append(f'<path class="cgx-needle" d="M{cx} {cy}L{cx} {cy-54}" stroke="{RED}" stroke-width="3" stroke-linecap="round" transform="rotate(34)" style="transform-origin:{cx}px {cy}px"/>')
        o.append(f'<circle cx="{cx}" cy="{cy}" r="6" fill="#17263A"/>')
    else:
        o.append(f'<rect x="{dx}" y="{dy}" width="{dw}" height="{dh}" rx="6" fill="#0E2A22" stroke="#5A6B7C" stroke-width="2"/>')
        for i, (a, b) in enumerate(reads):
            op = '1' if i == 2 else '0'
            o.append(f'<g class="cgx-r{i+1}" opacity="{op}"><text x="{dx+dw/2}" y="{dy+40}" {M} font-size="25" font-weight="600" fill="#7CF5B8" text-anchor="middle">{E(a)}</text><text x="{dx+dw/2}" y="{dy+66}" {M} font-size="15" fill="#A9E9C9" text-anchor="middle">{E(b)}</text></g>')
    # lamp and knob
    ly = IY + 188
    if lamp:
        o.append(f'<circle class="cgx-lamp" cx="{IX+50}" cy="{ly}" r="10" fill="#E23B2E" stroke="#7A1810" stroke-width="2"/>' + t(IX + 50, ly + 30, 'HV on', 13.5, '#FFD6CF', 'middle'))
    if knob:
        kx, ky = IX + 62, IY + 268
        o.append(f'<circle cx="{kx}" cy="{ky}" r="25" fill="#1B2129" stroke="#8D99A6" stroke-width="2"/><g class="cgx-knob {"rev" if knob == "down" else ""}" style="transform-origin:{kx}px {ky}px" transform="rotate({60 if knob == "up" else -70})"><path d="M{kx} {ky}V{ky-20}" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/></g>' + t(kx, ky + 44, 'Voltage', 13, '#C9D5E2', 'middle'))
    # sockets on the right edge
    pos = []
    n = len(sockets); y0 = IY + 178; step = 44 if n > 3 else 54
    for i, (lab, col) in enumerate(sockets):
        x, y = IX + IW - 34, y0 + i * step
        o.append(f'<circle cx="{x}" cy="{y}" r="13" fill="{col}" stroke="#0B0F14" stroke-width="2"/><circle cx="{x}" cy="{y}" r="5" fill="#0B0F14"/>' + t(x - 22, y + 5, lab, 15.5, '#FFFFFF', 'end', 500))
        pos.append((x, y))
    # earth of the set
    o.append(f'<path d="M{IX+40} {IY+IH}V530M{IX+28} 530h24M{IX+32} 536h16M{IX+36} 542h8" stroke="{GRN}" stroke-width="3" fill="none"/>')
    return ''.join(o), pos


# ---------------------------------------------------------------- leads
def cable(pts, col, rev=False, delay=0):
    d = 'M' + ' L'.join(f'{x} {y}' for x, y in pts)
    (x1, y1), (x2, y2) = pts[-2], pts[-1]
    vert = x1 == x2
    clip = (f'<rect x="{x2-6}" y="{y2-2 if y2 < y1 else y2-16}" width="12" height="18" rx="3" fill="{col}" stroke="#0B0F14" stroke-width="1.5"/>' if vert
            else f'<rect x="{x2-16 if x1 < x2 else x2-2}" y="{y2-6}" width="18" height="12" rx="3" fill="{col}" stroke="#0B0F14" stroke-width="1.5"/>')
    return (f'<g class="cgx-lead" style="--d:{delay}"><path class="cgx-cab" pathLength="1" d="{d}" stroke="#0B0F14" stroke-width="8.5" fill="none" stroke-linejoin="round"/>'
            f'<path class="cgx-cab" pathLength="1" d="{d}" stroke="{col}" stroke-width="5.5" fill="none" stroke-linejoin="round"/>'
            f'<path class="cgx-flow{" rev" if rev else ""}" d="{d}" stroke="#FFFFFF" stroke-width="2.4" stroke-dasharray="6 20" stroke-linecap="round" fill="none" stroke-opacity="0"/>{clip}</g>')


def route(src, target, i):
    """Path from a socket to P1 / P2 or a terminal screw, with a lane per lead so leads never overlap."""
    x, y = src; lane = 330 + i * 16
    if target == 'P1':
        return [(x, y), (lane, y), (lane, P1[1]), (P1[0] - 14, P1[1])]
    if target == 'P2':
        top = 18 + i * 10
        return [(x, y), (lane, y), (lane, top), (P2[0] + 40 + i * 0, top), (P2[0] + 40, P2[1]), (P2[0] + 14, P2[1])]
    tx = TB[target]; by = 532 + i * 9 if i < 2 else 548
    by = [530, 541, 552][min(i, 2)]
    return [(x, y), (lane, y), (lane, by), (tx, by), (tx, BOTS + 7)]


def scene(name, sockets, links, reads, note=None, **k):
    ins, pos = instrument(name, sockets, reads, k.pop('lamp', False), k.pop('knob', None), k.pop('gauge', False))
    strap = k.pop('strap', False)
    body = ct(**k)
    leads = ''.join(cable(route(pos[i], tg, i), sockets[i][1], rev, i) for i, (tg, rev) in enumerate(links))
    st = f'<path d="M{P1[0]} {P1[1]-12}V26H{P2[0]}V{P2[1]-12}" stroke="url(#gxBraid)" stroke-width="8" fill="none" stroke-linejoin="round"/>' + t(P2[0] + 14, 22, 'P1-P2 shorted', 15, COP, 'start', 600) if strap else ''
    return f'<svg class="cgx" viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="{E(name)} connection">{DEFS}{body}{st}{ins}{leads}</svg>'


def burden():
    ins, pos = instrument('Burden test set', [('Out', RED), ('Return', BLK)], [('1.00 A', 'injecting'), ('1.00 A', 'reading V'), ('VA = V × I', 'at 1 A')], lamp=False)
    o = [DEFS, ins]
    # marshalling box at the CT with the CT side shorted
    o.append('<rect x="420" y="190" width="200" height="250" rx="12" fill="#F4F6F9" stroke="#8B96A3" stroke-width="1.6"/>' + t(436, 216, 'CT marshalling box', 16, '#17263A', 'start', 600) + t(440, 460, 'CT side', 14, '#5B6B7E', 'start') + t(600, 460, 'to relay', 14, '#5B6B7E', 'end'))
    for i, n in enumerate(('S1', 'S3')):
        y = 280 + i * 90
        o.append(f'<rect x="470" y="{y-26}" width="100" height="52" rx="5" fill="#D5DCE3" stroke="#6B7785"/>' + t(520, y + 6, n, 16, '#17263A', 'middle', 700))
        o.append(f'<circle cx="486" cy="{y}" r="7" fill="#EEF1F4" stroke="#56626F" stroke-width="1.6"/><circle cx="554" cy="{y}" r="7" fill="#EEF1F4" stroke="#56626F" stroke-width="1.6"/>')
    o.append(f'<path d="M444 280V370" stroke="{GRN}" stroke-width="3" stroke-dasharray="7 4"/><path d="M444 280H479M444 370H479" stroke="{GRN}" stroke-width="3"/>' + t(520, 420, 'CT side shorted', 14, GRN, 'middle', 600))
    o.append(t(486, 470, '', 1))
    # cable to control room and relay panel
    o.append('<path d="M561 280H700M561 370H700" stroke="#5B6B7E" stroke-width="5"/>')
    o.append('<rect x="700" y="252" width="60" height="146" rx="8" fill="#ECEFF3" stroke="#8B96A3"/>' + t(730, 238, 'Cable', 14, '#5B6B7E', 'middle'))
    o.append('<path d="M760 280H820M760 370H820" stroke="#5B6B7E" stroke-width="5"/>')
    o.append('<rect x="820" y="150" width="160" height="330" rx="10" fill="#DDE3EA" stroke="#6B7785" stroke-width="1.6"/>' + t(900, 176, 'Relay panel', 16, '#17263A', 'middle', 600))
    o.append('<rect x="846" y="230" width="108" height="190" rx="8" fill="#26303C" stroke="#10151C"/><rect x="860" y="246" width="80" height="40" rx="4" fill="#0E2A22"/>' + t(900, 272, 'Relay', 15, '#7CF5B8', 'middle', 600))
    o.append('<path class="cgx-coil" d="M870 300h60v90h-60z" fill="none" stroke="#7FB2E5" stroke-width="2.5"/>' + t(900, 350, 'coil', 13.5, '#C9D5E2', 'middle'))
    o.append(f'<path class="cgx-flow" d="M561 280H900V300M900 390V398H900M900 390V370H561" stroke="#FFE2CC" stroke-width="2.4" stroke-dasharray="6 20" fill="none" stroke-opacity="0"/>')
    a, b = pos
    o.append(cable([a, (360, a[1]), (360, 232), (554, 232), (554, 273)], RED, False, 0) + cable([b, (376, b[1]), (376, 326), (554, 326), (554, 363)], BLK, True, 1))
    return f'<svg class="cgx" viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Burden test connection">{"".join(o)}</svg>'


def figures():
    hv = [('HV', RED), ('LV', BLUE)]
    return {
        'p-ir': scene('5 kV IR tester', [('Line', RED), ('Earth', BLK)], [('P1', False), ('E', True)],
                      [('5.00 kV', 'charging'), ('5.00 kV', '1 min'), ('20 GΩ', '0.25 µA at 40 °C')], lamp=True, strap=True, field=True, link='closed'),
        'p-tand': scene('C & tan δ kit', [('HV 10 kV', RED), ('LV (UST)', BLUE)], [('P1', False), ('C', True)],
                        [('2 kV', 'UST'), ('10 kV', 'UST · 51.07 Hz'), ('tan δ 0.66 %', 'C 491.98 pF')], lamp=True, knob='up', strap=True, field=True, link='open'),
        'p-c2': scene('C & tan δ kit', [('LV guard', BLUE), ('HV ≤ 500 V', RED)], [('P1', True), ('C', False)],
                      [('GSTg', 'mode set'), ('500 V', 'on tap C'), ('C2, tan δ', 'read and record')], lamp=True, strap=True, field=True, link='open'),
        'p-crm': scene('Micro-ohmmeter', [('I+ and V+', RED), ('I− and V−', BLK)], [('P1', False), ('P2', True)],
                       [('0 A', 'ramping'), ('100 A DC', 'steady'), ('R = V / I', 'read µΩ')], pri=True, link='closed'),
        's-ir': scene('500 V IR tester', [('Line', RED), ('Earth', BLK)], [('S1', False), ('E', True)],
                      [('500 V', 'charging'), ('500 V', '1 min'), ('Read MΩ', 'core to earth')], lamp=True, coil=True, link='closed', shorted='core'),
        's-res': scene('DC resistance meter', [('+ I, V', RED), ('− I, V', BLK)], [('S1', False), ('S3', True)],
                       [('S1-S3', 'DC on'), ('settling', 'wait for steady'), ('Read Ω', 'correct to 75 °C')], coil=True, link='closed', shorted=False),
        's-pol': scene('9 V battery + meter', [('Battery +', RED), ('Battery −', BLK), ('Meter +', RED), ('Meter −', BLUE)],
                       [('P1', False), ('P2', True), ('S1', True), ('S3', False)], [('', ''), ('', ''), ('', '')], gauge=True, pri=True, coil=True, link='closed', shorted=False),
        's-ratio': scene('CT analyser', [('V in 1', RED), ('V in 2', BLK), ('V out 1', BLUE), ('V out 2', BLK)],
                         [('P1', True), ('P2', False), ('S1', False), ('S3', True)], [('V on S1-S3', 'applied'), ('V on P1-P2', 'measured'), ('800 / 1', 'ratio S1-S3')], coil=True, link='closed', shorted=False),
        's-knee': scene('0-1 kV AC source', [('V, mA', RED), ('Return', BLK)], [('S1', False), ('S3', True)],
                        [('100 V', '5 mA'), ('400 V', '14 mA'), ('800 V', '31 mA')], knob='up', lamp=True, coil=True, link='closed', shorted=False),
        's-demag': scene('Variable AC source', [('AC', RED), ('Return', BLK)], [('S1', False), ('S3', True)],
                         [('800 V', 'start high'), ('400 V', 'lower slowly'), ('0 V', 'then switch off')], knob='down', coil=True, link='closed', shorted=False),
        's-burden': burden(),
    }


# ---------------------------------------------------------------- step-by-step build of the head (animated cut-away)
STEPS = [
    ('Core', 'Silicon-steel strip is wound into a ring. Each core is one ring.'),
    ('Secondary winding', 'Copper wire is wound evenly round each ring, with taps S1, S2 and S3.'),
    ('Five cores', 'Five wound cores sit side by side: 1, 2, 4 and 5 for protection (PS), 3 for metering (0.2S).'),
    ('Ring housing and tube', 'An earthed metal housing holds the cores. Their leads run down the tube to the base.'),
    ('Tap screen', 'The first conducting foil goes on the housing. Its lead comes out as test tap C.'),
    ('Oil-paper insulation', 'Paper is wrapped layer on layer with grading foils between, thickest at the head.'),
    ('HV screen', 'The outermost foil is bonded to the tank, which sits at line voltage.'),
    ('Primary', 'The copper primary bar passes through the cores, from P1 to P2.'),
    ('Tank, porcelain, base', 'The tank head is closed, and the porcelain bushing and base with the terminal box are fitted.'),
    ('Oil and bellows', 'The CT is dried and filled with oil. Metal bellows on top take up expansion.'),
    ('In service', 'Primary current induces current in each secondary. Link C-E keeps tap C earthed.'),
]
STEP, HOLD = 3.4, 4.0
TT = len(STEPS) * STEP + HOLD


def _kf(name, a, b=None, kind='in'):
    pa = a / TT * 100; pe = min(pa + 2.2, 99)
    if b is None:   # appear and stay until the loop restarts
        hide = {'in': 'opacity:0;transform:translateY(10px)', 'slide': 'opacity:0;transform:translateX(-420px)', 'grow': 'opacity:0;transform:scale(.6)'}[kind]
        return f'@keyframes {name}{{0%,{pa:.2f}%{{{hide}}}{pe:.2f}%,97%{{opacity:1;transform:none}}100%{{opacity:0}}}}'
    pb = b / TT * 100
    return f'@keyframes {name}{{0%,{pa:.2f}%{{opacity:0}}{pe:.2f}%,{pb - 1:.2f}%{{opacity:1}}{pb:.2f}%,100%{{opacity:0}}}}'


def build_seq():
    css, n = [], [0]

    def at(step, body, kind='in', off=0.0, until=None, static=True):
        """Group shown from a step (1-based). static=False: hidden in the static picture."""
        n[0] += 1; nm = f'cgb{n[0]}'
        a = (step - 1) * STEP + off
        css.append(_kf(nm, a, None if until is None else (until - 1) * STEP if until <= len(STEPS) else TT - 0.3, kind))
        css.append(f'.cgb .{nm}{{animation:{nm} {TT}s infinite both;transform-box:fill-box;transform-origin:center}}')
        return f'<g class="{nm}"{"" if static else " opacity=\"0\""}>{body}</g>'

    o = []
    LX = 320
    UY0, UY1, LY0, LY1 = 120, 195, 315, 390        # upper / lower housing section
    HX0, HX1 = 180, 460
    BY = 255
    # oil (behind everything)
    o.append(at(10, f'<path d="M48 300C48 120 160 52 {LX} 52C480 52 592 120 592 300C592 380 520 430 452 444V470H188V444C120 430 48 380 48 300Z" fill="#F5D98B" opacity=".45"/>'))
    # tank
    o.append(at(9, f'<path d="M48 300C48 120 160 52 {LX} 52C480 52 592 120 592 300C592 380 520 430 452 444V470M188 470V444C120 430 48 380 48 300" fill="none" stroke="#5C6875" stroke-width="5"/>'
                   + t(560, 110, 'Tank', 15, '#5C6875', 'end', 600)))
    # porcelain below the tank
    sheds = ''.join(f'<ellipse cx="{LX}" cy="{486 + i * 22}" rx="{86 if i % 2 == 0 else 72}" ry="9" fill="url(#gxPorc)" stroke="#7A8693"/>' for i in range(4))
    o.append(at(9, f'<rect x="188" y="470" width="264" height="12" fill="url(#gxSteel)" stroke="#5C6875"/>{sheds}'))
    # insulation layers (outermost first so inner foils show), and the HV screen
    def ring(off, y0, y1, tube=False):
        r = f'M{HX0-off} {y0-off+14}Q{HX0-off} {y0-off} {HX0-off+14} {y0-off}H{HX1+off-14}Q{HX1+off} {y0-off} {HX1+off} {y0-off+14}V{y1+off-14}Q{HX1+off} {y1+off} {HX1+off-14} {y1+off}'
        if tube:
            tw = off * .55
            r += f'H{350+tw}V548H{290-tw}V{y1+off}'
        r += f'H{HX0-off+14}Q{HX0-off} {y1+off} {HX0-off} {y1+off-14}Z'
        return r
    hv = ''.join(f'<path d="{ring(44, y0, y1, tb)}" fill="none" stroke="{RED}" stroke-width="3" stroke-dasharray="9 5"/>' for y0, y1, tb in ((UY0, UY1, False), (LY0, LY1, True)))
    o.append(at(7, hv + f'<path d="M{LX} {UY0-44}V62" stroke="{RED}" stroke-width="2.5"/>' + t(LX + 8, 74, 'bonded to tank', 13.5, RED, 'start', 600)))
    for j in range(5, 0, -1):
        off = 6 + 7 * j
        lay = ''.join(f'<path d="{ring(off, y0, y1, tb)}" fill="#EFE2C2" stroke="#A88F5C" stroke-width="1.2"/>' for y0, y1, tb in ((UY0, UY1, False), (LY0, LY1, True)))
        o.append(at(6, lay, off=(5 - j) * 0.5))
    # tap screen and its lead to C
    ts = ''.join(f'<path d="{ring(6, y0, y1, tb)}" fill="#EFE2C2" stroke="{BLUE}" stroke-width="3"/>' for y0, y1, tb in ((UY0, UY1, False), (LY0, LY1, True)))
    o.append(at(5, ts + f'<path d="M344 {LY1+6}V548" stroke="{BLUE}" stroke-width="2.5" stroke-dasharray="6 3"/>' + t(414, 530, 'to test tap C', 14, BLUE, 'start', 600)))
    # housing and tube with the secondary leads
    hs = ''.join(f'<rect x="{HX0}" y="{y0}" width="{HX1-HX0}" height="{y1-y0}" rx="10" fill="#E6EAEE" stroke="#8B96A3" stroke-width="5"/>' for y0, y1 in ((UY0, UY1), (LY0, LY1)))
    hs += f'<path d="M296 {LY1}V548M344 {LY1}V548" stroke="#8B96A3" stroke-width="5"/>'
    hs += ''.join(f'<path d="M{304 + k*8} {LY1-4}V548" stroke="#B86A2C" stroke-width="2"/>' for k in range(5))
    o.append(at(4, hs + t(226, 512, 'Secondary leads', 13.5, '#7A3F12', 'end', 600)))
    # cores, windings, numbers
    for k in range(5):
        x = 189 + k * 54
        for y0 in (UY0 + 10, LY0 + 10):
            o.append(at(1, f'<rect x="{x}" y="{y0}" width="46" height="55" rx="3" fill="#8E9AA7"/>' + ''.join(f'<path d="M{x+3} {y0+6+i*6}h40" stroke="#C8D0D8" stroke-width="1.2"/>' for i in range(8)), 'grow', off=k * 0.12))
            o.append(at(2, f'<rect x="{x-3}" y="{y0-3}" width="52" height="61" rx="5" fill="none" stroke="#B86A2C" stroke-width="5" stroke-dasharray="3 2"/>', off=k * 0.15))
        o.append(at(3, t(x + 23, UY0 + 44, str(k + 1), 19, '#FFFFFF', 'middle', 700) + t(x + 23, LY0 + 44, str(k + 1), 19, '#FFFFFF', 'middle', 700), off=k * 0.1))
    # primary bar and terminals
    bar = f'<rect x="22" y="{BY-9}" width="596" height="18" rx="4" fill="{COP}"/><rect x="8" y="{BY-15}" width="22" height="30" rx="3" fill="url(#gxPad)" stroke="#5C6875"/><rect x="610" y="{BY-15}" width="22" height="30" rx="3" fill="url(#gxPad)" stroke="#5C6875"/>'
    bar += t(19, BY - 22, 'P1', 17, COP, 'middle', 700) + t(621, BY - 22, 'P2', 17, COP, 'middle', 700)
    o.append(at(8, bar, 'slide'))
    # bellows on top
    bel = f'<rect x="{LX-36}" y="14" width="72" height="38" rx="4" fill="url(#gxSteel)" stroke="#5C6875" stroke-width="1.5"/>' + ''.join(f'<path d="M{LX-36} {20+i*7}h72" stroke="#5C6875" stroke-width="1"/>' for i in range(5))
    o.append(at(10, bel + t(LX + 46, 34, 'Bellows', 14, '#5C6875', 'start', 600), 'grow'))
    # in service: current in the bar and in the secondary leads
    flow = f'<path d="M30 {BY}H610" stroke="#FFE2CC" stroke-width="4" stroke-dasharray="10 22" class="cgb-dash"/>' + ''.join(f'<path d="M{304 + k*8} {LY1}V548" stroke="#FFF1E0" stroke-width="2" stroke-dasharray="4 10" class="cgb-dash"/>' for k in range(5))
    o.append(at(11, flow, static=False))
    # numbered markers (match the step list)
    MK = [(160, 157), (480, 157), (LX, 100), (270, 440), (370, 440), (112, 352), (100, 196), (92, 282), (520, 150), (LX - 60, 6), (560, 232)]
    for i, (x, y) in enumerate(MK):
        if i == 10: continue
        o.append(at(i + 1, f'<circle cx="{x}" cy="{y + 12}" r="12" fill="#17263A" stroke="#FFFFFF" stroke-width="2"/>' + t(x, y + 17.5, str(i + 1), 14, '#FFFFFF', 'middle', 700)))
    left = ''.join(o)

    # right panel: whole CT, building in step with the cut-away, zoom frame on the head
    R = []
    R.append('<path d="M790 300h80M796 312h68" stroke="none"/>')
    ghost = '<g fill="none" stroke="#B7C0CA" stroke-width="1.5" stroke-dasharray="5 4"><path d="M768 205C768 168 798 160 830 160C862 160 892 168 892 205C892 228 868 236 830 236C792 236 768 228 768 205Z"/><rect x="816" y="236" width="28" height="200"/><rect x="796" y="436" width="68" height="40"/></g>'
    R.append(ghost)
    psh = ''.join(f'<ellipse cx="830" cy="{252 + i * 15}" rx="{28 if i % 2 == 0 else 22}" ry="5" fill="url(#gxPorc)" stroke="#7A8693" stroke-width=".8"/>' for i in range(12))
    R.append(at(9, f'<rect x="822" y="240" width="16" height="190" fill="#9AA6B3"/>{psh}<rect x="796" y="436" width="68" height="40" rx="3" fill="url(#gxSteel)" stroke="#5C6875"/><rect x="852" y="442" width="30" height="28" rx="3" fill="#B7C0CA" stroke="#5C6875"/><rect x="772" y="476" width="116" height="10" rx="2" fill="#CBD2DA"/>'))
    R.append(at(9, '<path d="M768 205C768 168 798 160 830 160C862 160 892 168 892 205C892 228 868 236 830 236C792 236 768 228 768 205Z" fill="url(#gxTank)" stroke="#5C6875" stroke-width="1.5"/>'))
    R.append(at(8, f'<path d="M748 202H912" stroke="{COP}" stroke-width="7" stroke-linecap="round"/>', 'slide'))
    R.append(at(10, '<rect x="816" y="142" width="28" height="18" rx="3" fill="url(#gxSteel)" stroke="#5C6875"/>', 'grow'))
    R.append('<rect x="744" y="136" width="172" height="110" rx="10" fill="none" stroke="#1F6FB2" stroke-width="2.5" stroke-dasharray="7 4"/><path d="M744 150L640 170M744 236L640 340" stroke="#1F6FB2" stroke-width="1.4" stroke-dasharray="5 4"/>')
    R.append(t(830, 508, 'Whole CT', 14, '#5B6B7E', 'middle', 600) + t(830, 527, 'blue frame = cut-away', 13, '#1F6FB2', 'middle', 600))
    # step captions (screen) and the full step list (static picture)
    for i, (h, d) in enumerate(STEPS):
        words, lines, cur = d.split(), [], ''
        for w in words:
            if len(cur) + len(w) > 34: lines.append(cur.strip()); cur = ''
            cur += w + ' '
        lines.append(cur.strip())
        body = f'<rect x="660" y="8" width="332" height="{58 + 19 * len(lines)}" rx="10" fill="#17263A"/>' + t(676, 34, f'Step {i + 1} of {len(STEPS)}', 13.5, '#F3B28F', 'start', 600) + t(676, 56, h, 18, '#FFFFFF', 'start', 700)
        body += ''.join(t(676, 78 + 19 * k, ln, 14.5, '#C9D5E2') for k, ln in enumerate(lines))
        R.append(at(i + 1, body, until=i + 2, static=False))
    lst = '<g class="cgb-list">' + t(662, 24, 'Build steps (numbers on the cut-away)', 14.5, '#17263A', 'start', 700) + ''.join(
        f'<circle cx="{672 + (i // 6) * 168}" cy="{43 + (i % 6) * 17}" r="8" fill="#17263A"/>' + t(672 + (i // 6) * 168, 47 + (i % 6) * 17, str(i + 1), 11, '#FFFFFF', 'middle', 700)
        + t(686 + (i // 6) * 168, 48 + (i % 6) * 17, h, 13.5, '#17263A') for i, (h, d) in enumerate(STEPS)) + '</g>'
    R.append(lst)
    rp = ''.join(R)

    style = '<style>@media screen{' + ''.join(css).replace('.cgb .cgb', '.cg-card[open] .cgb .cgb') + '.cg-card[open] .cgb .cgb-dash{animation:cgbDash 1s linear infinite}@keyframes cgbDash{to{stroke-dashoffset:-32}}.cg-card[open] .cgb .cgb-list{opacity:0}}</style>'
    return f'<svg class="cgx cgb" viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Step-by-step build of the CT head">{DEFS}{style}{left}{rp}</svg>'


NOTES = {
    'p-ir': 'All secondaries shorted and earthed. Link C-E closed.',
    'p-tand': 'All secondaries shorted and earthed. Link C-E open for the test only.',
    'p-c2': 'All secondaries shorted and earthed. HV is on tap C: limit the voltage.',
    'p-crm': 'Voltage leads inside the current leads. All secondaries shorted.',
    's-ir': 'S1, S2, S3 of the core shorted together. Other cores shorted and earthed.',
    's-res': 'Primary open. Repeat for S1-S2. Burden disconnected.',
    's-pol': 'Close the battery briefly and watch the first movement of the meter.',
    's-ratio': 'Voltage is applied to S1-S3 and measured on P1-P2.',
    's-knee': 'P1-P2 loop open, earthed at one end only. Burden disconnected.',
    's-demag': 'P1-P2 loop open, earthed at one end only. Burden disconnected.',
}


# ---------------------------------------------------------------- C1 and C2 in series, vertical; the kit (with its ammeters) on the left
def series(mode):
    """mode: ir, ust, gstg, gst, service, open."""
    X, YP, Y1, YC, Y2, YE, XR = 640, 62, 205, 300, 395, 492, 940
    T1, T2, T3, KX0, KX1, BUS = 210, 300, 420, 30, 400, 62
    o = ['<rect x="0" y="0" width="1000" height="640" rx="14" fill="#F8FAFC"/>']
    flow = lambda d, col=COP, w=4: f'<path d="{d}" stroke="{col}" stroke-width="{w}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="10 12" class="cgs-flow"/>'
    wire = lambda d, col='#17263A', w=3: f'<path d="{d}" stroke="{col}" stroke-width="{w}" fill="none" stroke-linejoin="round"/>'
    def cap(y, name, val, hot):
        g = '<g class="cgs-hot">' if hot else '<g>'
        g += f'<rect x="{X-62}" y="{y-46}" width="124" height="92" rx="12" fill="{"#FFF4EC" if hot else "#FFFFFF"}" stroke="{"#E8A47E" if hot else "#D5DCE4"}" stroke-width="1.5"/>'
        g += f'<path d="M{X-36} {y-9}H{X+36}M{X-36} {y+9}H{X+36}" stroke="#17263A" stroke-width="6" stroke-linecap="round"/>'
        return g + t(X + 80, y - 4, name, 24, '#17263A', 'start', 700) + t(X + 80, y + 20, val, 14.5, '#5B6B7E', 'start', 500) + '</g>'
    # ---- CT: primary, C1, tap C, C2, earth, link C-E on the right
    o.append(wire(f'M{X} {YP+22}V{Y1-9}M{X} {Y1+9}V{Y2-9}M{X} {Y2+9}V{YE}', w=3.5))
    o.append(f'<rect x="{X-110}" y="{YP-22}" width="220" height="44" rx="8" fill="{COP}"/>' + t(X, YP + 7, 'P1 – P2  primary', 18, '#FFFFFF', 'middle', 700))
    o.append(cap(Y1, 'C1', 'main insulation, 491.98 pF', mode in ('ir', 'ust', 'gst', 'service', 'open')))
    o.append(cap(Y2, 'C2', 'tap insulation', mode in ('gstg', 'gst', 'open')))
    o.append(f'<circle cx="{X}" cy="{YE}" r="9" fill="#17263A"/><path d="M{X} {YE}V{YE+22}M{X-22} {YE+22}h44M{X-14} {YE+30}h28M{X-6} {YE+38}h12" stroke="#17263A" stroke-width="2.5"/>')
    o.append(t(X + 30, YE + 26, 'E, tank base, earth', 15, '#17263A', 'start', 700) + t(X + 30, YE + 45, 'all secondaries shorted to E', 13.5, '#1F6B44', 'start', 600))
    closed = mode in ('ir', 'service')
    SY1, SY2 = Y2 - 30, Y2 + 30
    o.append(wire(f'M{X+10} {YC}H{XR}V{SY1}M{XR} {SY2}V{YE}H{X+9}', '#7A5A12') + f'<circle cx="{XR}" cy="{SY1}" r="5" fill="#7A5A12"/><circle cx="{XR}" cy="{SY2}" r="5" fill="#7A5A12"/>')
    lc = RED if mode == 'open' else '#7A5A12'
    o.append((f'<path d="M{XR} {SY1}V{SY2}" stroke="#7A5A12" stroke-width="5" stroke-linecap="round"/>' if closed else f'<path d="M{XR} {SY1}L{XR+30} {SY2-8}" stroke="#7A5A12" stroke-width="5" stroke-linecap="round"/>')
             + t(XR - 14, SY2 + 30, 'link C-E ' + ('closed' if closed else 'open'), 14.5, lc, 'end', 700))
    top = []
    # tap C drawn last so it sits on top of the leads and flows
    top.append(f'<circle cx="{X}" cy="{YC}" r="10" fill="{BLUE}" stroke="#fff" stroke-width="2.5"/>' + t(X + 32, YC - 10, 'Tap C', 17, BLUE, 'start', 700) + t(X + 32, YC + 24, 'tap screen', 13.5, BLUE, 'start', 500))
    # ---- external leads from the kit's terminals
    L1 = f'M{KX1} {T1}H450V{YP}H{X-110}'      # top terminal to P1-P2
    L2 = f'M{KX1} {T2}H{X-10}'                 # middle terminal to tap C
    L3 = f'M{KX1} {T3}H440V{YE+52}H{X}V{YE+38}'  # bottom terminal to earth
    down1 = f'M{X} {YP+22}V{Y1-12}M{X} {Y1+12}V{YC-12}'
    up1 = f'M{X} {YC-12}V{Y1+12}M{X} {Y1-12}V{YP+22}'
    down2 = f'M{X} {YC+12}V{Y2-12}M{X} {Y2+12}V{YE-12}'
    def kit(title, sub, terms, src):
        """terms: {y: (name, role)}; role hv | m (measured ammeter) | g (guarded ammeter) | n (not used)."""
        k = [f'<rect x="{KX0}" y="120" width="{KX1-KX0}" height="370" rx="14" fill="#EEF2F6" stroke="#26323F" stroke-width="2.5"/>',
             f'<rect x="{KX0}" y="120" width="{KX1-KX0}" height="56" rx="14" fill="#26323F"/><rect x="{KX0}" y="160" width="{KX1-KX0}" height="16" fill="#26323F"/>',
             t((KX0 + KX1) / 2, 144, title, 17, '#FFFFFF', 'middle', 700), t((KX0 + KX1) / 2, 166, sub, 13.5, '#9FE2C3', 'middle', 500)]
        hv = next(y for y, (n, r) in terms.items() if r == 'hv')
        sy = hv + 58
        meters = [y for y, (n, r) in terms.items() if r in ('m', 'g')]
        k.append(wire(f'M{BUS} {min(meters + [sy])}V{max(meters + [sy])}', '#5B6B7E', 2.5))
        k.append(wire(f'M150 {sy-24}V{hv}H{KX1}', RED) + wire(f'M126 {sy}H{BUS}', '#5B6B7E', 2.5))
        k.append(f'<circle cx="150" cy="{sy}" r="24" fill="#FFFFFF" stroke="{RED}" stroke-width="2.5"/><path d="M136 {sy}q7 -12 14 0t14 0" stroke="{RED}" stroke-width="2.5" fill="none"/>' + t(184, sy + 5, src, 14, RED, 'start', 700))
        for y, (n, r) in terms.items():
            k.append(f'<circle cx="{KX1}" cy="{y}" r="6" fill="#FFFFFF" stroke="#26323F" stroke-width="2.5"/>' + t(KX1 - 12, y - 10, n, 13.5, '#26323F', 'end', 700))
            if r in ('m', 'g'):
                dim = r == 'g'
                k.append(wire(f'M{KX1-6} {y}H{309}M{271} {y}H{BUS}', '#9AA5B1' if dim else '#5B6B7E', 2.5))
                sub = n.split()[-1] if n.split()[-1] in ('A1', 'A2') else ''
                k.append(f'<g opacity="{0.35 if dim else 1}"><circle cx="290" cy="{y}" r="19" fill="#FFFFFF" stroke="#17263A" stroke-width="2.5"/>' + t(287 if sub else 290, y + 7, 'A', 19, '#17263A', 'middle', 700) + (t(298, y + 11, sub[1:], 10.5, '#17263A', 'middle', 700) if sub else '') + '</g>')
                if dim:
                    k.append(wire(f'M{KX1-40} {y}V{y+30}H{BUS+30}V{y}', BLUE, 3) + t(220, y + 46, 'guard: bypasses the meter', 13, BLUE, 'middle', 700))
                else:
                    k.append(t(220, y + 38, 'measured', 13, '#1F6B44', 'middle', 700))
            elif r == 'n':
                k.append(t(KX1 - 12, y + 18, 'not used', 12.5, '#8A96A3', 'end', 500))
        return ''.join(k)
    def notes(head, body): return t(40, 588, head, 17, '#0F4C81', 'start', 700) + t(40, 616, body, 15.5, '#17263A', 'start', 500)
    if mode == 'ir':
        o.append(wire(L1, RED) + wire(L3))
        o.append(kit('Insulation tester', 'IR = V / I at 1 minute', {T1: ('Line', 'hv'), T2: ('Guard', 'n'), T3: ('Earth', 'm')}, '5 kV DC'))
        o.append(flow(down1 + f'M{X+12} {YC}H{XR}V{YE}H{X}V{YE+52}H440V{T3}H{KX1}'))
        o.append(notes('Reads C1 alone', 'Link C-E closed shorts C2. Current: primary → C1 → tap C → link → earth → ammeter in the tester.'))
    elif mode == 'ust':
        o.append(wire(L1, RED) + wire(L2, BLUE) + wire(L3))
        o.append(kit('C & tan δ kit, UST mode', 'reads the LV lead only', {T1: ('HV', 'hv'), T2: ('LV, A1', 'm'), T3: ('Ground, A2', 'g')}, '10 kV'))
        o.append(flow(down1 + f'M{X-12} {YC}H{KX1}'))
        o.append(notes('Reads C1 only (ammeter A1)', 'C and E are both near 0 V, so C2 carries no current. Any ground current is guarded: it bypasses A2.'))
    elif mode == 'gstg':
        o.append(wire(L1, BLUE) + wire(L2, RED) + wire(L3))
        o.append(kit('C & tan δ kit, GSTg mode', 'reads the ground lead only', {T1: ('LV, A1', 'g'), T2: ('HV', 'hv'), T3: ('Ground, A2', 'm')}, '500 V max'))
        o.append(flow(down2 + f'M{X} {YE+38}V{YE+52}H440V{T3}H{KX1}') + flow(up1 + f'M{X-110} {YP}H450V{T1}H{KX1}', '#9AA5B1', 3))
        o.append(notes('Reads C2 only (ammeter A2)', 'C1 current returns by the LV lead, which the kit guards: it goes back to the source without passing a meter.'))
    elif mode == 'gst':
        o.append(wire(L1, BLUE) + wire(L2, RED) + wire(L3))
        o.append(kit('C & tan δ kit, GST mode', 'reads A1 + A2 together', {T1: ('LV, A1', 'm'), T2: ('HV', 'hv'), T3: ('Ground, A2', 'm')}, '500 V max'))
        o.append(flow(down2 + f'M{X} {YE+38}V{YE+52}H440V{T3}H{KX1}') + flow(up1 + f'M{X-110} {YP}H450V{T1}H{KX1}'))
        o.append(notes('Reads C1 + C2 in parallel', 'From tap C, C1 goes up to the primary and C2 down to earth. Both currents are measured: GST = UST + GSTg.'))
    elif mode == 'service':
        o.append(wire(L1, COP))
        o.append(f'<rect x="{KX0}" y="{T1-34}" width="{KX1-KX0}" height="68" rx="12" fill="#FFF4EC" stroke="#E8A47E"/>' + t((KX0 + KX1) / 2, T1 - 6, 'In service, energised', 17, '#8A3A10', 'middle', 700) + t((KX0 + KX1) / 2, T1 + 18, 'phase voltage to earth · link closed', 13.5, '#8A3A10', 'middle', 500))
        o.append(flow(down1 + f'M{X+12} {YC}H{XR}V{YE}H{X+12}'))
        o.append(notes('The whole phase voltage stands across C1', 'Tap C is held at earth by the link. About 20 mA of charging current flows through C1 and the link.'))
    else:
        o.append(wire(L1, RED))
        o.append(f'<rect x="{KX0}" y="{T1-34}" width="{KX1-KX0}" height="68" rx="12" fill="#FDECEA" stroke="{RED}"/>' + t((KX0 + KX1) / 2, T1 - 6, 'Link left open in service', 17, RED, 'middle', 700) + t((KX0 + KX1) / 2, T1 + 18, 'C1 and C2 become a voltage divider', 13.5, RED, 'middle', 500))
        top.append(f'<g class="cgs-alarm"><circle cx="{X}" cy="{YC}" r="24" fill="none" stroke="{RED}" stroke-width="3"/>' + t(X + 96, YC - 10, '≈ ⅓ of phase voltage on C', 17, RED, 'start', 700) + '</g>')
        o.append(flow(down1 + down2, RED))
        o.append(notes('Voltage on C = phase voltage × C1 / (C1 + C2)', 'With C2 = 1000 pF (assumed): about one third of the phase voltage on a terminal insulated for 1.1 kV.'))
    o += top
    return f'<svg class="cgx cgs" viewBox="0 0 1000 640" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="C1 and C2 in series, {mode}" {F}>{"".join(o)}</svg>'
