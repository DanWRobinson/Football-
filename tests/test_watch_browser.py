"""Open the Watch page in a real browser with YouTube and FotMob blocked: every tab renders with
no script errors, no sideways scroll, no score on screen; the player fails gracefully; the replay
link asks first; a finished video is torn down before YouTube's end screen."""
import json
import os
import shutil
import subprocess
from pathlib import Path

import pytest

SCRIPT = r"""
const {chromium}=require('playwright');
const SCORE=/\b\d{1,2}\s*[-–:]\s*\d{1,2}\b/;
async function open(b,url,init){const p=await b.newPage({viewport:{width:375,height:812}});const errs=[];
 p.on('pageerror',e=>errs.push(e.message));await p.route(/youtube|fotmob|ytimg/,r=>r.abort());
 if(init)await p.addInitScript(init);await p.goto(url);return {p,errs}}
(async()=>{const b=await chromium.launch();const url='file://'+process.argv[2];const out={};
 let {p,errs}=await open(b,url,'window.W_YT_TIMEOUT=300');
 const tabs=await p.$$eval('.tabbar button',bs=>bs.map(x=>x.dataset.t));out.tabs=tabs;out.wide=[];out.dirty=[];
 for(const t of tabs){await p.click(`.tabbar button[data-t="${t}"]`);
  if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))out.wide.push(t);
  const txt=await p.evaluate(()=>document.body.innerText);if(SCORE.test(txt))out.dirty.push(t)}
 await p.click('.tabbar button[data-t="hl"]');
 out.rows=await p.$$eval('#hl .fx',r=>r.length);out.notUp=await p.evaluate(()=>document.body.innerText.includes('Not up yet'));
 await p.click('#hl .fx[data-has="1"]');await p.waitForTimeout(900);
 out.ytFail=await p.evaluate(()=>document.querySelector('#msg').innerText);out.href1=await p.evaluate(()=>location.href);
 out.cover=await p.evaluate(()=>{const c=document.querySelector('#pl .cover');return c&&getComputedStyle(c).height});
 await p.click('#pl .close');
 await p.click('.tabbar button[data-t="lfc"]');let dlg=null;p.once('dialog',d=>{dlg=d.message();d.dismiss()});
 await p.click('#lfc .rp');await p.waitForTimeout(200);out.dialog=dlg;out.href2=await p.evaluate(()=>location.href);out.url=url;
 out.errs=errs;await p.close();
 const stub=`window.YT={PlayerState:{ENDED:0},Player:class{constructor(el,o){window.__made=(window.__made||0)+1;setTimeout(()=>o.events.onStateChange({data:0}),50)}destroy(){window.__destroyed=1}}};`;
 ({p,errs}=await open(b,url,stub));await p.click('#hl .fx[data-has="1"]');await p.waitForTimeout(400);
 out.ended=await p.evaluate(()=>({made:window.__made,destroyed:window.__destroyed,iframes:document.querySelectorAll('#pl iframe').length,
   text:document.querySelector('#pl').innerText,saved:localStorage.getItem('bwwatch:watched')}));
 await p.click('#pl .close');out.tick=await p.evaluate(()=>document.querySelector('#hl .fx[data-has="1"]').innerText.includes('✓'));
 out.errs2=errs;console.log(JSON.stringify(out));await b.close()})();
"""


def _has_playwright() -> bool:
    if not shutil.which("node"):
        return False
    return subprocess.run(["node", "-e", "require('playwright')"], capture_output=True).returncode == 0


@pytest.mark.skipif(not _has_playwright() and not os.environ.get("CI"), reason="needs node + playwright")
def test_watch_page_in_a_browser(tmp_path):
    if os.environ.get("FOOTY_WATCH_PAGE"):
        page = Path(os.environ["FOOTY_WATCH_PAGE"]).resolve()
        sample = False
    else:
        from footy.watch.page import build_page
        cat = json.loads((Path(__file__).parent / "fixtures" / "watch" / "catalog.json").read_text())
        page = build_page(cat, tmp_path / "site")
        sample = True
    js = tmp_path / "check.js"
    js.write_text(SCRIPT)
    out = subprocess.run(["node", str(js), str(page)], capture_output=True, text=True, timeout=180)
    assert out.returncode == 0, out.stderr
    r = json.loads(out.stdout.strip().splitlines()[-1])
    assert r["errs"] == [] and r["errs2"] == []
    assert r["tabs"] == ["hl", "lfc", "cl"]
    assert r["wide"] == [] and r["dirty"] == []
    assert r["ytFail"].startswith("Couldn't load the player")
    assert r["href1"] == r["url"] and r["href2"] == r["url"]
    assert r["dialog"] == "This opens Sky Go, which may show the score."
    assert r["cover"] == "56px"
    assert r["ended"]["made"] == 1 and r["ended"]["destroyed"] == 1 and "Watched" in r["ended"]["text"]
    assert r["tick"] is True
    if sample:
        assert r["rows"] == 3 and r["notUp"] is True
