from __future__ import annotations

import json
import os
import subprocess
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate, Frame, KeepTogether, PageTemplate, Paragraph, Spacer,
    Table, TableStyle, PageBreak, Image
)

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.environ.get("GRIEGOS_PDF_OUT", ROOT / "assets" / "academy" / "pdfs"))
COVERS = Path(os.environ.get("GRIEGOS_COVER_OUT", ROOT / "assets" / "academy" / "covers"))
NAVY = colors.HexColor("#151515")
PANEL = colors.HexColor("#292929")
BLUE = colors.HexColor("#C8A56C")
GOLD = colors.HexColor("#C8A56C")
INK = colors.HexColor("#202020")
MUTED = colors.HexColor("#595959")
PALE = colors.HexColor("#F1F1F1")


def load_data():
    source = r"""
const vm=require('vm'),fs=require('fs');
const context={window:{}}; vm.createContext(context);
for(const file of ['data/odyssey/exercises.js','data/odyssey/programs.js','data/odyssey/resources.js','data/odyssey/nutrition.js']){
  vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
}
process.stdout.write(JSON.stringify({
  exercises:context.window.ODY_EXERCISES,
  programs:context.window.ODY_PROGRAMS,
  resources:context.window.ODY_RESOURCES,
  nutrition:context.window.ODY_NUTRITION
}));
"""
    result = subprocess.run(
        ["node", "-e", source], cwd=ROOT, check=True, capture_output=True, text=True,
        encoding="utf8"
    )
    return json.loads(result.stdout)


def register_fonts():
    regular = Path("C:/Windows/Fonts/arial.ttf")
    bold = Path("C:/Windows/Fonts/arialbd.ttf")
    if regular.exists() and bold.exists():
        pdfmetrics.registerFont(TTFont("GriegosSans", regular))
        pdfmetrics.registerFont(TTFont("GriegosSansBold", bold))
        return "GriegosSans", "GriegosSansBold"
    return "Helvetica", "Helvetica-Bold"


FONT, FONT_BOLD = register_fonts()
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(
    name="CoverKicker", fontName=FONT_BOLD, fontSize=9, leading=12,
    textColor=BLUE, alignment=TA_CENTER, spaceAfter=7, tracking=2
))
styles.add(ParagraphStyle(
    name="CoverTitle", fontName=FONT_BOLD, fontSize=25, leading=29,
    textColor=colors.white, alignment=TA_CENTER, spaceAfter=12
))
styles.add(ParagraphStyle(
    name="CoverSub", fontName=FONT, fontSize=11, leading=16,
    textColor=colors.HexColor("#E0E0E0"), alignment=TA_CENTER
))
styles.add(ParagraphStyle(
    name="H1x", fontName=FONT_BOLD, fontSize=20, leading=24,
    textColor=NAVY, spaceBefore=8, spaceAfter=10
))
styles.add(ParagraphStyle(
    name="H2x", fontName=FONT_BOLD, fontSize=13, leading=17,
    textColor=PANEL, spaceBefore=12, spaceAfter=6
))
styles.add(ParagraphStyle(
    name="Bodyx", fontName=FONT, fontSize=9.3, leading=14,
    textColor=INK, spaceAfter=7
))
styles.add(ParagraphStyle(
    name="Smallx", fontName=FONT, fontSize=7.5, leading=10,
    textColor=MUTED
))
styles.add(ParagraphStyle(
    name="Bulletx", fontName=FONT, fontSize=9.1, leading=13.5,
    textColor=INK, leftIndent=12, firstLineIndent=-7, bulletIndent=4, spaceAfter=5
))


def safe(text):
    return (str(text).replace("&", "&amp;").replace("<", "&lt;")
            .replace(">", "&gt;").replace("–", "-").replace("—", "-"))


def canvas_decor(canvas, doc):
    canvas.saveState()
    width, height = A4
    canvas.setFillColor(PALE)
    canvas.setFont(FONT_BOLD, 42)
    canvas.translate(width / 2, height / 2)
    canvas.rotate(35)
    canvas.drawCentredString(0, 0, "GRIEGOS ODYSSEY")
    canvas.rotate(-35)
    canvas.translate(-width / 2, -height / 2)
    canvas.setFillColor(NAVY)
    canvas.rect(0, height - 15 * mm, width, 15 * mm, fill=1, stroke=0)
    canvas.setFillColor(BLUE)
    canvas.setFont(FONT_BOLD, 8)
    canvas.drawString(18 * mm, height - 9.5 * mm, "GRIEGOS ODYSSEY")
    canvas.setFillColor(GOLD)
    canvas.drawRightString(width - 18 * mm, height - 9.5 * mm, "FUERZA · CULTURA · LEGADO")
    canvas.setFillColor(MUTED)
    canvas.setFont(FONT, 7.5)
    canvas.drawString(18 * mm, 10 * mm, "Material educativo · GRIEGOS ODYSSEY")
    canvas.drawRightString(width - 18 * mm, 10 * mm, f"{doc.page}")
    canvas.restoreState()


