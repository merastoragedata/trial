#!/usr/bin/env python3
"""Build the CT field guide from tools/ct_lit_content.py and tools/ct_lit_keys.py:
   data/ct_literature.json              portal section (js/ctlit.js + js/ctguide.js + css/ctguide.css)
   docs/literature/CT_Literature.html   offline interactive guide with the same design and animation
   docs/literature/CT_Literature.pdf    the same design in print mode
   docs/literature/CT_Literature.docx   Word version with the same structure
Run after editing the content:  pip install playwright python-docx && playwright install chromium
                                python3 tools/build_ct_literature.py
(Set CHROMIUM=/path/to/chrome to use a browser that is already installed.)"""
import io, json, os, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import ct_lit_content as C
import ct_lit_keys as K
import ct_lit_real as XF
FX, FX_BUILD = XF.figures(), XF.build_seq()
from playwright.sync_api import sync_playwright
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor

root = pathlib.Path(__file__).resolve().parent.parent; out = root/'docs/literature'; out.mkdir(parents=True, exist_ok=True)
SITE = 'https://merastoragedata.github.io/trial/docs/literature/'
ACC = {'tests': 'C8501E', 'cores': '6A4FB3', 'burden': '1F6FB2', 'build': '0F766E', 'tap': 'A16207'}

# ---------- data: content + key point, takeaway and icon of every topic
for t in C.TABS:
    for g in t['groups']:
        for it in g['items']:
            it['key'], it['take'], it['icon'] = K.KEYS[it['id']]
            # realistic animated scenes replace the first figure of each connection topic; the build sequence replaces the head section
            new = FX.get(it['id']) or (FX_BUILD if it['id'] == 'k-head' else None)
            if new:
                i = next(i for i, b in enumerate(it['blocks']) if b[0] == 'fig')
                cap = it['blocks'][i][2]
                if it['id'] == 'k-head': cap = 'Step-by-step build of the head, cut along the primary bar (simplified). Core order is indicative.'
                if it['id'] in XF.NOTES: cap = f"{cap} {XF.NOTES[it['id']]}"
                it['blocks'][i] = ('fig', new, cap)
DATA = dict(title=C.TITLE, subtitle=C.SUBTITLE, note=C.NOTE, limits=K.LIMITS, facts=K.FACTS, tabs=C.TABS)
JSON = json.dumps(DATA, ensure_ascii=False, separators=(',', ':'))
(root/'data/ct_literature.json').write_text(JSON)

# ---------- one HTML design for the offline guide and the PDF
CSS = (root/'css/ctguide.css').read_text()
JS = re.sub(r'^export ', '', (root/'js/ctguide.js').read_text(), flags=re.M)
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600&family=Fira+Sans:wght@400;500;600&display=swap" rel="stylesheet">'
PAGE = '''body{margin:0;background:#EEF2F6}.wrap{max-width:1180px;margin:0 auto;padding:28px 24px 48px}'''
def page(mode):
    safe = JSON.replace('</', '<\\/')
    opts = "{ mode: 'print' }" if mode == 'print' else "{ mode: 'screen', dl: { pdf: '" + SITE + "CT_Literature.pdf', docx: '" + SITE + "CT_Literature.docx' } }"
    extra = '@page{size:A4;margin:15mm 16mm 16mm}@page:first{margin:0}body{background:#fff}.wrap{max-width:none;padding:0}' if mode == 'print' else ''
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{C.TITLE} · 400 kV RS Karjat</title>{FONTS}'
            f'<style>{PAGE}{CSS}{extra}</style></head><body><main class="wrap" id="app"></main><script>{JS}\nconst L = {safe};\n'
            f'const app = document.getElementById("app"); app.innerHTML = renderGuide(L, {opts}); {"" if mode == "print" else "wireGuide(app, L);"}</script></body></html>')
(out/'CT_Literature.html').write_text(page('screen'))

