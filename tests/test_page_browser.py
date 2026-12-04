"""Open the built phone page in a real browser: every screen renders without script errors
or sideways scrolling. Skipped when Node + Playwright aren't installed."""
import datetime as dt
import json
import os
from pathlib import Path
import shutil
import subprocess

import pytest

SCRIPT = r"""
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:375,height:812}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+process.argv[2]);
const ids=await p.evaluate(()=>[...document.querySelectorAll('section')].map(s=>s.id));const wide=[];
for(const id of ids){await p.evaluate(i=>show(i,false),id);if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))wide.push(id)}
const logic=await p.evaluate(()=>({past:started({kt:'2000-01-01T12:00:00Z'}),future:started({kt:'2999-01-01T12:00:00Z'}),
 none:started({}),badkt:D.fixtures.filter(f=>f.kt&&isNaN(new Date(f.kt))).length,nokt:D.fixtures.filter(f=>!f.kt).length,n:D.fixtures.length,wkd:[...WKD],days:[...new Set(D.fixtures.map(f=>f.day))]}));
for(const t of ['light','dark']){await p.evaluate(t=>{document.documentElement.dataset.theme=t},t)}
console.log(JSON.stringify({errs,wide,ids,logic}));await b.close()})();
"""


def _has_playwright() -> bool:
    if not shutil.which("node"):
        return False
    return subprocess.run(["node", "-e", "require('playwright')"], capture_output=True).returncode == 0


@pytest.mark.skipif(not _has_playwright() and not os.environ.get("CI"), reason="needs node + playwright")
def test_every_screen_renders_in_a_browser(tmp_path, monkeypatch):
    if os.environ.get("FOOTY_PAGE"):            # CI: check the real page that's about to be published
        page = Path(os.environ["FOOTY_PAGE"]).resolve()
    else:
        from footy import config, report
        from footy.demo import build
        path = tmp_path / "demo.db"
        build(str(path), today=dt.date.today())
        monkeypatch.setattr(config, "DB_PATH", path)
        page = report.build(tmp_path / "site" / "index.html")
    js = tmp_path / "check.js"
    js.write_text(SCRIPT)
    out = subprocess.run(["node", str(js), str(page)], capture_output=True, text=True, timeout=180)
    assert out.returncode == 0, out.stderr
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["errs"] == []
    assert r["wide"] == []
    assert {"today", "matches", "rankings", "value", "accas", "builder", "mybets", "fpl"} <= set(r["ids"])
    assert r["logic"]["past"] is True and r["logic"]["future"] is False and r["logic"]["none"] is False
    assert r["logic"]["badkt"] == 0 and r["logic"]["nokt"] < r["logic"]["n"]
    # "This weekend" is one consecutive Fri-Mon run, never two weekends
    days, wkd = r["logic"]["days"], r["logic"]["wkd"]
    if wkd:
        idx = [days.index(d) for d in wkd]
        assert idx == list(range(idx[0], idx[0] + len(idx))) and len(wkd) <= 4
