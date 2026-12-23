"""Vector figures for the CT literature. Colours: blue = secondary / tap side, orange = line-voltage side, violet = instrument."""
import math, re
INK, MUT, HV, LV, KIT, CU, TAN = '#17263A', '#5B6B7E', '#C8501E', '#1F6FB2', '#6A4FB3', '#B8692E', '#EBCF94'
def sv(s): return re.sub(r'_\{([^}]*)\}', r'<tspan dy="3.5" font-size="74%">\1</tspan><tspan dy="-3.5">&#8203;</tspan>', s)
def T(x, y, s, a='start', c=INK, z=13, b=0): return f'<text x="{x}" y="{y}" text-anchor="{a}" fill="{c}" font-size="{z}" font-weight="{600 if b else 400}">{sv(s)}</text>'
def W(p, c=INK, w=1.8, d=''): return f'<polyline points="{" ".join(f"{x:g},{y:g}" for x, y in p)}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linejoin="round"' + (f' stroke-dasharray="{d}"' if d else '') + '/>'
def R(x, y, w, h, f='#fff', s='none', r=4, sw=1.6): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{f}" stroke="{s}" stroke-width="{sw}"/>'
def O(x, y, r, f='#fff', s=INK, sw=1.8): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" stroke="{s}" stroke-width="{sw}"/>'
def G(x, y, c=INK): return W([(x, y), (x, y+8)], c) + W([(x-11, y+8), (x+11, y+8)], c, 2) + W([(x-7, y+12), (x+7, y+12)], c, 2) + W([(x-3, y+16), (x+3, y+16)], c, 2)
def svg(w, h, body, title): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-label="{title}" font-family="\'Fira Sans\',\'Source Sans 3\',Arial,sans-serif">{body}</svg>'

N = {'P1': (410, 74), 'P2': (650, 74), 'S1': (430, 200), 'S2': (485, 200), 'S3': (540, 200), 'C': (612, 200), 'E': (655, 200)}
def conn(title, kit, ports, link=True, pshort=False, pearth=False, note='', kitearth=True):
    """Kit on the left, one core of the CT on the right. ports: (label, node, colour), bottom nodes listed left to right."""
    b = R(20, 36, 170, 214, '#F5F2FB', KIT, 8) + T(105, 60, kit, 'middle', KIT, 14, 1)
    b += R(385, 50, 298, 178, '#F6F8FA', '#A9B4C0', 8) + W([(410, 74), (650, 74)], HV, 7)
    b += T(530, 100, 'Primary bar', 'middle', HV, 12)
    b += R(420, 128, 130, 22, CU, 'none', 3) + ''.join(W([(426+i*8, 128), (422+i*8, 150)], '#7D431A', 1.2) for i in range(16)) + T(485, 121, 'Secondary of one core', 'middle', MUT, 12)
    for k in ('S1', 'S2', 'S3'): b += W([(N[k][0], 150), (N[k][0], 194)], LV)
    b += W([(612, 194), (612, 168), (585, 168)], LV, 1.6) + T(600, 160, 'Tap screen', 'middle', MUT, 12)
    b += W([(655, 200), (706, 200)], INK) + G(706, 200)
    b += W([(617, 200), (650, 200)], INK, 3) if link else W([(617, 200), (626, 192)], INK, 3) + W([(642, 200), (650, 200)], INK, 3)
    if pshort: b += W([(410, 74), (410, 40), (650, 40), (650, 74)], HV, 2.4) + T(530, 34, 'P1-P2 shorted', 'middle', HV, 12)
    if pearth: b += W([(650, 74), (706, 74)], HV) + G(706, 74, HV)
    bi = [p for p in ports if p[1] not in ('P1', 'P2')]; k = 0
    for lab, nd, c in ports:
        x, y = N[nd]
        if nd == 'P1': py = 80; b += W([(190, py), (300, py), (300, 74), (403, 74)], c, 2.2)
        elif nd == 'P2': py = 104 if not pshort else 80; b += W([(190, py), (355, py), (355, 22), (650, 22), (650, 67)], c, 2.2)
        else:
            py = 138 + k*28; ly = 252 + k*15; lx = 330 - k*22; k += 1
            b += W([(190, py), (lx, py), (lx, ly), (x, ly), (x, y+6)], c, 2.2)
        b += O(190, py, 4.5, '#fff', c, 2) + T(180, py+4.5, lab, 'end', c, 12.5, 1)
    for nd, (x, y) in N.items():
        b += O(x, y, 5.5, '#fff', HV if nd[0] == 'P' else LV if nd[0] in 'SC' else INK, 2.2)
        if nd[0] == 'P': b += T(x+(0), y+22, nd, 'middle', HV, 13, 1)
        elif nd == 'C': b += T(x-9, y+18, nd, 'end', LV, 13, 1)
        else: b += T(x+9, y-9, nd, 'start', LV if nd != 'E' else INK, 13, 1)
    if kitearth: b += G(48, 250)
    if note: b += T(20, 312, note, 'start', INK, 13)
    return svg(740, 322, b, title)

