from pathlib import Path
from copy import deepcopy
import subprocess, json, shutil
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT

root = Path(__file__).resolve().parents[1]
work = root / ".cache/lab-docs"
work.mkdir(parents=True, exist_ok=True)
dest = root / "apps/web/public/learning"
pandoc = shutil.which("pandoc")
if not pandoc:
    raise SystemExit("Install Pandoc and python-docx to build the Word documents.")


def font(style, size, east="宋体"):
    style.font.name = "Cambria"
    style.font.size = Pt(size)
    style.font.color.rgb = RGBColor(0, 0, 0)
    fonts = style.element.get_or_add_rPr().get_or_add_rFonts()
    fonts.set(qn("w:eastAsia"), east)


for name in ["lab-student-guide", "lab-scoring-standard"]:
    source = dest / f"{name}.md"
    ast = json.loads(subprocess.check_output([pandoc, str(source), "-f", "markdown+tex_math_dollars", "-t", "json"]))
    mathfile = work / f"{name}-math.docx"
    subprocess.run(
        [pandoc, str(source), "-f", "markdown+tex_math_dollars", "-t", "docx", "-o", str(mathfile)], check=True
    )
    mathdoc = Document(mathfile)
    mathnodes = iter(mathdoc.element.xpath("//m:oMath"))
    doc = Document()
    sec = doc.sections[0]
    sec.page_width = Inches(8.5)
    sec.page_height = Inches(11)
    sec.top_margin = sec.bottom_margin = Inches(0.7)
    sec.left_margin = sec.right_margin = Inches(0.75)
    for sty in ["Normal", "Body Text", "List Paragraph"]:
        s = doc.styles[sty]
        font(s, 11)
        s.paragraph_format.line_spacing = 1.25
        s.paragraph_format.space_after = Pt(6)
    for sty, size in [("Title", 24), ("Heading 1", 18), ("Heading 2", 14), ("Heading 3", 12)]:
        s = doc.styles[sty]
        font(s, size, "黑体")
        s.font.bold = sty != "Title"
        s.paragraph_format.space_before = Pt(14)
        s.paragraph_format.space_after = Pt(8)
        s.paragraph_format.keep_with_next = True
        for border in s.element.xpath(".//w:pBdr"):
            border.getparent().remove(border)

    def inline(p, items, bold=False):
        for item in items:
            t = item["t"]
            c = item.get("c")
            if t in ["Str", "Space", "SoftBreak", "LineBreak", "Code"]:
                r = p.add_run(c if t == "Str" else c[1] if t == "Code" else " ")
                r.bold = bold
            elif t in ["Strong", "Emph"]:
                inline(p, c, bold or t == "Strong")
            elif t == "Math":
                p._p.append(deepcopy(next(mathnodes)))
            elif t == "Link":
                inline(p, c[1], bold)

    def paragraph(items, prefix=None):
        p = doc.add_paragraph()
        if prefix:
            p.paragraph_format.left_indent = Inches(0.22)
            p.paragraph_format.first_line_indent = Inches(-0.22)
            p.add_run(prefix + " ")
        inline(p, items)
        p.paragraph_format.widow_control = True
        return p

    first = True
    for block in ast["blocks"]:
        t = block["t"]
        c = block.get("c")
        if t == "Header":
            level = c[0]
            p = doc.add_paragraph(style="Title" if level == 1 else f"Heading {level - 1}")
            inline(p, c[2])
            if level == 2:
                if not first:
                    p.paragraph_format.page_break_before = True
                first = False
            if level == 3 and name == "lab-scoring-standard":
                label = "".join(x.get("c", "") for x in c[2] if x["t"] == "Str")
                if label.startswith(("L1-2", "L1-3", "L1-4", "L2-2", "L2-3", "L2-4", "L3-2", "L3-3", "L3-4")):
                    p.paragraph_format.page_break_before = True
        elif t in ["Para", "Plain"]:
            paragraph(c)
        elif t in ["OrderedList", "BulletList"]:
            items = c[1] if t == "OrderedList" else c
            for index, blocks in enumerate(items, 1):
                for b in blocks:
                    paragraph(b["c"], str(index) + "." if t == "OrderedList" else "•")
        elif t == "Table":
            rows = c[3][1] + [r for body in c[4] for r in body[3]]
            n = len(c[2])
            table = doc.add_table(rows=len(rows), cols=n)
            table.autofit = False
            widths = (
                [2.1, 4.9]
                if n == 2
                else [2.25, 0.6, 4.15]
                if n == 3
                else [1.25, 0.65, 0.85, 4.25]
                if name == "lab-scoring-standard"
                else [1.05, 3.05, 1.65, 1.25]
            )
            for col, w in zip(table.columns, widths):
                col.width = Inches(w)
            borders = OxmlElement("w:tblBorders")
            for edge in ["top", "left", "bottom", "right", "insideH", "insideV"]:
                e = OxmlElement("w:" + edge)
                e.set(qn("w:val"), "single")
                e.set(qn("w:sz"), "4")
                e.set(qn("w:color"), "D9D9D9")
                borders.append(e)
            table._tbl.tblPr.append(borders)
            for i, row in enumerate(rows):
                trpr = table.rows[i]._tr.get_or_add_trPr()
                trpr.append(OxmlElement("w:cantSplit"))
                if i == 0:
                    trpr.append(OxmlElement("w:tblHeader"))
                for j, cell_data in enumerate(row[1]):
                    cell = table.cell(i, j)
                    cell.width = Inches(widths[j])
                    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
                    cp = cell._tc.get_or_add_tcPr()
                    margin = OxmlElement("w:tcMar")
                    for edge, value in [("top", 95), ("bottom", 95), ("left", 100), ("right", 100)]:
                        e = OxmlElement("w:" + edge)
                        e.set(qn("w:w"), str(value))
                        e.set(qn("w:type"), "dxa")
                        margin.append(e)
                    cp.append(margin)
                    shade = OxmlElement("w:shd")
                    shade.set(qn("w:fill"), "DCE6F1" if i == 0 else "FFFFFF")
                    cp.append(shade)
                    p = cell.paragraphs[0]
                    for b in cell_data[4]:
                        inline(p, b["c"], i == 0)
                    p.paragraph_format.space_after = Pt(0)
                    p.paragraph_format.line_spacing = 1.15
                    if n == 3 and j == 1 or n == 4 and j in [1, 2] and name == "lab-scoring-standard":
                        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                    for r in p.runs:
                        r.font.size = Pt(10.5)
            doc.add_paragraph().paragraph_format.space_after = Pt(0)
    footer = sec.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    if name == "lab-student-guide":
        final_section = False
        for paragraph in doc.paragraphs:
            if paragraph.text == "报告与提交检查":
                final_section = True
            if final_section:
                paragraph.paragraph_format.line_spacing = 1.0
                paragraph.paragraph_format.space_after = Pt(3)
                if paragraph.style.name.startswith("Heading"):
                    paragraph.paragraph_format.space_before = Pt(10)
    f = OxmlElement("w:fldSimple")
    f.set(qn("w:instr"), "PAGE")
    footer._p.append(f)
    doc.core_properties.title = "信号与系统学生实验指导书" if "student" in name else "信号与系统实验评分标准"
    doc.core_properties.author = "CourseMate"
    doc.save(dest / f"{name}.docx")
    print(name)