figs = [b for t in C.TABS for g in t['groups'] for it in g['items'] for b in it['blocks'] if b[0] == 'fig']; png = []
exe = os.environ.get('CHROMIUM') or next((str(p) for p in pathlib.Path('/opt/pw-browsers').glob('chromium-*/chrome-linux*/chrome')), None)
with sync_playwright() as p:
    br = p.chromium.launch(**({'executable_path': exe} if exe else {}))
    q = br.new_page(); q.emulate_media(media='print'); q.set_content(page('print'), wait_until='networkidle'); q.evaluate('document.fonts.ready'); q.wait_for_timeout(400)
    q.pdf(path=str(out/'CT_Literature.pdf'), prefer_css_page_size=True, print_background=True, display_header_footer=True, header_template='<span></span>',
          footer_template='<div style="font:8.5px Fira Sans,Arial,sans-serif;color:#5B6B7E;width:100%;padding:0 16mm;display:flex;justify-content:space-between"><span>Current transformer field guide · 400 kV RS Karjat</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>')
    q = br.new_page(device_scale_factor=2, viewport=dict(width=1100, height=900), reduced_motion='reduce')       # cover art and figures for Word
    q.set_content(page('screen').replace('</style>', '.cg-dl{display:none}.cg-pri-f,.cg-sec-f{opacity:1}</style>', 1), wait_until='networkidle'); q.evaluate('document.fonts.ready'); q.wait_for_timeout(300)
    cover = q.locator('.cg-hero').screenshot(); lims = q.locator('.cg-lims').screenshot()
    for b in figs:
        q.set_content(f'<body style="margin:0;background:#fff">{FONTS}<div id="x" style="width:960px">{b[1]}</div>', wait_until='networkidle'); png.append(q.locator('#x').screenshot())
    br.close()

# ---------- Word
D = Document(); S = D.sections[0]; S.page_width, S.page_height = Mm(210), Mm(297); S.left_margin = S.right_margin = Mm(18); S.top_margin = S.bottom_margin = Mm(16); FW = 174
def font(st, size, bold=False, color='17263A', before=0, after=4, keep=False):
    st.font.name = 'Calibri'; st.font.size = Pt(size); st.font.bold = bold; st.font.color.rgb = RGBColor.from_string(color); rf = st.element.get_or_add_rPr().get_or_add_rFonts()
    for a in ('w:ascii', 'w:hAnsi', 'w:eastAsia', 'w:cs'): rf.set(qn(a), 'Calibri')
    for a in ('w:asciiTheme', 'w:hAnsiTheme', 'w:eastAsiaTheme', 'w:cstheme'): rf.attrib.pop(qn(a), None)
    f = st.paragraph_format; f.space_before, f.space_after, f.keep_with_next = Pt(before), Pt(after), keep
font(D.styles['Normal'], 12); font(D.styles['Title'], 28, True, after=4); font(D.styles['Heading 1'], 20, True, 'FFFFFF', 0, 8, True); font(D.styles['Heading 2'], 16.5, True, before=16, after=1, keep=True)
font(D.styles['Heading 3'], 13, True, '17263A', 9, 2, True); font(D.styles['Caption'], 10.5, False, '4C5B6E', 2, 8)
D.styles['List Bullet'].paragraph_format.space_after = D.styles['List Number'].paragraph_format.space_after = Pt(2)
def shade(el, col):
    x = OxmlElement('w:shd'); x.set(qn('w:val'), 'clear'); x.set(qn('w:color'), 'auto'); x.set(qn('w:fill'), col); el.append(x)
def pborder(P, side, col, sz='18', space='6'):
    pp = P._p.get_or_add_pPr(); bd = pp.find(qn('w:pBdr'))
    if bd is None: bd = OxmlElement('w:pBdr'); pp.append(bd)
    e = OxmlElement('w:'+side); [e.set(qn('w:'+a), v) for a, v in (('val', 'single'), ('sz', sz), ('space', space), ('color', col))]; bd.append(e)
def runs(P, s, bold=False, color=None, size=None):
    for part in re.split(r'(\*\*.+?\*\*)', s):
        bb = part.startswith('**') and part.endswith('**') and len(part) > 4
        for q in re.split(r'([_^]\{[^}]*\})', part[2:-2] if bb else part):
            if not q: continue
            m = re.match(r'([_^])\{(.*)\}$', q); r = P.add_run(m[2] if m else q); r.bold = (bb or bold) or None
            if color: r.font.color.rgb = RGBColor.from_string(color)
            if size: r.font.size = Pt(size)
            if m: setattr(r.font, 'subscript' if m[1] == '_' else 'superscript', True)
    return P