def cores():
    """Five wound cores on the primary bar, painter's order from the far end."""
    b = '<defs><linearGradient id="cu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9A66B"/><stop offset=".45" stop-color="#C87A3C"/><stop offset="1" stop-color="#7E441B"/></linearGradient><linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6C7A0"/><stop offset=".5" stop-color="#C8743A"/><stop offset="1" stop-color="#7A3D16"/></linearGradient></defs>'
    cy, rx, ry, ix, iy, dep = 215, 36, 112, 17, 54, 50
    xs = [120+i*142 for i in range(5)]
    cls = ['PS', 'PS', '0.2S', 'PS', 'PS']; use = ['Protection', 'Protection', 'Metering', 'Protection', 'Protection']; col = [LV, LV, '#1F7A4D', LV, LV]
    bar = lambda x1, x2: f'<rect x="{x1}" y="{cy-15}" width="{x2-x1}" height="30" fill="url(#bar)"/>'
    b += bar(xs[4]+20, 815) + f'<ellipse cx="815" cy="{cy}" rx="5" ry="15" fill="#E3A172"/>'
    for i in range(4, -1, -1):
        x = xs[i]
        # body
        b += f'<path d="M{x} {cy-ry} H{x+dep} A{rx} {ry} 0 0 1 {x+dep} {cy+ry} H{x} Z" fill="url(#cu)" stroke="#6B3713" stroke-width="1"/>'
        for a in range(-88, 90, 7):
            r = math.radians(a); X, Y = x+rx*math.cos(r), cy+ry*math.sin(r); b += f'<path d="M{X:.1f} {Y:.1f}h{dep}" stroke="#6B3713" stroke-opacity=".55" stroke-width="1"/>'
        ring = f'M{x-rx} {cy}a{rx} {ry} 0 1 0 {2*rx} 0a{rx} {ry} 0 1 0 {-2*rx} 0ZM{x-ix} {cy}a{ix} {iy} 0 1 0 {2*ix} 0a{ix} {iy} 0 1 0 {-2*ix} 0Z'
        b += f'<path d="{ring}" fill="url(#cu)" fill-rule="evenodd" stroke="#6B3713"/>'
        cut = (205, 262) if i == 0 else None
        for a in range(0, 360, 6):
            if cut and cut[0] < a < cut[1]: continue
            r = math.radians(a); b += f'<path d="M{x+ix*math.cos(r):.1f} {cy+iy*math.sin(r):.1f}L{x+rx*math.cos(r):.1f} {cy+ry*math.sin(r):.1f}" stroke="#6B3713" stroke-opacity=".6" stroke-width="1.1"/>'
        if cut:
            pt = lambda a, k: (x+(ix+(rx-ix)*k)*math.cos(math.radians(a)), cy+(iy+(ry-iy)*k)*math.sin(math.radians(a)))
            A = range(cut[0], cut[1]+1, 3); poly = [pt(a, 1) for a in A]+[pt(a, 0) for a in reversed(A)]
            b += '<polygon points="'+' '.join(f'{p:.1f},{q:.1f}' for p, q in poly)+'" fill="#B9C2CC" stroke="#4A5663"/>'
            for k in (.12, .25, .38, .5, .62, .75, .88): b += W([tuple(round(v, 1) for v in pt(a, k)) for a in A], '#66727F', 1)
        b += (bar(xs[i-1]+20 if i else 34, x+3))
        if i == 0: b += f'<ellipse cx="34" cy="{cy}" rx="5" ry="15" fill="#F6C7A0" stroke="#7A3D16"/>'
        # leads and terminals
        for j, dx in enumerate((-6, 22, 50)):
            tx = x-18+j*40; b += W([(x+dx, cy+ry-(6 if j == 0 else 1)), (x+dx, 352), (tx, 366), (tx, 384)], col[i], 2.2) + O(tx, 390, 6.5, '#F4D58A', INK, 1.6) + T(tx, 413, f'{i+1}S{j+1}', 'middle', INK, 13, 1)
        b += R(x-26, 430, 96, 44, '#fff', col[i], 6, 1.6) + T(x+22, 449, f'Core {i+1}: {cls[i]}', 'middle', col[i], 14, 1) + T(x+22, 466, use[i], 'middle', MUT, 12)
    b += T(34, 186, 'P1', 'middle', HV, 16, 1) + T(812, 186, 'P2', 'middle', HV, 16, 1)
    b += W([(103, 120), (70, 66)], MUT, 1.2) + T(20, 44, 'Copper cut away to show', 'start', INK, 12.5) + T(20, 60, 'wound silicon-steel strip', 'start', INK, 12.5)
    b += W([(xs[2]+36, 108), (xs[2]+60, 62)], MUT, 1.2) + T(xs[2]+22, 54, 'Secondary winding, spread evenly round the ring', 'start', INK, 12.5)
    # tap terminal + right-hand key
    b += O(832, 390, 6.5, '#F4D58A', INK, 1.6) + T(832, 413, 'C', 'middle', INK, 13, 1) + W([(839, 390), (875, 390)], INK, 4) + O(882, 390, 6.5, '#F4D58A', INK, 1.6) + T(882, 413, 'E', 'middle', INK, 13, 1) + T(857, 372, 'Link', 'middle', MUT, 12) + G(918, 390) + W([(889, 390), (918, 390)]) + T(866, 449, 'Tan δ tap', 'middle', INK, 13, 1) + T(866, 466, 'closed in service', 'middle', MUT, 12)
    K = [(LV, 'Cores 1, 2, 4, 5', ['Class PS', 'V_{k} ≥ 800 V (S1-S3)', 'V_{k} ≥ 400 V (S1-S2)', 'R_{ct} ≤ 12 / 6 Ω']), ('#1F7A4D', 'Core 3', ['Class 0.2S, 15 VA', 'ISF ≤ 5 at 400/1 A'])]
    y = 40
    for c, h, L in K:
        b += R(850, y, 160, 30+19*len(L), '#fff', c, 6, 1.6) + T(862, y+20, h, 'start', c, 14, 1)
        for k, s in enumerate(L): b += T(862, y+40+19*k, s, 'start', INK, 12.5)
        y += 46+19*len(L)
    b += T(850, y+16, 'S1-S2 = 400/1 A', 'start', INK, 13, 1) + T(850, y+35, 'S1-S3 = 800/1 A', 'start', INK, 13, 1)
    return svg(1024, 486, b, 'Five wound cores of the 220 kV Mehru CT with all terminals')

