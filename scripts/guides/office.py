"""Builds the pricing workbook and the Get Paid templates: python3 scripts/guides/office.py
Needs openpyxl and python-docx. The workbook is opened and saved once by LibreOffice so the answers show in previews."""
import json, os, re, subprocess, tempfile
from openpyxl import Workbook
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../downloads")
INK, INK2, BRAND, SOFT, TINT, SURF, LINE = "111110", "5C5B57", "DB6235", "FCEBE2", "FFF8F3", "F8F7F4", "E6E4DE"
F = "Arial"
fill = lambda c: PatternFill("solid", fgColor=c)
thin = Side(style="thin", color=LINE)
dark = Side(style="thin", color=INK)
GBP, GBP2, PCT = '"£"#,##0;[Red]-"£"#,##0', '"£"#,##0.00;[Red]-"£"#,##0.00', "0.0%"

wb = Workbook()

def sheet(name, title, intro, widths, colour=INK):
    ws = wb.create_sheet(name)
    ws.sheet_view.showGridLines = False
    ws.sheet_format.defaultRowHeight = 21; ws.sheet_format.customHeight = True
    ws.sheet_properties.tabColor = colour
    for i, w in enumerate(widths):
        ws.column_dimensions["ABCDEFGHIJ"[i]].width = w
    last = "ABCDEFGHIJ"[len(widths) - 1]
    for r, h in ((1, 8), (2, 22), (3, 34), (4, 34), (5, 12)):
        ws.row_dimensions[r].height = h
        for c in range(1, len(widths) + 1):
            ws.cell(r, c).fill = fill(INK)
    ws["B2"] = "BUILDER OS  ·  THE PRICING WORKBOOK"; ws["B2"].font = Font(name=F, size=9, bold=True, color="F0936C")
    ws["B3"] = title; ws["B3"].font = Font(name=F, size=20, bold=True, color="FFFFFF"); ws["B3"].alignment = Alignment(vertical="center")
    ws.merge_cells(f"B4:{last}4"); ws["B4"] = intro; ws["B4"].font = Font(name=F, size=11, color="C9C8C2"); ws["B4"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.page_setup.orientation = "portrait"; ws.page_setup.paperSize = 9; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 1
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.oddFooter.left.text = "Builder OS"; ws.oddFooter.right.text = "&P"
    return ws

def put(ws, ref, v, size=11, bold=False, color=INK, bg=None, fmt=None, right=False, wrap=False, line=True):
    c = ws[ref]; c.value = v; c.font = Font(name=F, size=size, bold=bold, color=color)
    if bg: c.fill = fill(bg)
    if fmt: c.number_format = fmt
    c.alignment = Alignment(horizontal="right" if right else None, vertical="center", wrap_text=wrap)
    if line: c.border = Border(bottom=thin)
    return c

def inp(ws, ref, v, fmt=GBP):
    c = put(ws, ref, v, bg=SOFT, fmt=fmt, right=not isinstance(v, str))
    c.border = Border(bottom=Side(style="thin", color=BRAND))
    if fmt in (GBP, GBP2, PCT, "0.0", "0"):
        dv = DataValidation(type="decimal", operator="greaterThanOrEqual", formula1="0", allow_blank=True, showErrorMessage=True, errorTitle="Numbers only", error="Type a number, with no letters or £ sign.")
        ws.add_data_validation(dv); dv.add(ref)
    return c

def heads(ws, r, cols):
    for col, text, right in cols:
        c = ws[f"{col}{r}"]; c.value = text; c.font = Font(name=F, size=9, bold=True, color=INK2); c.alignment = Alignment(horizontal="right" if right else None, wrap_text=True, vertical="bottom"); c.border = Border(bottom=dark)

def h2(ws, ref, text):
    ws[ref] = text; ws[ref].font = Font(name=F, size=13, bold=True, color=INK)

def total(ws, r, cols, label, value, fmt=GBP, brand=False):
    for col in cols:
        c = ws[f"{col}{r}"]; c.fill = fill(BRAND if brand else INK); c.font = Font(name=F, size=12, bold=True, color="FFFFFF"); c.alignment = Alignment(vertical="center")
    ws.row_dimensions[r].height = 24
    ws[f"{cols[0]}{r}"] = label
    v = ws[f"{cols[-1]}{r}"]; v.value = value; v.number_format = fmt; v.alignment = Alignment(horizontal="right", vertical="center")

def note(ws, ref, text, to=None, h=None):
    if to: ws.merge_cells(f"{ref}:{to}")
    ws[ref] = text; ws[ref].font = Font(name=F, size=10, color=INK2); ws[ref].alignment = Alignment(wrap_text=True, vertical="top")
    if h: ws.row_dimensions[ws[ref].row].height = h

# ── Start here ──
wb.remove(wb.active)
ws = sheet("Start here", "Start here", "Work out what to charge, then keep the profit. Go through the sheets in order the first time.", [3, 24, 62, 24], BRAND)
h2(ws, "B7", "How it works")
put(ws, "B8", "Type in these", bg=SOFT); put(ws, "C8", "Peach cells are yours. They've got example figures in, so type over them.")
put(ws, "B9", "Leave these", bg=SURF); put(ws, "C9", "Everything else works itself out.")
h2(ws, "B11", "The sheets")
heads(ws, 12, [("B", "Sheet", False), ("C", "What it does", False), ("D", "How often", False)])
for i, (a, b, c) in enumerate([
    ("Overheads", "What it costs to keep the business open, as a percentage to add to every job", "Once a year"),
    ("Labour", "What each person really costs you for a day on site", "When pay changes"),
    ("Job price", "Builds a price from your costs, with contingency, overheads and profit", "Every quote"),
    ("Pots", "Splits a payment into tax, profit, pay and bills", "Every payment"),
    ("Job review", "What a finished job really made, and where it went over", "Every finished job"),
]):
    r = 13 + i
    put(ws, f"B{r}", a, bold=True); ws[f"B{r}"].hyperlink = f"#'{a}'!A1"; ws[f"B{r}"].font = Font(name=F, size=11, bold=True, color="A83F15", underline="single")
    put(ws, f"C{r}", b, wrap=True); put(ws, f"D{r}", c, color=INK2)
    ws.row_dimensions[r].height = 30
h2(ws, "B20", "Your numbers at a glance")
for r, a, f, fmt in ((21, "Your overhead rate", "=Overheads!C28", PCT), (22, "Your example job, before VAT", "='Job price'!E38", GBP), (23, "Profit in it", "='Job price'!E37", GBP)):
    put(ws, f"B{r}", a); ws.merge_cells(f"B{r}:C{r}"); put(ws, f"D{r}", f, bold=True, fmt=fmt, right=True)
note(ws, "B25", "Example figures only. Tax figures are for 2026 to 2027. This is general information, not financial or tax advice, so check with your accountant. Free from Builder OS: www.builder-os.co.uk", "D25", 44)

# ── Overheads ──
ws = sheet("Overheads", "Overheads", "What you'd still pay if you had no jobs on. Type in what you spend in a whole year.", [3, 52, 20, 40])
heads(ws, 7, [("B", "In a year", False), ("C", "Amount", True), ("D", "Notes", False)])
items = [("Vans: lease, tax, insurance, MOT, repairs", 9600), ("Fuel you don't charge to a job", 2400), ("Insurance", 2200), ("Yard, storage or office rent", 4800), ("Phones and internet", 900), ("Software and subscriptions", 1100), ("Accountant and bookkeeping", 2400), ("Tools and replacements", 2600), ("Marketing, website, sign writing", 1800), ("Workwear and safety kit", 700), ("Training, cards and memberships", 900), ("Bank and card charges, loan interest", 600), ("Office wages, or your partner's time", 10000), ("Your own pay for time not on jobs", 20000), ("Anything else", 0)]
for i, (a, v) in enumerate(items):
    r = 8 + i; put(ws, f"B{r}", a); inp(ws, f"C{r}", v); put(ws, f"D{r}", None, bg=TINT)
total(ws, 23, "BC", "Total overheads", "=SUM(C8:C22)")
h2(ws, "B25", "Turn it into a percentage")
put(ws, "B26", "Direct job costs in a year (labour, materials, subbies, site costs)"); inp(ws, "C26", 300000); ws["B26"].alignment = Alignment(wrap_text=True, vertical="center"); ws.row_dimensions[26].height = 30
put(ws, "B27", "Which is this much a month in overheads"); put(ws, "C27", "=C23/12", fmt=GBP, right=True)
total(ws, 28, "BC", "Your overhead rate", '=IF(C26>0,C23/C26,0)', PCT, True)
note(ws, "B29", "Use the work you're confident of getting, not what you're hoping for. The Job price sheet picks this rate up by itself.", "D29", 30)

# ── Labour ──
ws = sheet("Labour", "Labour", "What a person costs you for each day they're really on site. Works for employees. Price subbies at what they charge you.", [3, 26, 13, 14, 15, 14, 14, 15, 15])
heads(ws, 7, [("B", "Who", False), ("C", "Pay for a day", True), ("D", "Paid days a year", True), ("E", "Days not on site", True), ("F", "Employer NI", True), ("G", "Pension", True), ("H", "Cost for the year", True), ("I", "Cost per site day", True)])
ws.row_dimensions[7].height = 30
for i in range(8):
    r = 8 + i; ex = [("Bricklayer (example)", 200, 260, 40), ("Labourer (example)", 130, 260, 40)][i] if i < 2 else (None, None, None, None)
    inp(ws, f"B{r}", ex[0], "@"); inp(ws, f"C{r}", ex[1]); inp(ws, f"D{r}", ex[2], "0"); inp(ws, f"E{r}", ex[3], "0")
    ws[f"B{r}"].alignment = Alignment(horizontal="left", vertical="center")
    put(ws, f"F{r}", f'=IF(C{r}*D{r}>0,MAX(0,C{r}*D{r}-$D$19)*$D$18,"")', fmt=GBP, right=True)
    put(ws, f"G{r}", f'=IF(C{r}*D{r}>0,MAX(0,MIN(C{r}*D{r},$D$22)-$D$21)*$D$20,"")', fmt=GBP, right=True)
    put(ws, f"H{r}", f'=IF(C{r}*D{r}>0,C{r}*D{r}+F{r}+G{r},"")', fmt=GBP, right=True)
    put(ws, f"I{r}", f'=IF(AND(C{r}*D{r}>0,D{r}>E{r}),H{r}/(D{r}-E{r}),"")', fmt=GBP, right=True, bold=True)
h2(ws, "B17", "Rates for 2026 to 2027")
for r, a, v, fmt in ((18, "Employer National Insurance", 0.15, PCT), (19, "Paid on earnings above", 5000, GBP), (20, "Your pension contribution", 0.03, PCT), (21, "Pension counted from", 6240, GBP), (22, "Pension counted up to", 50270, GBP)):
    put(ws, f"B{r}", a); ws.merge_cells(f"B{r}:C{r}"); inp(ws, f"D{r}", v, fmt)
note(ws, "B24", "Days not on site: 28 days of paid holiday for someone on 5 days a week, plus sickness, training and gaps between jobs. Employment Allowance can lower your National Insurance bill, so ask your accountant what you really pay.", "I24", 32)

# ── Job price ──
ws = sheet("Job price", "Job price", "The example is the garage conversion from the guide. Type over it with your own job.", [3, 44, 14, 16, 18])
def block(r, title, qh, rows, n):
    h2(ws, f"B{r}", title); heads(ws, r + 1, [("B", "What", False), ("C", qh, True), ("D", "Cost each", True), ("E", "Total", True)])
    for i in range(n):
        a, q, c = rows[i] if i < len(rows) else (None, None, None); k = r + 2 + i
        inp(ws, f"B{k}", a, "@"); ws[f"B{k}"].alignment = Alignment(horizontal="left", vertical="center"); inp(ws, f"C{k}", q, "0.0"); inp(ws, f"D{k}", c); put(ws, f"E{k}", f"=C{k}*D{k}", fmt=GBP, right=True)
block(7, "Labour (true cost per site day)", "Days", [("Two people on site", 19, 274), ("Your own time running it", 3, 274)], 4)
block(14, "Materials", "Quantity", [("Everything on the materials list", 1, 5900)], 3)
put(ws, "B19", "Waste to add"); put(ws, "C19", None); inp(ws, "D19", 0.08, PCT); put(ws, "E19", "=SUM(E16:E18)*D19", fmt=GBP, right=True)
block(21, "Subbies and site costs", "Quantity", [("Subbies", 1, 2050), ("Skips, scaffold, protection, building control, clean", 1, 2372)], 5)
total(ws, 29, "BCDE", "Direct costs", "=SUM(E9:E12)+SUM(E16:E19)+SUM(E23:E27)")
for r, a, v, f in ((31, "Contingency", 0.05, "=E29*D31"), (32, "Overheads (from the Overheads sheet)", None, "=(E29+E31)*D32")):
    put(ws, f"B{r}", a); put(ws, f"C{r}", None)
    inp(ws, f"D{r}", v, PCT) if v is not None else put(ws, f"D{r}", "=Overheads!C28", fmt=PCT, right=True)
    put(ws, f"E{r}", f, fmt=GBP, right=True)
put(ws, "B33", "What the job costs you in full", bold=True); put(ws, "C33", None); put(ws, "D33", None); put(ws, "E33", "=E29+E31+E32", fmt=GBP, right=True, bold=True)
put(ws, "B35", "Profit you want to keep, as a share of the price"); put(ws, "C35", None); inp(ws, "D35", 0.10, PCT); put(ws, "E35", None)
put(ws, "B36", "That's the same as adding this to your full cost"); put(ws, "C36", None); put(ws, "D36", "=IF(E33>0,E37/E33,0)", fmt=PCT, right=True); put(ws, "E36", None)
put(ws, "B37", "Profit"); put(ws, "C37", None); put(ws, "D37", None); put(ws, "E37", "=IF(D35<1,E33/(1-D35)-E33,0)", fmt=GBP, right=True)
total(ws, 38, "BCDE", "Price before VAT", "=E33+E37", GBP, True)
put(ws, "B39", "VAT"); put(ws, "C39", None); inp(ws, "D39", 0.20, PCT); put(ws, "E39", "=E38*D39", fmt=GBP, right=True)
total(ws, 40, "BCDE", "Price to the client", "=E38+E39")
note(ws, "B41", "Not VAT registered? Set VAT to 0%. Some building work has a lower rate, so check with your accountant.", "E41", 28)
h2(ws, "B43", "What if they want a discount?")
put(ws, "B44", "Knock this much off the price before VAT"); put(ws, "C44", None); inp(ws, "D44", 0.05, PCT); put(ws, "E44", "=E38*D44", fmt=GBP, right=True)
put(ws, "B45", "Profit you'd have left", bold=True); put(ws, "C45", None); put(ws, "D45", "=IF(E38*(1-D44)>0,E45/(E38*(1-D44)),0)", fmt=PCT, right=True); put(ws, "E45", "=E37-E44", fmt=GBP, right=True, bold=True)

# ── Pots ──
ws = sheet("Pots", "Pots", "Type in a payment the day it lands, then move the money. The example is the one in the guide.", [3, 52, 16, 18])
h2(ws, "B7", "The payment")
put(ws, "B8", "Amount that landed in your account, including VAT"); put(ws, "C8", None); inp(ws, "D8", 12000, GBP2)
put(ws, "B9", "VAT rate you charged (0% if you're not registered)"); put(ws, "C9", None); inp(ws, "D9", 0.20, PCT)
h2(ws, "B11", "How this job's price was made up")
heads(ws, 12, [("B", "Share of the price before VAT", False), ("C", "", False), ("D", "Share", True)])
put(ws, "B13", "Your own time on the job"); put(ws, "C13", None); inp(ws, "D13", 0.15, PCT)
put(ws, "B14", "Overheads"); put(ws, "C14", None); inp(ws, "D14", 0.15, PCT)
put(ws, "B15", "Profit"); put(ws, "C15", None); inp(ws, "D15", 0.10, PCT)
put(ws, "B16", "Tax to put away, from your pay and profit"); put(ws, "C16", None); inp(ws, "D16", 0.20, PCT)
h2(ws, "B18", "Move this much")
heads(ws, 19, [("B", "Where", False), ("C", "Order", True), ("D", "Amount", True)])
for r, a, n, f in ((20, "VAT and tax pot: VAT", 1, "=D8-D8/(1+D9)"), (21, "VAT and tax pot: tax", 2, "=(D8-D20)*(D13+D15)*D16"), (22, "Profit pot", 3, "=(D8-D20)*D15*(1-D16)"), (23, "You, as pay", 4, "=(D8-D20)*D13*(1-D16)"), (24, "Everyday account: overheads", 5, "=(D8-D20)*D14"), (25, "Everyday account: job costs", 6, "=D8-SUM(D20:D24)")):
    put(ws, f"B{r}", a); put(ws, f"C{r}", n, right=True, color=INK2); put(ws, f"D{r}", f, fmt=GBP2, right=True, bold=True)
total(ws, 26, "BCD", "Adds up to", "=SUM(D20:D25)", GBP2)
put(ws, "B28", "Going into the VAT and tax pot in total", bold=True); put(ws, "C28", None); put(ws, "D28", "=D20+D21", fmt=GBP2, right=True, bold=True)
note(ws, "B30", "Sole trader starting points: put away 20% if your yearly profit is around £30,000, 25% around £50,000 and 30% around £70,000. For a limited company, put away 25% of the profit after wages. Your accountant can give you a closer figure.", "D30", 46)

# ── Job review ──
ws = sheet("Job review", "Job review", "Do this for every finished job. It takes ten minutes and makes the next price better.", [3, 40, 17, 17, 17, 15])
put(ws, "B7", "Job"); inp(ws, "C7", "Garage (example)", "@"); ws.merge_cells("C7:F7")
heads(ws, 9, [("B", "", False), ("C", "What you priced", True), ("D", "What it cost", True), ("E", "Over or under", True), ("F", "Difference", True)])
for i, (a, q, c) in enumerate([("Labour", 6028, 6850), ("Materials", 6372, 6540), ("Subbies", 2050, 2050), ("Site costs", 2372, 2210), ("Contingency", 841, 0)]):
    r = 10 + i; put(ws, f"B{r}", a); inp(ws, f"C{r}", q); inp(ws, f"D{r}", c); put(ws, f"E{r}", f"=D{r}-C{r}", fmt='"£"#,##0" over";"£"#,##0" under";"Spot on"', right=True); put(ws, f"F{r}", f'=IF(C{r}>0,E{r}/C{r},"")', fmt='+0%;-0%;0%', right=True)
for c, col in (("E", 0),):
    ws.conditional_formatting.add("E10:F14", FormulaRule(formula=["$E10>0"], font=Font(color="B13B22", bold=True)))
    ws.conditional_formatting.add("E10:F14", FormulaRule(formula=["$E10<0"], font=Font(color="2F7A4B", bold=True)))
total(ws, 15, "BCDEF", "Total job costs", None); 
for col, f in (("C", "=SUM(C10:C14)"), ("D", "=SUM(D10:D14)")):
    ws[f"{col}15"] = f; ws[f"{col}15"].number_format = GBP; ws[f"{col}15"].alignment = Alignment(horizontal="right", vertical="center")
h2(ws, "B17", "What it made")
heads(ws, 18, [("B", "", False), ("C", "What you priced", True), ("D", "What happened", True)])
put(ws, "B19", "Price before VAT, with paid extras"); inp(ws, "C19", 23551); inp(ws, "D19", 23551)
put(ws, "B20", "Overheads this job should pay"); inp(ws, "C20", 3533); put(ws, "D20", "=C20", fmt=GBP, right=True)
put(ws, "B21", "Profit", bold=True); put(ws, "C21", "=C19-C15-C20", fmt=GBP, right=True, bold=True); put(ws, "D21", "=D19-D15-D20", fmt=GBP, right=True, bold=True)
total(ws, 22, "BCD", "Profit as a share of the price", '=IF(D19>0,D21/D19,0)', PCT, True); ws["C22"] = '=IF(C19>0,C21/C19,0)'; ws["C22"].number_format = PCT; ws["C22"].alignment = Alignment(horizontal="right", vertical="center")
h2(ws, "B24", "What will I do differently?")
for r, a in ((25, "What went over, and why?"), (26, "Did I do any work I didn't bill?"), (27, "What will I change on the next quote?")):
    put(ws, f"B{r}", a, wrap=True); inp(ws, f"C{r}", None, "@"); ws.merge_cells(f"C{r}:F{r}"); ws.row_dimensions[r].height = 36
wb.active = 0
wb["Labour"].page_setup.orientation = "landscape"
for x in wb:
    x.page_margins.left = x.page_margins.right = 0.4; x.page_margins.top = 0.5
    for r in range(6, x.max_row + 1):
        if x.row_dimensions[r].height is None: x.row_dimensions[r].height = 21
wb.properties.creator = "Builder OS"; wb.properties.title = "The pricing workbook"
with tempfile.TemporaryDirectory() as t:
    src = os.path.join(t, "builder-os-pricing-workbook.xlsx"); wb.save(src)
    subprocess.run(["soffice", "--headless", f"-env:UserInstallation=file://{t}/lo", "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", os.path.join(t, "o"), src], check=True, capture_output=True, timeout=90)
    os.replace(os.path.join(t, "o", "builder-os-pricing-workbook.xlsx"), os.path.join(OUT, "builder-os-pricing-workbook.xlsx")) if os.stat(t).st_dev == os.stat(OUT).st_dev else open(os.path.join(OUT, "builder-os-pricing-workbook.xlsx"), "wb").write(open(os.path.join(t, "o", "builder-os-pricing-workbook.xlsx"), "rb").read())

# ── Word templates ──
from docx import Document
from docx.enum.section import WD_ORIENT
from docx.enum.text import WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor

M = json.load(open(os.path.join(HERE, "messages.json"), encoding="utf8"))
d = Document()
s = d.sections[0]; s.page_width, s.page_height = Mm(210), Mm(297); s.left_margin = s.right_margin = Mm(20); s.top_margin, s.bottom_margin = Mm(18), Mm(18)
st = d.styles["Normal"]; st.font.name = F; st.font.size = Pt(10.5); st.element.rPr.rFonts.set(qn("w:eastAsia"), F); st.paragraph_format.space_after = Pt(6)
for name, size in (("Title", 26), ("Heading 1", 22), ("Heading 2", 13)):
    h = d.styles[name]; h.font.name = F; h.font.size = Pt(size); h.font.bold = True; h.font.color.rgb = RGBColor(0x11, 0x11, 0x10); h.element.rPr.rFonts.set(qn("w:asciiTheme"), F) if False else None
    rf = h.element.rPr.rFonts
    for a in list(rf.attrib): del rf.attrib[a]
    for a in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"): rf.set(qn(a), F)
    h.paragraph_format.space_before = Pt(0 if size > 13 else 14); h.paragraph_format.space_after = Pt(4)
    for b in h.element.pPr.findall(qn("w:pBdr")): h.element.pPr.remove(b)
def shade(cell, c):
    e = OxmlElement("w:shd"); e.set(qn("w:val"), "clear"); e.set(qn("w:color"), "auto"); e.set(qn("w:fill"), c); cell._tc.get_or_add_tcPr().append(e)
def grid(t, c="C9C8C2"):
    b = OxmlElement("w:tblBorders")
    for k in ("top", "left", "bottom", "right", "insideH", "insideV"):
        e = OxmlElement(f"w:{k}"); e.set(qn("w:val"), "single"); e.set(qn("w:sz"), "4"); e.set(qn("w:color"), c); b.append(e)
    t._tbl.tblPr.append(b)
def tab(rows, widths, head=False, height=None, labels=()):
    t = d.add_table(rows=len(rows), cols=len(widths)); t.autofit = False; grid(t)
    for j, w in enumerate(widths): t.columns[j].width = Mm(w)
    for i, row in enumerate(rows):
        if height and not (head and i == 0): t.rows[i].height = Mm(height)
        for j, v in enumerate(row):
            c = t.cell(i, j); c.width = Mm(widths[j]); p = c.paragraphs[0]; p.paragraph_format.space_after = Pt(3); p.paragraph_format.space_before = Pt(3)
            r = p.add_run(v)
            if head and i == 0: shade(c, INK); r.font.color.rgb = RGBColor(255, 255, 255); r.bold = True; r.font.size = Pt(9.5)
            elif j in labels: shade(c, SURF); r.bold = True; r.font.size = Pt(9.5)
    if head:
        e = OxmlElement("w:tblHeader"); e.set(qn("w:val"), "true"); t.rows[0]._tr.get_or_add_trPr().append(e)
    d.add_paragraph().paragraph_format.space_after = Pt(2)
    return t
def eyebrow(text):
    p = d.add_paragraph(); r = p.add_run(text); r.bold = True; r.font.size = Pt(9); r.font.color.rgb = RGBColor(0xA8, 0x3F, 0x15); p.paragraph_format.space_after = Pt(2); p.paragraph_format.keep_with_next = True
def brk(): d.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
def h1(e, t, new=True):
    if new: 
        eyebrow(e); d.paragraphs[-1].paragraph_format.page_break_before = True
    else: eyebrow(e)
    d.add_heading(t, 1)
def msg(m):
    t = d.add_table(rows=1, cols=1); grid(t, "F3C3AB"); c = t.cell(0, 0); shade(c, TINT); p = c.paragraphs[0]; r = p.add_run(f"{m['title']}  ·  {m['when']}"); r.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = RGBColor(0xA8, 0x3F, 0x15); p.paragraph_format.space_before = Pt(5)
    q = c.add_paragraph(); q.paragraph_format.space_after = Pt(7)
    for part in re.split(r"(\[[^\]]+\])", m["text"]):
        r = q.add_run(part)
        if part.startswith("["): r.bold = True; r.font.color.rgb = RGBColor(0xA8, 0x3F, 0x15)
    tr = t.rows[0]._tr.get_or_add_trPr(); e = OxmlElement("w:cantSplit"); tr.append(e)
    d.add_paragraph().paragraph_format.space_after = Pt(0)

h1("THE GET PAID PACK", "Your payment plan", False)
d.add_paragraph("[Your business name, address, phone and logo]")
tab([["Client", "", "Quote number", ""], ["Job address", "", "Date", ""]], [28, 62, 32, 48], height=9, labels=(0, 2))
ex = [("Deposit, to book the start date", "10%"), ("Foundations poured and inspected", "15%"), ("Walls up to roof height", "20%"), ("Roof on, windows and doors in", "25%"), ("First fix done and walls plastered", "15%"), ("Second fix finished", "10%"), ("Agreed snag list done", "5%")]
tab([["", "What will be finished", "Share", "Amount inc. VAT"]] + [[str(i + 1), a, b, "£"] for i, (a, b) in enumerate(ex)] + [["", "Total", "100%", "£"]], [10, 92, 24, 44], True, 9)
d.add_paragraph("This is an example for an extension. Change the stages to suit your job, and name things you can both see.").runs[0].italic = True
d.add_heading("What we've agreed", 2)
for t in ("We'll send a bill with photos when each stage is finished. Each bill is due within [7] days.", "If a bill is 7 days late, we may pause work after giving 7 days' written notice. The finish date moves by the length of the pause.", "Extras we've both agreed in writing go on the next bill.", "If an item supplied by others is delayed, the stage is due less the value of that item."):
    d.add_paragraph(t, style="List Bullet")
tab([["Client's signature", "", "Date", ""], ["Builder's signature", "", "Date", ""]], [38, 72, 18, 42], height=13, labels=(0, 2))
h1("THE GET PAID PACK", "Extra work form")
d.add_paragraph("[Your business name, address, phone and logo]")
tab([["Extra number", "", "Date", ""], ["Client", "", "Quote number", ""], ["Job address", "", "Asked for by", ""]], [30, 60, 32, 48], height=9, labels=(0, 2))
tab([["What we'll do", ""], ["What comes out of the original job", ""]], [42, 128], height=30, labels=(0,))
tab([["Price before VAT", "£", "Job total was", "£"], ["VAT", "£", "Job total is now", "£"], ["Total for this extra", "£", "Extra working days", ""], ["Added to", "The next stage bill", "New finish date", ""]], [38, 47, 40, 45], height=9, labels=(0, 2))
d.add_paragraph("I agree to this change, the price and the new finish date. Work on it starts once this is signed.")
tab([["Client's signature", "", "Date", ""], ["Builder's signature", "", "Date", ""]], [38, 72, 18, 42], height=13, labels=(0, 2))
h1("THE GET PAID PACK", "Messages to copy")
d.add_paragraph("Change the parts in brackets. Message 3 only works if your contract says you can pause for late payment, or your client is a business.")
for k in ("send", "nudge", "call", "notice", "pause", "extra"): msg(M[k])
p = d.add_paragraph(); r = p.add_run("General information, not legal advice. Have your standard terms checked by a solicitor. Free from Builder OS: www.builder-os.co.uk"); r.font.size = Pt(8.5); r.font.color.rgb = RGBColor(0x5C, 0x5B, 0x57)
d.core_properties.author = "Builder OS"; d.core_properties.title = "Get Paid forms and messages"; d.core_properties.comments = ""
d.save(os.path.join(OUT, "builder-os-get-paid-templates.docx"))