def field(P, code):
    for t, v in (('begin', None), (None, code), ('separate', None), ('end', None)):
        r = P.add_run()
        if t: e = OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'), t)
        else: e = OxmlElement('w:instrText'); e.set(qn('xml:space'), 'preserve'); e.text = v
        r._r.append(e)
def callout(label, text, fill, edge, lcol):
    P = D.add_paragraph(); shade(P._p.get_or_add_pPr(), fill); pborder(P, 'left', edge, '24', '8'); P.paragraph_format.left_indent = Mm(3); P.paragraph_format.space_after = Pt(8)
    r = P.add_run(label + '   '); r.bold = True; r.font.color.rgb = RGBColor.from_string(lcol); runs(P, text); return P
def calc(lines):
    for i, l in enumerate(lines):
        P = runs(D.add_paragraph(), l, bold=i == len(lines) - 1, color='FFFFFF'); shade(P._p.get_or_add_pPr(), '1C3049'); pborder(P, 'left', 'C8501E', '24', '8')
        for r in P.runs: r.font.name = 'Consolas'; r.font.size = Pt(11)
        P.paragraph_format.left_indent = Mm(3); P.paragraph_format.space_after = Pt(8 if i == len(lines)-1 else 0); P.paragraph_format.keep_with_next = i < len(lines) - 1
def edge(k):
    e = OxmlElement('w:'+k); [e.set(qn('w:'+a), v) for a, v in (('val', 'dotted' if k.startswith('inside') else 'single'), ('sz', '4'), ('space', '0'), ('color', 'B9C5D1'))]; return e
def newnum():   # each numbered list restarts at 1
    N = D.part.numbering_part.element; base = D.styles['List Number'].element.pPr.numPr.numId.val
    ab = next(x for x in N.findall(qn('w:num')) if x.get(qn('w:numId')) == str(base)).find(qn('w:abstractNumId')).get(qn('w:val'))
    x = N.add_num(int(ab)); x.add_lvlOverride(0).add_startOverride(1); return x.numId