def head():
    b = R(150, 30, 400, 250, '#fff', '#878F99', 10, 3)
    b += R(172, 48, 356, 90, TAN, 'none', 14) + R(172, 172, 356, 90, TAN, 'none', 14) + f'<path d="M318 262H382L368 420H332Z" fill="{TAN}"/>'
    for y in (60, 184): b += R(186, y, 328, 66, '#fff', LV, 6, 3)
    b += W([(341, 250), (341, 440)], LV, 3) + W([(359, 250), (359, 440)], LV, 3)
    for i in range(5):
        x = 196+i*63; c = '#1F7A4D' if i == 2 else CU
        for y in (68, 192): b += R(x, y, 55, 50, c, INK, 3, 1)
        b += T(x+27, 98, str(i+1), 'middle', '#fff', 15, 1) + T(x+27, 222, '0.2S' if i == 2 else 'PS', 'middle', '#fff', 13, 1)
    b += R(105, 146, 490, 18, HV, 'none', 5) + T(92, 160, 'P2', 'end', HV, 15, 1) + T(608, 160, 'P1', 'start', HV, 15, 1)
    b += W([(312, 280), (312, 420)], '#878F99', 3) + W([(388, 280), (388, 420)], '#878F99', 3)
    b += R(250, 440, 200, 40, '#EEF1F4', '#878F99', 5, 2) + T(350, 465, 'Base (earthed)', 'middle', INK, 13)
    b += W([(359, 432), (500, 432), (500, 452)], LV, 2.4) + O(500, 458, 6, '#fff', KIT, 2.6) + T(514, 456, 'Test tap C', 'start', KIT, 14, 1) + T(514, 472, 'in terminal box', 'start', MUT, 12)
    L = [(590, 56, 'Tank and outer screen: line voltage', HV, 550, 60), (590, 100, 'Oil-paper main insulation (C1)', '#8A6A1E', 526, 108), (590, 214, 'Metal housing and tube: tap screen', LV, 514, 200), (430, 330, 'Porcelain bushing', INK, 388, 330), (430, 372, 'Secondary leads inside tube', LV, 359, 372)]
    for x, y, s, c, px, py in L: b += W([(x-6, y-4), (px, py)], '#9AA5B1', 1.1) + T(x, y, s, 'start', c, 13, 1)
    return svg(840, 490, b, 'Section through the live tank head')

