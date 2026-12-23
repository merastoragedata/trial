#!/usr/bin/env python3
"""Build the CT literature from tools/ct_lit_content.py:
   data/ct_literature.json, docs/literature/CT_Literature.pdf and docs/literature/CT_Literature.docx
Run after editing the content:  pip install playwright python-docx && playwright install chromium
                                python3 tools/build_ct_literature.py"""
import html, io, json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import ct_lit_content as C
from playwright.sync_api import sync_playwright
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor
root = pathlib.Path(__file__).resolve().parent.parent; out = root/'docs/literature'; out.mkdir(parents=True, exist_ok=True)
(root/'data/ct_literature.json').write_text(json.dumps(dict(title=C.TITLE, subtitle=C.SUBTITLE, note=C.NOTE, tabs=C.TABS), ensure_ascii=False, separators=(',', ':')))

# ---------- PDF
def inl(s):
    s = html.escape(s, quote=False); s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    return re.sub(r'\^\{([^}]*)\}', r'<sup>\1</sup>', re.sub(r'_\{([^}]*)\}', r'<sub>\1</sub>', s))
fn = [0]
def blk(b):
    k = b[0]
    if k == 'p': return f'<p>{inl(b[1])}</p>'
    if k == 'h': return f'<h4>{inl(b[1])}</h4>'
    if k in ('ul', 'ol'): return f'<{k}>' + ''.join(f'<li>{inl(x)}</li>' for x in b[1]) + f'</{k}>'
    if k == 'eq': return '<div class="eq">' + ''.join(f'<div>{inl(x)}</div>' for x in b[1]) + '</div>'
    if k in ('warn', 'tip'): return f'<div class="{k}">{inl(b[1])}</div>'
    if k == 'table': return '<table><thead><tr>' + ''.join(f'<th>{inl(x)}</th>' for x in b[1]) + '</tr></thead><tbody>' + ''.join('<tr>' + ''.join(f'<td>{inl(x)}</td>' for x in r) + '</tr>' for r in b[2]) + '</tbody></table>'
    fn[0] += 1; return f'<figure>{b[1]}<figcaption><b>Figure {fn[0]}.</b> {inl(b[2])}</figcaption></figure>'
body = toc = ''; n = 0
for t in C.TABS:
    n += 1; m = 0; body += f'<h2>{t["label"]}</h2>'; toc += f'<div class="t1">{t["label"]}</div>'
    for g in t['groups']:
        if g.get('label'): body += f'<div class="grp">{g["label"]}</div>'
        for it in g['items']:
            m += 1; toc += f'<div class="t2">{html.escape(it["title"])}</div>'
            body += f'<section><div class="hd"><h3>{html.escape(it["title"])}</h3><div class="sub">{html.escape(it["sub"])}</div></div>' + ''.join(map(blk, it['blocks'])) + '</section>'
css = '''@page{size:A4}*{box-sizing:border-box}body{margin:0;font:10.8pt/1.42 "Fira Sans","Source Sans 3",Arial,sans-serif;color:#17263A}
.cover{background:#17263A;color:#fff;padding:12mm 12mm 10mm;margin-bottom:6mm}.cover h1{font-size:26pt;margin:0;font-weight:600;line-height:1.1}.cover p{margin:3mm 0 0;color:#D3DDE8;font-size:12pt}
.toc{columns:2;column-gap:10mm;break-after:page}.t1{font-weight:600;margin:3mm 0 1mm;break-after:avoid}.t2{padding-left:5mm;color:#33445A;margin:.8mm 0}.src{font-size:9.5pt;color:#4C5B6E;column-span:all;margin-top:6mm}
h2{font-size:19pt;margin:0 0 3mm;font-weight:600;break-before:page;break-after:avoid;border-bottom:2px solid #17263A;padding-bottom:1.5mm}.toc+h2{break-before:auto}
.grp{font-size:13.5pt;font-weight:600;color:#6A4FB3;margin:5mm 0 2mm;break-after:avoid}h3{font-size:14pt;margin:0;font-weight:600}.hd{margin:6mm 0 2mm;break-after:avoid;break-inside:avoid}.sub{color:#5B6B7E}
h4{font-size:11.2pt;margin:3mm 0 1mm;break-after:avoid;font-weight:600}p{margin:0 0 2mm;orphans:3;widows:3}ul,ol{margin:0 0 2.5mm;padding-left:6mm}li{margin:.7mm 0}
.eq{background:#F1F5FA;padding:2mm 4mm;margin:1.5mm 0 2.5mm;break-inside:avoid}.eq div{margin:.8mm 0}.warn,.tip{padding:2.5mm 4mm;margin:2.5mm 0;break-inside:avoid;background:#FBEAE3}.tip{background:#E9F3EC}
table{width:100%;border-collapse:collapse;font-size:10pt;margin:1.5mm 0 3mm;break-inside:avoid}th{text-align:left;border-bottom:1.4px solid #17263A;padding:1.2mm 2mm;font-weight:600}td{border-bottom:1px solid #DDE4EB;padding:1.2mm 2mm;vertical-align:top}
figure{margin:2mm auto 3mm;break-inside:avoid;width:86%}figure svg{width:100%;display:block}figure:has(svg[viewBox^="0 0 1024"]){width:100%}figcaption{font-size:9.3pt;color:#4C5B6E;margin-top:1mm}sub,sup{font-size:72%;line-height:0}'''
doc = f'<!doctype html><html lang="en"><meta charset="utf-8"><title>{C.TITLE}</title><style>{css}</style><body><div class="cover"><h1>{C.TITLE}</h1><p>{C.SUBTITLE}<br>400 kV RS Karjat</p></div><div class="toc">{toc}<div class="src">{C.NOTE}</div></div>{body}'
figs = [b[1] for t in C.TABS for g in t['groups'] for it in g['items'] for b in it['blocks'] if b[0] == 'fig']; png = []
with sync_playwright() as p:
    br = p.chromium.launch(); q = br.new_page(); q.set_content(doc); q.wait_for_timeout(500)
    q.pdf(path=str(out/'CT_Literature.pdf'), format='A4', print_background=True, margin=dict(top='15mm', bottom='16mm', left='17mm', right='17mm'), display_header_footer=True, header_template='<span></span>', footer_template='<div style="font:8pt Arial;color:#5B6B7E;width:100%;padding:0 17mm;display:flex;justify-content:space-between"><span>CT literature, 400 kV RS Karjat</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>')
    q = br.new_page(device_scale_factor=2, viewport=dict(width=1000, height=800))
    for s in figs:
        q.set_content(f'<body style="margin:0;background:#fff"><div id="x" style="width:960px">{s}</div>'); png.append(q.locator('#x').screenshot())
    br.close()