NUM = re.compile(r'^[\s−\-+≥≤<>~]*[\d.,]+\s*(%|V|A|mA|µA|Ω|mΩ|µΩ|MΩ|GΩ|pF|kV|VA|°C|mm²|m|s|Hz)?\s*$')
def table(head, rows):
    T = D.add_table(1, len(head)); T.style = 'Table Grid'; T.autofit = False; T.alignment = WD_TABLE_ALIGNMENT.CENTER
    bd = OxmlElement('w:tblBorders'); [bd.append(e) for e in map(edge, ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'))]; T._tbl.tblPr.append(bd)
    L = [max(4, *(len(r[i]) for r in [head]+rows)) for i in range(len(head))]; L = [min(x, 60)**.7 for x in L]; w = [FW*x/sum(L) for x in L]
    for r in rows: T.add_row()
    T.rows[0]._tr.get_or_add_trPr().append(OxmlElement('w:tblHeader'))
    for ri, r in enumerate([head]+rows):
        if ri: T.rows[ri]._tr.get_or_add_trPr().append(OxmlElement('w:cantSplit'))
        for ci, x in enumerate(r):
            c = T.cell(ri, ci); c.width = Mm(w[ci]); P = runs(c.paragraphs[0], x, ri == 0); P.paragraph_format.space_before = Pt(2); P.paragraph_format.space_after = Pt(2); P.paragraph_format.keep_with_next = ri < len(rows)
            if ri and NUM.match(x): P.alignment = WD_ALIGN_PARAGRAPH.CENTER
            for z in P.runs: z.font.size = Pt(11)
            if ri == 0: shade(c._tc.get_or_add_tcPr(), 'E6EDF5')
    for ci, x in enumerate(w): T.columns[ci].width = Mm(x)
    D.add_paragraph().paragraph_format.space_after = Pt(2)

D.core_properties.title = 'Current transformer field guide'; D.core_properties.author = '400 kV RS Karjat'
P = D.add_paragraph(); P.alignment = WD_ALIGN_PARAGRAPH.CENTER; P.add_run().add_picture(io.BytesIO(cover), width=Mm(FW))
P = D.add_paragraph(); P.add_run().add_picture(io.BytesIO(lims), width=Mm(FW)); P.paragraph_format.space_before = Pt(10)
P = D.add_paragraph(); P.add_run().add_break(WD_BREAK.PAGE)
P = D.add_paragraph(); r = P.add_run('Inside this guide'); r.bold = True; r.font.size = Pt(20)
for t in C.TABS:
    P = D.add_paragraph(); r = P.add_run(t['label']); r.bold = True; r.font.size = Pt(13); r.font.color.rgb = RGBColor.from_string(ACC[t['id']]); P.paragraph_format.space_before = Pt(8); P.paragraph_format.keep_with_next = True
    pborder(P, 'bottom', ACC[t['id']], '12', '2')
    for g in t['groups']:
        for it in g['items']:
            P = D.add_paragraph(); P.paragraph_format.space_after = Pt(2); r = P.add_run(it['title'] + '  '); r.bold = True; r.font.size = Pt(11.5); runs(P, it['key'], color='5B6B7E', size=11)
P = D.add_paragraph(C.NOTE); P.paragraph_format.space_before = Pt(12); P.runs[0].font.size = Pt(9.5); P.runs[0].font.color.rgb = RGBColor(0x5B, 0x6B, 0x7E)
k = 0
for t in C.TABS:
    H = D.add_heading('  ' + t['label'], 1); H.paragraph_format.page_break_before = True; shade(H._p.get_or_add_pPr(), ACC[t['id']])
    for g in t['groups']:
        if g.get('label'): P = D.add_paragraph(); r = P.add_run(g['label']); r.bold = True; r.font.size = Pt(13); r.font.color.rgb = RGBColor.from_string(ACC[t['id']]); P.paragraph_format.keep_with_next = True; P.paragraph_format.space_before = Pt(10)
        for it in g['items']:
            H = D.add_heading(it['title'], 2); pborder(H, 'left', ACC[t['id']], '30', '8')
            P = D.add_paragraph(it['sub']); P.runs[0].font.color.rgb = RGBColor(0x5B, 0x6B, 0x7E); P.paragraph_format.keep_with_next = True; P.paragraph_format.space_after = Pt(2)
            P = runs(D.add_paragraph(), it['key'], size=13); P.paragraph_format.keep_with_next = True
            callout('Remember', it['take'], 'FBF1EC' if t['id'] == 'tests' else 'F2F5F9', ACC[t['id']], ACC[t['id']])
            for b in it['blocks']:
                if b[0] == 'p': runs(D.add_paragraph(), b[1])
                elif b[0] == 'h': H = D.add_heading(b[1], 3); [setattr(z.font.color, 'rgb', RGBColor.from_string(ACC[t['id']])) for z in H.runs]
                elif b[0] == 'ul': [runs(D.add_paragraph(style='List Bullet'), x) for x in b[1]]
                elif b[0] == 'ol':
                    nid = newnum()
                    for x in b[1]:
                        P = runs(D.add_paragraph(style='List Number'), x); np = P._p.get_or_add_pPr().get_or_add_numPr(); np.get_or_add_ilvl().val = 0; np.get_or_add_numId().val = nid
                elif b[0] == 'eq': calc(b[1])
                elif b[0] == 'warn': callout('Safety', b[1], 'FDF0EA', 'C2410C', 'B23A0B')
                elif b[0] == 'tip': callout('Good to know', b[1], 'EEF7F1', '2E8B57', '2E7A4E')
                elif b[0] == 'fig':
                    k += 1; P = D.add_paragraph(); P.alignment = WD_ALIGN_PARAGRAPH.CENTER; P.paragraph_format.keep_with_next = True
                    P.add_run().add_picture(io.BytesIO(png[k-1]), width=Mm(FW if '0 0 1024' in b[1] else 146))
                    runs(D.add_paragraph(style='Caption'), f'Figure {k}. {b[2]}').alignment = WD_ALIGN_PARAGRAPH.CENTER
                elif b[0] == 'table': table(b[1], b[2])
P = S.footer.paragraphs[0]; r = P.add_run('Current transformer field guide · 400 kV RS Karjat    Page '); r.font.size = Pt(9); field(P, 'PAGE')
D.save(out/'CT_Literature.docx'); print('built', sorted((x.name, x.stat().st_size) for x in out.iterdir()), (root/'data/ct_literature.json').stat().st_size)
