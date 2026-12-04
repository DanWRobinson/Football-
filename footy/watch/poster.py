"""Plain posters for the three Stremio series: dark background, catalogue name, no video art."""

from __future__ import annotations

from pathlib import Path

POSTERS = {"pl.png": "PL highlights", "team.png": "Liverpool", "classics.png": "Liverpool classics"}


def write_posters(out_dir: Path) -> bool:
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        return False
    d = Path(out_dir) / "stremio" / "posters"
    d.mkdir(parents=True, exist_ok=True)
    try:
        font = ImageFont.load_default(size=64)
    except TypeError:  # Pillow < 10.1
        font = ImageFont.load_default()
    for name, text in POSTERS.items():
        im = Image.new("RGB", (600, 900), (11, 13, 16))
        dr = ImageDraw.Draw(im)
        dr.rectangle([0, 860, 600, 900], fill=(47, 209, 130))
        y = 380
        for line in text.split(" "):
            w = dr.textlength(line, font=font)
            dr.text(((600 - w) / 2, y), line, fill=(233, 235, 238), font=font)
            y += 80
        im.save(d / name)
    return True