def wrap():
    b = ''
    for i, t in enumerate(('1. Housing ring and tube', '2. Oil-paper and foils wound on', '3. In the tank, bar through centre')):
        x = 125+i*250; b += T(x, 20, t, 'middle', INK, 13.5, 1); y = 120
        if i == 2: b += O(x, y, 84, '#fff', '#878F99', 3) + W([(x-28, 200), (x-28, 290)], '#878F99', 3) + W([(x+28, 200), (x+28, 290)], '#878F99', 3)
        if i: b += f'<circle cx="{x}" cy="{y}" r="42" fill="none" stroke="{TAN}" stroke-width="46"/><path d="M{x-24} 180H{x+24}L{x+11} 276H{x-11}Z" fill="{TAN}"/>' + ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="#8A6A1E" stroke-width="1"/>' for r in (25, 30, 54, 59))
        b += f'<circle cx="{x}" cy="{y}" r="42" fill="none" stroke="{LV}" stroke-width="16"/>' + W([(x, 168), (x, 286)], LV, 9)
        if i == 2: b += O(x, y, 66, 'none', HV, 3) + O(x, y, 18, 'none', HV, 2) + O(x, y, 9, HV, HV) + W([(x, 284), (x+62, 284)], LV, 4) + O(x+68, 284, 6, '#fff', KIT, 2.6) + T(x+80, 289, 'C', 'start', KIT, 14, 1)
    return svg(760, 300, b, 'How the paper insulation is built up')

