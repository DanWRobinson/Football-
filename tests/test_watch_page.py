import json
import re
from pathlib import Path

import pytest

from footy.watch.page import build_page
from footy.watch.sanitise import is_clean

CAT = json.loads((Path(__file__).parent / "fixtures" / "watch" / "catalog.json").read_text())


@pytest.fixture
def page(tmp_path):
    return build_page(CAT, tmp_path)


def visible_text(html: str) -> str:
    text = re.sub(r"<(script|style)\b.*?</\1>", " ", html, flags=re.S)
    return re.sub(r"<[^>]+>", " ", text)


def test_writes_page_icon_and_manifest(page, tmp_path):
    assert page == tmp_path / "watch" / "index.html"
    man = json.loads((tmp_path / "watch" / "manifest.webmanifest").read_text())
    assert man["name"] == "Watch"


def test_page_has_no_scores(page):
    assert is_clean(visible_text(page.read_text()))


def test_catalogue_inlined_safely(page):
    html = page.read_text()
    assert "const W=" in html and "sky00000001" in html
    assert "</script" not in html.split("const W=")[1].split("</script>")[0]


def test_no_link_to_betwise(page):
    html = page.read_text()
    assert 'href="../' not in html and 'href="/index.html' not in html and 'href="index.html' not in html


def test_uses_nocookie_player_and_sky_copy(page):
    html = page.read_text()
    assert "youtube-nocookie.com" in html and "Couldn't load the player" in html
    assert "Sky Go" not in html and "provider" not in html and 'class="b ghost rp"' not in html
