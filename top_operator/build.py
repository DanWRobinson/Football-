"""Bundle the game into one HTML file, plus the icons and offline helper that make it installable."""

from __future__ import annotations

import base64
import json
import re
from pathlib import Path

from . import APP_NAME, HERE, WORLD

WEB = HERE / "web"
LATIN = ("U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,"
         "U+2212,U+2215,U+FEFF,U+FFFD")
EXT = "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB,U+2C60-2C7F,U+A720-A7FF"
FONTS = (("Top Operator Head", "800", "head.woff2", LATIN), ("Top Operator Head", "800", "head-ext.woff2", EXT),
         ("Top Operator Body", "1 1000", "body.woff2", LATIN), ("Top Operator Body", "1 1000", "body-ext.woff2", EXT))

_IMPORT = re.compile(r"^import (?:\* as (?P<all>\w+)|\{(?P<some>[^}]*)\}) from '\./(?P<mod>\w+)\.js';[^\n]*$", re.M)
_DECL = re.compile(r"^export (?=(?:const|let|function|class) (\w+))", re.M)
_LIST = re.compile(r"^export \{([^}]*)\};[^\n]*$", re.M)


def _names(text: str) -> list[tuple[str, str]]:
    """'a, b as c' -> [(a, a), (b, c)]"""
    out = []
    for part in filter(None, (x.strip() for x in text.split(","))):
        bits = part.split(" as ")
        out.append((bits[0].strip(), bits[-1].strip()))
    return out


def bundle(entry: str = "ui", root: Path = WEB / "js") -> str:
    """Join the ES modules into one script. Each keeps its own scope, so names never clash."""
    done: list[str] = []
    gives: dict[str, set[str]] = {}
    parts: list[str] = []

    def add(name: str, trail: tuple[str, ...]) -> None:
        if name in trail:
            raise ValueError(f"circular import: {' > '.join((*trail, name))}")
        if name in done:
            return
        src = (root / f"{name}.js").read_text(encoding="utf-8")
        for m in _IMPORT.finditer(src):
            add(m["mod"], (*trail, name))

        def swap(m: re.Match) -> str:
            al, some = m["all"], [a for a, _ in _names(m["some"] or "")]
            if al:                                 # K.fx, and const { fx, club } = K;
                some = re.findall(rf"\b{al}\.(\w+)", src) + [
                    a.split(":")[0] for x in re.findall(rf"\{{([^}}]*)\}} = {al};", src) for a, _ in _names(x)]
            if lost := sorted({a for a in some if a not in gives[m["mod"]]}):
                raise ValueError(f"{name}.js: {m['mod']}.js doesn't export {', '.join(lost)}")
            if al:
                return f"const {al} = $m.{m['mod']};"
            pairs = ", ".join(a if a == b else f"{a}: {b}" for a, b in _names(m["some"]))
            return f"const {{ {pairs} }} = $m.{m['mod']};"
        out = [(n, n) for n in _DECL.findall(src)] + [p for x in _LIST.findall(src) for p in _names(x)]
        body = _LIST.sub("", _DECL.sub("", _IMPORT.sub(swap, src)))
        if left := re.search(r"^(?:import|export)\b.*$", body, re.M):
            raise ValueError(f"{name}.js: can't bundle {left[0]!r}")
        gives[name] = {b for _, b in out}
        ret = ", ".join(a if a == b else f"{b}: {a}" for a, b in out)
        parts.append(f"$m.{name} = (() => {{\n{body.strip()}\nreturn {{ {ret} }};\n}})();")
        done.append(name)

    add(entry, ())
    return "(() => {\n'use strict';\nconst $m = {};\n" + "\n".join(parts) + "\n})();"


def _css() -> str:
    face = ("@font-face{{font-family:'{}';font-weight:{};font-display:swap;src:url(data:font/woff2;base64,{}) "
            "format('woff2');unicode-range:{}}}")
    fonts = "\n".join(face.format(n, w, base64.b64encode((WEB / "fonts" / f).read_bytes()).decode(), r)
                      for n, w, f, r in FONTS)
    return fonts + "\n" + (WEB / "style.css").read_text(encoding="utf-8")