def meters():
    b = W([(60, 60), (60, 148)]) + O(60, 165, 17) + W([(60, 182), (60, 300), (430, 300)]) + W([(60, 60), (430, 60)]) + '<path d="M51 165q4.5-10 9 0t9 0" fill="none" stroke="#17263A" stroke-width="1.6"/>'
    b += T(80, 50, 'HV lead to P1-P2, 10 kV')
    def cap(x, c): return W([(x, 60), (x, 105)], c, 2.2)+W([(x-18, 105), (x+18, 105)], c, 3)+W([(x-18, 114), (x+18, 114)], c, 3)+W([(x, 114), (x, 210)], c, 2.2)+O(x, 228, 18, '#fff', c, 2.4)+W([(x, 246), (x, 300)], c, 2.2)
    b += cap(220, LV)+cap(430, HV)+T(220, 233, 'A1', 'middle', LV, 14, 1)+T(430, 233, 'A2', 'middle', HV, 14, 1)
    b += W([(220, 165), (320, 165)], MUT, 1.6, '4 3')+W([(330, 165), (430, 165)], MUT, 1.6, '4 3')+W([(320, 150), (320, 180)], MUT, 2.4)+W([(330, 150), (330, 180)], MUT, 2.4)+T(325, 142, 'C2', 'middle', INK, 14, 1)
    b += T(192, 114, 'C1', 'end', LV, 14, 1)+T(456, 108, 'Stray to ground', 'start', HV, 13)+T(210, 160, 'Tap C', 'end', INK, 13)+T(442, 170, 'Earth', 'start', INK, 13)+T(246, 233, 'LV lead', 'start', MUT, 12.5)+T(456, 233, 'Ground lead', 'start', MUT, 12.5)
    for i, (m, r, d) in enumerate((('UST', 'A1', 'C1'), ('GST', 'A1 + A2', 'C1 + stray'), ('GSTg', 'A2', 'Stray only'))): b += R(570, 62+i*78, 150, 62, '#F5F2FB', KIT, 6, 1.4)+T(582, 84+i*78, f'{m} = {r}', 'start', KIT, 14, 1)+T(582, 106+i*78, f'reads {d}', 'start', INK, 13)
    return svg(740, 316, b, 'Two-meter view of UST, GST and GSTg')

def triangle():
    b = W([(110, 250), (110, 50)], LV, 3)+W([(110, 50), (180, 50)], HV, 3)+W([(110, 250), (180, 50)], KIT, 3)+W([(110, 250), (330, 250)], '#8A97A6', 3)
    b += T(98, 150, 'I_{C}', 'end', LV, 16, 1)+T(145, 38, 'I_{R}', 'middle', HV, 16, 1)+T(162, 150, 'I', 'start', KIT, 16, 1)+T(330, 272, 'V', 'end', MUT, 16, 1)+T(124, 150, 'δ', 'middle', HV, 15, 1)+'<path d="M110 160A90 90 0 0 1 140 165" fill="none" stroke="#C8501E" stroke-width="1.6"/>'
    b += T(400, 90, 'tan δ = I_{R} / I_{C}', 'start', INK, 18, 1)+T(400, 124, 'P = V I_{R} = V² ω C tan δ', 'start', INK, 16)+T(400, 154, 'I_{C} = V ω C', 'start', INK, 16)+T(400, 190, 'δ drawn far larger than real (about 0.1°)', 'start', MUT, 13)
    return svg(740, 285, b, 'Current triangle')

