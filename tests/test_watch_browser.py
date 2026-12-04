"""Open the Watch page in a real browser with YouTube and FotMob blocked: every tab renders with
no script errors, no sideways scroll, no score on screen; the player fails gracefully; a finished video is torn down before YouTube's end screen."""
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
  const txt=await p.evaluate(()=>document.body.innerText);if(t!=='cl'&&SCORE.test(txt))out.dirty.push(t)}
 await p.click('.tabbar button[data-t="cl"]');
 out.cl=await p.evaluate(()=>({heads:[...document.querySelectorAll('#cl .dayh')].map(x=>x.innerText),
   note:document.querySelector('#cl .note')&&document.querySelector('#cl .note').innerText,rows:document.querySelectorAll('#cl .fx').length}));
 await p.click('.tabbar button[data-t="hl"]');
 out.rows=await p.$$eval('#hl .fx',r=>r.length);out.notUp=await p.evaluate(()=>document.body.innerText.includes('Not up yet'));
 await p.click('#hl .fx[data-has="1"]');await p.waitForTimeout(900);
 out.ytFail=await p.evaluate(()=>document.querySelector('#msg').innerText);out.href1=await p.evaluate(()=>location.href);
 out.cover=await p.evaluate(()=>{const c=document.querySelector('#pl .cover');return c&&getComputedStyle(c).height});
 await p.click('#pl .close');
 out.url=url;
 out.errs=errs;await p.close();
 const stub=`window.YT={PlayerState:{ENDED:0},Player:class{constructor(el,o){window.__made=(window.__made||0)+1;setTimeout(()=>o.events.onStateChange({data:0}),50)}destroy(){window.__destroyed=1}}};`;
 ({p,errs}=await open(b,url,stub));await p.click('#hl .fx[data-has="1"]');await p.waitForTimeout(400);
 out.ended=await p.evaluate(()=>({made:window.__made,destroyed:window.__destroyed,iframes:document.querySelectorAll('#pl iframe').length,
   text:document.querySelector('#pl').innerText,saved:localStorage.getItem('bwwatch:watched')}));
 await p.click('#pl .close');out.tick=await p.evaluate(()=>document.querySelector('#hl .fx[data-has="1"]').innerText.includes('✓'));
 out.errs2=errs;await p.close();
 const stub2=`window.YT={PlayerState:{ENDED:0,PLAYING:1,PAUSED:2},Player:class{constructor(el,o){this.o=o;window.__p=this;window.__made=(window.__made||0)+1}
  destroy(){window.__destroyed=(window.__destroyed||0)+1}playVideo(){window.__played=(window.__played||0)+1}mute(){window.__muted=1}unMute(){window.__muted=0}stopVideo(){}getDuration(){return window.__dur||0}getCurrentTime(){return window.__t||0}}};`;
 ({p,errs}=await open(b,url,stub2));const P=out.player={};
 P.multi=await p.evaluate(()=>{const rows=[...document.querySelectorAll('#hl .fx[data-has="1"],#lfc .fx[data-has="1"]')];
  const r=rows.find(x=>ALL[x.dataset.id].sources.length>1)||rows[0];r.dataset.pick='1';return ALL[r.dataset.id].sources.length>1});
 await p.click('.fx[data-pick="1"]');await p.waitForTimeout(100);
 const shield=()=>p.evaluate(()=>getComputedStyle(document.querySelector('#pl .shield')).display!=='none');
 P.fs=await p.evaluate(()=>window.__p.o.playerVars.fs);P.shieldStart=await shield();
 await p.evaluate(()=>__p.o.events.onStateChange({data:1}));P.shieldPlaying=await shield();
 await p.evaluate(()=>__p.o.events.onStateChange({data:2}));P.shieldPaused=await shield();
 await p.click('#pl .shield button');P.played=await p.evaluate(()=>window.__played);
 await p.waitForTimeout(1800);P.mutedRetry=await p.evaluate(()=>[window.__muted,window.__played,getComputedStyle(document.querySelector('#pl .snd')).display!=='none']);
 await p.evaluate(()=>__p.o.events.onStateChange({data:1}));await p.click('#pl .snd');P.unmuted=await p.evaluate(()=>window.__muted);
 await p.evaluate(()=>__p.o.events.onStateChange({data:2}));
 await p.click('#pl .fsb');await p.waitForTimeout(150);P.full=await p.evaluate(()=>{const bx=document.querySelector('#pl .box');return (document.fullscreenElement===bx||bx.classList.contains('max'))&&bx.contains(document.querySelector('#pl .cover'))});
 await p.click('#pl .exitfs');await p.waitForTimeout(150);P.exited=await p.evaluate(()=>!document.fullscreenElement&&!document.querySelector('#pl .box').classList.contains('max'));
 if(P.multi){await p.evaluate(()=>{__p.o.events.onError({data:150})});await p.waitForTimeout(50);
 P.made=await p.evaluate(()=>window.__made);P.src2=await p.evaluate(()=>!document.querySelectorAll('#pl .srcs button')[1].classList.contains('ghost'))}
 P.nsrc=await p.evaluate(()=>cur.sources.length);
 for(let k=P.multi?1:0;k<P.nsrc;k++){await p.evaluate(()=>{__p.o.events.onError({data:150})});await p.waitForTimeout(50)}
 P.errMsg=await p.evaluate(()=>document.querySelector('#msg').innerText);
 await p.evaluate(()=>play(0));await p.waitForTimeout(50);
 await p.evaluate(()=>{__p.o.events.onStateChange({data:1});window.__dur=100;window.__t=85});await p.waitForTimeout(1500);
 P.cutEarly=await p.evaluate(()=>document.querySelector('#pl').innerText.includes('Watched'));
 P.errs=errs;await p.close();
 const wide=await b.newPage({viewport:{width:1024,height:768}});await wide.route(/youtube|fotmob|ytimg/,r=>r.abort());
 await wide.goto(url);await wide.click('#hl .fx[data-has="1"]');
 P.coverWide=await wide.evaluate(()=>parseFloat(getComputedStyle(document.querySelector('#pl .cover')).height));
 console.log(JSON.stringify(out));await b.close()})();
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
    assert r["href1"] == r["url"]
    assert r["cover"] == "56px"
    assert r["ended"]["made"] == 1 and r["ended"]["destroyed"] == 1 and "Watched" in r["ended"]["text"]
    assert r["tick"] is True
    P = r["player"]
    assert P["errs"] == []
    assert P["fs"] == 0                              # YouTube's own fullscreen would drop our cover
    assert P["shieldStart"] and not P["shieldPlaying"] and P["shieldPaused"]   # thumbnail / pause screen hidden
    assert P["played"] == 1                          # our Play button starts it when autoplay is blocked
    assert P["mutedRetry"] == [1, 2, True]           # iOS refused: retry muted, offer "Sound on"
    assert P["unmuted"] == 0
    assert (P["full"], P["exited"]) == (True, True)  # our fullscreen keeps the cover
    if P["multi"] or sample:
        assert P["made"] == 2 and P["src2"] is True  # error -> next source
    assert P["errMsg"].startswith("This video won't play here")
    assert P["cutEarly"] is True                     # stops before the end screen
    assert P["coverWide"] >= 80
    assert r["cl"]["rows"] == 0 or "score" in (r["cl"]["note"] or "")   # warn before old scores
    if sample:
        assert r["rows"] == 3 and r["notUp"] is True
        assert [h.lower() for h in r["cl"]["heads"]] == ["1970s", "2000s"] and r["cl"]["rows"] == 2