def cover(title, category, subtitle, identifier):
    box = Table([[
        Paragraph("GRIEGOS ODYSSEY", styles["CoverKicker"]),
        ], [
        Paragraph(safe(title), styles["CoverTitle"]),
        ], [
        Paragraph(safe(category.upper()), styles["CoverKicker"]),
        ], [
        Paragraph(safe(subtitle), styles["CoverSub"])
    ]], colWidths=[160 * mm], rowHeights=[14 * mm, 42 * mm, 12 * mm, 30 * mm])
    box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), NAVY),
        ("BOX", (0, 0), (-1, -1), 1.5, GOLD),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 16 * mm),
        ("RIGHTPADDING", (0, 0), (-1, -1), 16 * mm),
    ]))
    artwork = COVERS / f'{identifier}.jpg'
    image = [Image(str(artwork), width=160 * mm, height=120 * mm)] if artwork.exists() else []
    return image + [box, Spacer(1, 8 * mm),
            Paragraph("MATERIAL EDUCATIVO", styles["CoverKicker"]), PageBreak()]


def paragraph(text, style="Bodyx"):
    return Paragraph(safe(text), styles[style])


def bullets(items):
    return [Paragraph("• " + safe(item), styles["Bulletx"]) for item in items]


def build_pdf(path, title, category, subtitle, story):
    path.parent.mkdir(parents=True, exist_ok=True)
    doc = BaseDocTemplate(
        str(path), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm,
        topMargin=22 * mm, bottomMargin=17 * mm, title=title, author="GRIEGOS ODYSSEY"
    )
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="content")
    doc.addPageTemplates(PageTemplate(id="griegos", frames=[frame], onPage=canvas_decor))
    doc.build(cover(title, category, subtitle, path.stem) + story)


def program_story(program, exercises):
    story = [
        paragraph(program["name"], "H1x"),
        paragraph(program["summary"]),
        paragraph(
            f'{program["level"]} · {program["days"]} días/semana · '
            f'{program["duration"]} semanas · {program["place"]}', "Smallx"
        ),
        paragraph("Antes de empezar", "H2x"), paragraph(program["precautions"]),
        paragraph("Calentamiento", "H2x"), paragraph(program["warmup"])
    ]
    for workout in program["sessions"]:
        story.append(paragraph(workout["name"], "H2x"))
        data = [[Paragraph('<font color="white">'+label+'</font>', styles['Smallx']) for label in ['Ejercicio','Series','Repeticiones','Descanso']]]
        for item in workout["rows"]:
            exercise = exercises[item["exercise"]]
            data.append([
                paragraph(exercise["name"], "Smallx"), str(item["sets"]),
                paragraph(item["reps"], "Smallx"), paragraph(item["rest"], "Smallx")
            ])
        table = Table(data, colWidths=[82 * mm, 18 * mm, 36 * mm, 34 * mm], repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), PANEL),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, -1), FONT),
            ("FONTSIZE", (0, 0), (-1, -1), 7.6),
            ("GRID", (0, 0), (-1, -1), .4, colors.HexColor("#AEB9C8")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, PALE]),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 5),
            ("RIGHTPADDING", (0, 0), (-1, -1), 5),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(table)
    story.extend([paragraph("Progresión y recuperación", "H2x")])
    for phase in program["progression"]:
        story.append(KeepTogether([paragraph(phase["title"], "H2x"), paragraph(phase["text"])]))
    story.extend([paragraph(program["recovery"]), paragraph("Complementos opcionales", "H2x")])
    story.extend(bullets([f'{item["name"]}: {item["use"]}' for item in program["supplements"]]))
    story.extend([
        paragraph("Los suplementos son opcionales y no sustituyen alimentación, descanso o entrenamiento."),
        paragraph("Referencias y alcance", "H2x")
    ])
    story.extend(bullets([item["title"] + " · " + item["url"] for item in program["references"]]))
    return story


def resource_story(item):
    story = [paragraph(item["title"], "H1x"), paragraph(item["objective"]), paragraph(item["intro"])]
    for section in item["sections"]:
        story.append(paragraph(section["heading"], "H2x"))
        story.extend(paragraph(text) for text in section.get("paragraphs", []))
        story.extend(bullets(section.get("bullets", [])))
    story.extend([paragraph("Alcance y límites", "H2x"), paragraph(item["limitations"]),
                  paragraph("Fuentes", "H2x")])
    story.extend(bullets([ref["title"] + " · " + ref["url"] for ref in item["references"]]))
    return story


def main():
    data = load_data()
    for item in data["programs"]:
        build_pdf(OUT / "programas" / f'{item["id"]}.pdf', item["name"], item["goal"],
                  item["summary"], program_story(item, data["exercises"]))
    for item in data["resources"]:
        build_pdf(OUT / "entrenadores" / f'{item["id"]}.pdf', item["title"],
                  "Manual para entrenadores", item["objective"], resource_story(item))
    for item in data["nutrition"]:
        build_pdf(OUT / "alimentacion" / f'{item["id"]}.pdf', item["title"],
                  "Plan alimentario", item["objective"], resource_story(item))
    print(f"PDF creados: {len(data['programs']) + len(data['resources']) + len(data['nutrition'])}")


if __name__ == "__main__":
    main()
