"""Create one Odyssey cover per existing document, plus a mobile variant."""
from __future__ import annotations

import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from generate_academy_pdfs import ROOT, load_data

OUT = Path(os.environ.get("GRIEGOS_COVER_OUT", ROOT / "assets/academy/covers"))
FONT_PATH = "C:/Windows/Fonts/arialbd.ttf"
REGULAR_PATH = "C:/Windows/Fonts/arial.ttf"


def font(size, bold=False):
    return ImageFont.truetype(FONT_PATH if bold else REGULAR_PATH, size)


def lines(draw, title, max_width, title_font):
    words = title.upper().split()
    result, line = [], ""
    for word in words:
        trial = f"{line} {word}".strip()
        if line and draw.textbbox((0, 0), trial, font=title_font)[2] > max_width:
            result.append(line)
            line = word
        else:
            line = trial
    if line:
        result.append(line)
    return result


def cover(item, area, number, width, height):
    gold = "#C8A56C"
    blue = "#9AC0FF"
    accent = blue if area == "PROGRAMAS" else gold
    image = Image.new("RGB", (width, height), "#111823")
    draw = ImageDraw.Draw(image)
    scale = width / 1200
    def s(value):
        return round(value * scale)

    # Angular bands connect the cover family without imitating a product photo.
    draw.polygon([(s(540), 0), (width, 0), (width, height), (s(895), height)], fill="#182638")
    draw.polygon([(s(860), 0), (width, 0), (width, s(510))], fill="#243143")
    draw.polygon([(s(0), height), (s(500), height), (0, s(420))], fill="#1A2532")
    for offset in range(4):
        x = s(730 + offset * 45)
        draw.line([(x, s(80)), (x - s(390), height)], fill="#394653", width=max(1, s(2)))
    draw.rectangle((s(70), s(72), s(102), s(80)), fill=accent)
    draw.text((s(116), s(61)), "GRIEGOS  /  ODYSSEY", font=font(s(23), True), fill="#F3F0E8")
    draw.text((s(70), s(151)), f"{area}  /  {number:02d}", font=font(s(20), True), fill=accent)
    title = item.get("name") or item["title"]
    title_font = font(s(59), True)
    wrapped = lines(draw, title, s(850), title_font)
    while len(wrapped) > 4:
        title_font = font(round(title_font.size * .9), True)
        wrapped = lines(draw, title, s(850), title_font)
    y = s(252)
    for line in wrapped:
        draw.text((s(70), y), line, font=title_font, fill="#FFFFFF")
        y += round(title_font.size * 1.25)
    draw.line((s(70), height - s(115), width - s(70), height - s(115)), fill=accent, width=max(2, s(3)))
    draw.text((s(70), height - s(89)), "FUERZA  ·  CULTURA  ·  LEGADO", font=font(s(19), True), fill="#D9E0E8")
    return image


def main():
    data = load_data()
    groups = [
        ("PROGRAMAS", data["programs"]),
        ("ACADEMY", data["resources"]),
        ("NUTRICIÓN", data["nutrition"]),
    ]
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for area, items in groups:
        for number, item in enumerate(items, 1):
            identifier = item["id"]
            for suffix, size in [("", (1200, 900)), ("-mobile", (600, 450))]:
                cover(item, area, number, *size).save(OUT / f"{identifier}{suffix}.jpg", quality=84, optimize=True)
            total += 1
    print(f"{total} portadas Odyssey y {total} variantes móviles creadas en {OUT}")


if __name__ == "__main__":
    main()