KNEE = [(100, 5), (200, 8), (400, 14), (600, 21), (700, 25), (800, 31), (880, 45), (968, 74)]
def knee():
    X = lambda i: 90+i*6; Y = lambda v: 270-v*.23
    b = W([(90, 40), (90, 270), (560, 270)], '#8A97A6', 1.6)
    for v in (200, 400, 600, 800, 1000): b += W([(90, Y(v)), (560, Y(v))], '#E1E7ED', 1)+T(82, Y(v)+4, str(v), 'end', MUT, 12)
    for i in (0, 20, 40, 60): b += T(X(i), 288, str(i), 'middle', MUT, 12)
    b += T(325, 306, 'Exciting current (mA)', 'middle', MUT, 12.5)+T(90, 28, 'Voltage on S1-S3 (V)', 'middle', MUT, 12.5)
    b += W([(X(0), Y(0))]+[(X(i), Y(v)) for v, i in KNEE], LV, 2.8)+''.join(O(X(i), Y(v), 4, '#fff', LV, 2) for v, i in KNEE)
    b += W([(X(31), Y(800)), (X(45), Y(800)), (X(45), Y(880))], HV, 2, '5 3')+T(X(47), Y(800)+20, '+10% V gives +45% I', 'start', HV, 13, 1)+T(X(47), Y(800)+38, 'below 50%: knee not yet reached', 'start', MUT, 12)
    b += T(X(14)+10, Y(400)+18, 'V_{k}/2 = 400 V: 14 mA', 'start', INK, 13, 1)
    return svg(620, 316, b, 'Excitation curve')

def burden():
    b = R(30, 60, 190, 150, '#F6F8FA', '#A9B4C0', 8)+T(125, 50, 'CT core', 'middle', LV, 14, 1)+R(60, 100, 26, 70, CU, INK, 3, 1)+W([(73, 100), (73, 80), (110, 80)], LV)+R(110, 70, 60, 20, '#fff', LV, 2)+T(140, 106, 'R_{ct}', 'middle', LV, 14, 1)+W([(170, 80), (300, 80)], LV)+W([(73, 170), (73, 190), (300, 190)], LV)
    for y in (80, 190): b += R(300, y-10, 90, 20, '#fff', INK, 2)
    b += T(345, 64, 'Lead R_{l}', 'middle', INK, 14, 1)+T(345, 222, 'Lead R_{l}', 'middle', INK, 14, 1)+W([(390, 80), (560, 80), (560, 105)], LV)+W([(390, 190), (560, 190), (560, 165)], LV)+R(545, 105, 30, 60, '#fff', KIT, 3, 2)+T(588, 130, 'Relay or meter', 'start', KIT, 14, 1)+T(588, 148, 'R_{b}', 'start', KIT, 14, 1)
    b += T(232, 85+20, 'S1', 'middle', LV, 13, 1)+T(232, 182, 'S3', 'middle', LV, 13, 1)+T(470, 70, 'I_{s}', 'middle', LV, 14, 1)+G(200, 190)+T(345, 138, 'CT must produce', 'middle', MUT, 13)+T(345, 156, 'E = I_{s} (R_{ct} + 2R_{l} + R_{b})', 'middle', HV, 15, 1)
    return svg(740, 240, b, 'What the CT secondary has to drive')

def burden_test():
    b = R(30, 60, 170, 130, '#F5F2FB', KIT, 8)+T(115, 85, 'Burden test set', 'middle', KIT, 14, 1)+T(115, 108, 'inject 1 A, read V', 'middle', INK, 13)
    b += W([(200, 100), (430, 100)], KIT, 2.2)+W([(200, 160), (430, 160)], KIT, 2.2)+R(430, 90, 80, 20, '#fff', INK, 2)+R(430, 150, 80, 20, '#fff', INK, 2)+W([(510, 100), (620, 100), (620, 112)], LV)+W([(510, 160), (620, 160), (620, 148)], LV)+R(605, 112, 30, 36, '#fff', KIT, 3, 2)
    b += T(470, 80, 'Cable to control room', 'middle', INK, 13)+T(648, 135, 'Relay / meter', 'start', KIT, 13, 1)+O(270, 100, 5, '#fff', LV, 2.2)+O(270, 160, 5, '#fff', LV, 2.2)+T(270, 90, 'S1 lead', 'middle', LV, 13, 1)+T(270, 184, 'S3 lead', 'middle', LV, 13, 1)
    b += R(225, 205, 200, 26, '#F6F8FA', '#A9B4C0', 4)+T(325, 223, 'CT side disconnected and shorted', 'middle', MUT, 12)
    return svg(760, 240, b, 'Burden measurement')