def page(installable: bool = True, world: str | None = None) -> str:
    """The whole game as one HTML document. installable=False leaves out links to neighbouring files."""
    world = json.dumps(json.loads(world or WORLD.read_text(encoding="utf-8")), ensure_ascii=False, separators=(",", ":"))
    js = bundle()
    head = ""
    if installable:
        head = ('<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png">'
                '<link rel="apple-touch-icon" href="icon-180.png"><meta name="apple-mobile-web-app-title" content="Top Operator">')
        js += ("\nif ('serviceWorker' in navigator && location.protocol === 'https:') "
               "navigator.serviceWorker.register('sw.js').catch(() => {});")
    html = (WEB / "index.html").read_text(encoding="utf-8")
    # "</" inside a script block would end it early
    for mark, text in (("<!--HEAD-->", head), ("/*CSS*/", _css()), ("/*WORLD*/", world.replace("</", "<\\/")),
                       ("/*JS*/", js.replace("</script", "<\\/script"))):
        if html.count(mark) != 1:
            raise ValueError(f"index.html should contain {mark} once")
        html = html.replace(mark, text)
    return html


def icon(size: int):
    """The view from the office window: floodlight, stand, crowd and pitch."""
    from PIL import Image, ImageDraw
    n = 1024
    im = Image.new("RGB", (n, n), "#16314f")
    d = ImageDraw.Draw(im)
    for y in range(560):                                    # dusk
        t = y / 560
        d.line([(0, y), (n, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip((38, 84, 138), (247, 178, 116))))
    d.rectangle([724, 170, 748, 470], fill="#26303a")
    d.rounded_rectangle([616, 110, 856, 236], 14, fill="#26303a")
    for i in range(4):
        for j in range(2):
            d.ellipse([636 + i * 54, 126 + j * 52, 674 + i * 54, 164 + j * 52], fill="#fff7d6")
    d.polygon([(90, 400), (934, 400), (980, 470), (44, 470)], fill="#e9edf0")
    d.rectangle([80, 470, 944, 640], fill="#17405f")
    seats = ("#ffffff", "#f2b84b", "#5aa9e6", "#ffffff", "#e8eef2")
    for r in range(3):
        for c in range(17):
            d.ellipse([92 + c * 50 + (r % 2) * 22, 488 + r * 50, 126 + c * 50 + (r % 2) * 22, 522 + r * 50],
                      fill=seats[(c * 3 + r * 2) % 5])
    d.rectangle([0, 640, n, n], fill="#3f9b4a")
    for i in range(0, 12, 2):
        d.polygon([(100 + i * 72, 640), (172 + i * 72, 640), (-180 + (i + 1) * 118, n), (-180 + i * 118, n)], fill="#358a41")
    d.line([(512, 640), (512, n)], fill="#f4fbf2", width=12)
    d.ellipse([312, 730, 712, 900], outline="#f4fbf2", width=12)
    d.rectangle([0, 640, n, 654], fill="#f4fbf2")
    return im.resize((size, size), Image.LANCZOS)


def build(site: Path) -> Path:
    """Write <site>/top-operator/. Returns the page's path."""
    out = Path(site) / "top-operator"
    out.mkdir(parents=True, exist_ok=True)
    (out / "index.html").write_text(page(), encoding="utf-8")
    (out / "sw.js").write_text((WEB / "sw.js").read_text(encoding="utf-8"), encoding="utf-8")
    for s in (180, 192, 512):
        icon(s).save(out / f"icon-{s}.png", optimize=True)
    (out / "manifest.webmanifest").write_text(json.dumps({
        "id": "./", "name": APP_NAME, "short_name": APP_NAME, "description": "Run a football club from the boardroom.",
        "start_url": "./", "scope": "./", "display": "standalone", "orientation": "portrait",
        "background_color": "#16314f", "theme_color": "#1f5f8b",
        "icons": [{"src": f"icon-{s}.png", "sizes": f"{s}x{s}", "type": "image/png", "purpose": p}
                  for s in (192, 512) for p in ("any", "maskable")]}, indent=1), encoding="utf-8")
    return out / "index.html"