# ---------- Word
D = Document(); S = D.sections[0]; S.page_width, S.page_height = Mm(210), Mm(297); S.left_margin = S.right_margin = Mm(19); S.top_margin = S.bottom_margin = Mm(18); FW = 172
def font(st, size, bold=False, color='17263A', before=0, after=4, keep=False):
    st.font.name = 'Calibri'; st.font.size = Pt(size); st.font.bold = bold; st.font.color.rgb = RGBColor.from_string(color); rf = st.element.get_or_add_rPr().get_or_add_rFonts()
    for a in ('w:ascii', 'w:hAnsi', 'w:eastAsia', 'w:cs'): rf.set(qn(a), 'Calibri')
    for a in ('w:asciiTheme', 'w:hAnsiTheme', 'w:eastAsiaTheme', 'w:cstheme'): rf.attrib.pop(qn(a), None)
    f = st.paragraph_format; f.space_before, f.space_after, f.keep_with_next = Pt(before), Pt(after), keep
font(D.styles['Normal'], 11); font(D.styles['Title'], 26, True, after=4); font(D.styles['Heading 1'], 19, True, before=0, after=6, keep=True); font(D.styles['Heading 2'], 14, True, before=14, after=2, keep=True); font(D.styles['Heading 3'], 11.5, True, '1F6FB2', 8, 2, True); font(D.styles['Caption'], 9.5, False, '4C5B6E', 2, 8)
D.styles['List Bullet'].paragraph_format.space_after = D.styles['List Number'].paragraph_format.space_after = Pt(2)
def shade(el, col):
    x = OxmlElement('w:shd'); x.set(qn('w:val'), 'clear'); x.set(qn('w:color'), 'auto'); x.set(qn('w:fill'), col); el.append(x)
def runs(P, s, bold=False):
    for part in re.split(r'(\*\*.+?\*\*)', s):
        bb = part.startswith('**') and part.endswith('**') and len(part) > 4
        for q in re.split(r'([_^]\{[^}]*\})', part[2:-2] if bb else part):
            if not q: continue
            m = re.match(r'([_^])\{(.*)\}$', q); r = P.add_run(m[2] if m else q); r.bold = (bb or bold) or None
            if m: setattr(r.font, 'subscript' if m[1] == '_' else 'superscript', True)
    return P
def field(P, code):
    for t, v in (('begin', None), (None, code), ('separate', None), ('end', None)):
        r = P.add_run()
        if t: e = OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'), t)
        else: e = OxmlElement('w:instrText'); e.set(qn('xml:space'), 'preserve'); e.text = v
        r._r.append(e)
def boxed(lines, col):
    for i, l in enumerate(lines):
        P = runs(D.add_paragraph(), l); shade(P._p.get_or_add_pPr(), col); P.paragraph_format.left_indent = Mm(3); P.paragraph_format.space_after = Pt(8 if i == len(lines)-1 else 0); P.paragraph_format.keep_with_next = i < len(lines)-1
def edge(k):
    e = OxmlElement('w:'+k); [e.set(qn('w:'+a), v) for a, v in (('val', 'single'), ('sz', '4'), ('space', '0'), ('color', 'B9C5D1'))]; return e
def newnum():   # each numbered list restarts at 1
    N = D.part.numbering_part.element; base = D.styles['List Number'].element.pPr.numPr.numId.val
    ab = next(x for x in N.findall(qn('w:num')) if x.get(qn('w:numId')) == str(base)).find(qn('w:abstractNumId')).get(qn('w:val'))
    x = N.add_num(int(ab)); x.add_lvlOverride(0).add_startOverride(1); return x.numId
D.core_properties.title = C.TITLE; D.core_properties.author = '400 kV RS Karjat'
D.add_paragraph(C.TITLE, 'Title'); D.add_paragraph(C.SUBTITLE + '. 400 kV RS Karjat.')
n = 0
for t in C.TABS:
    n += 1; P = D.add_paragraph(style='Normal'); P.paragraph_format.space_before = Pt(6); P.paragraph_format.space_after = Pt(1); P.add_run(t["label"]).bold = True
    P = D.add_paragraph('; '.join(i['title'] for g in t['groups'] for i in g['items'])); P.paragraph_format.left_indent = Mm(6)
P = D.add_paragraph(C.NOTE); P.paragraph_format.space_before = Pt(12); P.runs[0].font.size = Pt(9.5)
n = k = 0
for t in C.TABS:
    n += 1; m = 0; H = D.add_heading(t["label"], 1); H.paragraph_format.page_break_before = True
    for g in t['groups']:
        if g.get('label'): P = D.add_paragraph(); r = P.add_run(g['label']); r.bold = True; r.font.size = Pt(13); r.font.color.rgb = RGBColor(0x6A, 0x4F, 0xB3); P.paragraph_format.keep_with_next = True; P.paragraph_format.space_before = Pt(10)
        for it in g['items']:
            m += 1; D.add_heading(it["title"], 2); P = D.add_paragraph(it['sub']); P.runs[0].font.color.rgb = RGBColor(0x5B, 0x6B, 0x7E); P.paragraph_format.keep_with_next = True
            for b in it['blocks']:
                if b[0] == 'p': runs(D.add_paragraph(), b[1])
                elif b[0] == 'h': D.add_heading(b[1], 3)
                elif b[0] == 'ul': [runs(D.add_paragraph(style='List Bullet'), x) for x in b[1]]
                elif b[0] == 'ol':
                    nid = newnum()
                    for x in b[1]:
                        P = runs(D.add_paragraph(style='List Number'), x); np = P._p.get_or_add_pPr().get_or_add_numPr(); np.get_or_add_ilvl().val = 0; np.get_or_add_numId().val = nid
                elif b[0] == 'eq': boxed(b[1], 'F1F5FA')
                elif b[0] in ('warn', 'tip'): boxed([b[1]], 'FBEAE3' if b[0] == 'warn' else 'E9F3EC')
                elif b[0] == 'fig':
                    P = D.add_paragraph(); P.alignment = WD_ALIGN_PARAGRAPH.CENTER; P.paragraph_format.keep_with_next = True; pic = P.add_run().add_picture(io.BytesIO(png[k]), width=Mm(FW if '0 0 1024' in b[1] else 145)); pic._inline.docPr.set('descr', re.sub(r'[*_{}^]', '', b[2])); k += 1
                    runs(D.add_paragraph(style='Caption'), f'Figure {k}. {b[2]}').alignment = WD_ALIGN_PARAGRAPH.CENTER
                elif b[0] == 'table':
                    T = D.add_table(1, len(b[1])); T.style = 'Table Grid'; T.autofit = False; bd = OxmlElement('w:tblBorders'); [bd.append(e) for e in map(edge, ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'))]; T._tbl.tblPr.append(bd); L = [max(4, *(len(r[i]) for r in [b[1]]+b[2])) for i in range(len(b[1]))]; L = [min(x, 60)**.7 for x in L]; w = [FW*x/sum(L) for x in L]
                    for r in b[2]: T.add_row()
                    trp = T.rows[0]._tr.get_or_add_trPr(); trp.append(OxmlElement('w:tblHeader'))
                    for ri, r in enumerate([b[1]]+b[2]):
                        T.rows[ri]._tr.get_or_add_trPr().append(OxmlElement('w:cantSplit')) if ri else None
                        for ci, x in enumerate(r):
                            c = T.cell(ri, ci); c.width = Mm(w[ci]); P = runs(c.paragraphs[0], x, ri == 0); P.paragraph_format.space_before = Pt(2); P.paragraph_format.space_after = Pt(2); P.paragraph_format.keep_with_next = ri < len(b[2])
                            for z in P.runs: z.font.size = Pt(10)
                            if ri == 0: shade(c._tc.get_or_add_tcPr(), 'E6EDF5')
                    for ci, x in enumerate(w): T.columns[ci].width = Mm(x)
                    D.add_paragraph().paragraph_format.space_after = Pt(2)
P = S.footer.paragraphs[0]; P.add_run('CT literature, 400 kV RS Karjat    Page '); field(P, 'PAGE')
D.save(out/'CT_Literature.docx'); print('built', [(x.name, x.stat().st_size) for x in out.iterdir()], (root/'data/ct_literature.json').stat().st_size)
