"""The Watch phone page: three tabs, our own labels and crests, a YouTube player with its title
strip covered and its end screen never shown. No link to the BetWise report (results!)."""

from __future__ import annotations

import html
import json
from pathlib import Path

from .. import ui
from ..mobile import write_icon

CSS = ui.CSS + """
.fx{display:flex;align-items:center;gap:10px}.fx .crests{display:flex;gap:4px;flex:none}
.fx .txt{flex:1;min-width:0}.fx .txt b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fx .st{font-size:12px;color:var(--muted);flex:none}.fx .st.ok{color:var(--accent);font-weight:700}
.fx.none{cursor:default;opacity:.75}
.rp{margin-top:6px;font-size:13px;padding:6px 10px;min-height:34px}
.lrow{background:var(--card);border:1px solid var(--line);border-radius:10px;margin:8px 0;padding:0 0 8px;box-shadow:var(--shadow)}
.lrow .fx{border:0;margin:0;box-shadow:none;background:none}.lrow .rp{margin:0 12px}
#pl{position:fixed;inset:0;z-index:50;background:var(--bg);display:none;flex-direction:column;padding:calc(env(safe-area-inset-top) + 8px) 12px 12px}
#pl.on{display:flex}#pl .hd{display:flex;align-items:center;gap:8px;margin-bottom:10px}
#pl .hd b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#pl .close{border:1px solid var(--line);background:var(--raise);color:var(--ink);border-radius:10px;min-height:40px;padding:0 14px;font:inherit;font-weight:700;cursor:pointer}
#pl .box{position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:10px;overflow:hidden}
#pl .box>div:first-child,#pl .box iframe{position:absolute;inset:0;width:100%;height:100%}
#pl .cover{position:absolute;left:0;right:0;top:0;height:clamp(56px,8vw,88px);background:var(--bg);pointer-events:auto;z-index:2}
#pl .shield{position:absolute;inset:0;z-index:3;background:var(--bg);display:flex;align-items:center;justify-content:center}
#pl .shield.off{display:none}#pl .snd{display:none;margin:10px 0 0}#pl .snd.on{display:inline-block}#pl .shield button{font-size:17px;padding:12px 26px}
#pl .box.max{position:fixed;inset:0;z-index:60;aspect-ratio:auto;border-radius:0;width:100%;height:100%}
#pl .fsb{border:1px solid var(--line);background:var(--raise);color:var(--ink);border-radius:10px;min-height:40px;padding:0 12px;font:inherit;font-weight:600;cursor:pointer}
#pl .box.max .exitfs,#pl .box:fullscreen .exitfs{display:block}.exitfs{display:none;position:absolute;right:10px;bottom:10px;z-index:4}
#pl .srcs{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 4px}
#msg{margin-top:10px}#msg .card{text-align:center}
.tv summary{font-size:13px;color:var(--muted)}.tv code{font-size:12px;overflow-wrap:anywhere}
"""

JS = r"""
const $=(s,r=document)=>r.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='bwwatch:watched';let watched=new Set();try{watched=new Set(JSON.parse(localStorage.getItem(KEY)||'[]'))}catch(e){}
const saveW=()=>{try{localStorage.setItem(KEY,JSON.stringify([...watched]))}catch(e){}};
const ALL={};W.highlights.forEach(g=>g.matches.forEach(m=>ALL[m.id]=m));W.team.matches.forEach(m=>ALL[m.id]=m);
W.classics.forEach(c=>ALL[c.id]={id:c.id,label:c.label,sub:'Full match',sources:[{yt:c.yt,name:c.name}],crest:[]});
const PAL=['#0b7a55','#3563c9','#c2341f','#7b3fc2','#c27b1f','#1f8fa8','#a8326e','#4a5a1f'];
function badge(name,id){const ini=name.split(/\s+/).filter(w=>w.length>2).map(w=>w[0]).join('').slice(0,3).toUpperCase()||name.slice(0,2).toUpperCase();
 let h=0;for(const c of name)h=(h*31+c.charCodeAt(0))>>>0;
 return`<span class="badge" style="background:${PAL[h%PAL.length]}">${esc(ini)}${id?`<img loading="lazy" alt="" src="https://images.fotmob.com/image_resources/logo/teamlogo/${esc(id)}_small.png" onload="this.parentNode.classList.add('ok')" onerror="this.remove()">`:''}</span>`}
function row(m){const has=m.sources.length>0,teams=m.label.split(' v ');
 const st=watched.has(m.id)?'<span class="st ok">✓</span>':has?'':'<span class="st">Not up yet</span>';
 const cr=(m.crest||[]).length?`<span class="crests">${badge(teams[0]||'',m.crest[0])}${badge(teams[1]||'',m.crest[1])}</span>`:'';
 return`<div class="fx${has?'':' none'}" data-id="${esc(m.id)}" data-has="${has?1:0}">${cr}<span class="txt"><b>${esc(m.label)}</b><span class="sub">${esc(m.sub)}</span></span>${st}</div>`}
function render(){
 $('#hl').innerHTML=W.highlights.length?W.highlights.map(g=>`<div class="dayh">${esc(g.label)}</div>`+g.matches.map(row).join('')).join(''):'<p class="note">Nothing yet this season.</p>';
 $('#lfc').innerHTML=W.team.matches.map(m=>`<div class="lrow">${row(m)}${m.replay?`<button class="b ghost rp" data-id="${esc(m.id)}">${esc(REPLAY)}</button>`:''}</div>`).join('')||'<p class="note">No matches yet.</p>';
 $('#cl').innerHTML=W.classics.map(c=>row(ALL[c.id])).join('')||'<p class="note">No classics found yet.</p>'}
function show(t){document.querySelectorAll('section').forEach(s=>s.classList.toggle('on',s.id===t));
 document.querySelectorAll('.tabbar button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));scrollTo(0,0)}
let player=null,cur=null,pending=null,timer=null,poll=null,apiAsked=false,srcIdx=0,playing=false,retry=null;
// iOS may refuse to start with sound from our button: retry muted (always allowed) and offer "Sound on"
function tapPlay(){if(!player||!player.playVideo)return;player.playVideo();clearTimeout(retry);
 retry=setTimeout(()=>{if(!playing&&player){try{player.mute();player.playVideo();$('#pl .snd').classList.add('on')}catch(e){}}},1500)}
const END_EARLY=20;   // seconds: stop before YouTube's end-screen cards (other games' titles) appear
function shield(on){$('#pl .shield').classList.toggle('off',!on)}
function stop(){clearTimeout(timer);clearTimeout(retry);clearInterval(poll);pending=null;playing=false;$('#pl .snd').classList.remove('on');if(player){try{player.destroy()}catch(e){}player=null}
 $('#ytbox').innerHTML='<div id="yt"></div>';shield(true)}
function msg(h){$('#msg').innerHTML=h}
function make(){const s=pending;pending=null;clearTimeout(timer);if(!s)return;
 player=new YT.Player('yt',{host:'https://www.youtube-nocookie.com',videoId:s.yt,
  playerVars:{autoplay:1,rel:0,modestbranding:1,playsinline:1,iv_load_policy:3,fs:0,disablekb:1},
  events:{onStateChange:e=>{const S=YT.PlayerState;
    if(e.data===S.ENDED)return ended();
    playing=e.data===S.PLAYING;
    if(e.data===S.PLAYING){shield(false);clearInterval(poll);poll=setInterval(()=>{try{const d=player.getDuration(),t=player.getCurrentTime();
      if(d>30&&t>=d-END_EARLY)ended()}catch(err){}},1000)}
    else if(e.data!==3)shield(true)},   // paused/cued/unstarted: YouTube shows thumbnails and suggestions
   onError:()=>{if(srcIdx+1<cur.sources.length)return play(srcIdx+1);exitFull();stop();
    msg("<div class='card'>This video won't play here. It may be blocked in your country or not allowed outside YouTube.</div>")}}})}
window.onYouTubeIframeAPIReady=()=>{if(pending)make()};
function play(i){stop();msg('');srcIdx=i;const s=cur.sources[i];
 document.querySelectorAll('#pl .srcs button').forEach((b,j)=>b.classList.toggle('ghost',j!==i));
 $('#pl .nt').textContent=s.note||'';pending=s;
 if(window.YT&&YT.Player){make();return}
 if(!apiAsked){apiAsked=true;const sc=document.createElement('script');sc.src='https://www.youtube.com/iframe_api';document.head.appendChild(sc)}
 timer=setTimeout(()=>{if(pending){pending=null;msg("<div class='card'>Couldn't load the player. Check your connection and try again.</div>")}},window.W_YT_TIMEOUT||8000)}
function ended(){exitFull();stop();watched.add(cur.id);saveW();$('#ytbox').innerHTML='<div class="card" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;margin:0">Watched ✓</div>'}
function openM(id){const m=ALL[id];if(!m||!m.sources.length)return;cur=m;$('#pl .hd b').textContent=m.label;
 $('#pl .srcs').innerHTML=m.sources.length>1?m.sources.map((s,i)=>`<button class="b" data-i="${i}">${i?'Source '+(i+1):'Source 1'} · ${esc(s.name)}</button>`).join(''):'';
 $('#pl').classList.add('on');play(0)}
function closeP(){exitFull();stop();msg('');$('#pl').classList.remove('on');render()}
function full(){const bx=$('#pl .box');if(document.fullscreenElement||bx.classList.contains('max'))return exitFull();
 const r=bx.requestFullscreen||bx.webkitRequestFullscreen;let p=null;try{p=r&&r.call(bx)}catch(e){}
 if(!r)bx.classList.add('max');else if(p&&p.catch)p.catch(()=>bx.classList.add('max'))}
function exitFull(){const bx=$('#pl .box');bx.classList.remove('max');if(document.fullscreenElement)try{document.exitFullscreen()}catch(e){}}
document.addEventListener('click',e=>{const t=e.target.closest('button,.fx');if(!t)return;
 if(t.matches('.tabbar button'))return show(t.dataset.t);
 if(t.matches('.rp')){if(confirm(W.provider.warn))location.href=W.provider.url;return}
 if(t.matches('#pl .close'))return closeP();
 if(t.matches('#pl .fsb,#pl .exitfs'))return full();
 if(t.matches('#pl .shield button')){tapPlay();return}
 if(t.matches('#pl .snd')){try{player.unMute()}catch(err){}t.classList.remove('on');return}
 if(t.matches('#pl .srcs button'))return play(+t.dataset.i);
 if(t.matches('.fx'))openM(t.dataset.id)});
const base=location.host?`${location.host}${location.pathname.replace(/watch\/[^/]*$/,'')}stremio/manifest.json`:'';
if(base){$('#tvlink').href='stremio://'+base;$('#tvurl').textContent='https://'+base}
render();show('hl');
"""


def build_page(cat: dict, out_dir: Path) -> Path:
    d = Path(out_dir) / "watch"
    d.mkdir(parents=True, exist_ok=True)
    prov = cat["provider"]["name"]
    replay = f"Full replay on {prov} (if {prov.split()[0]} showed it)"
    data = json.dumps(cat, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    tabs = [("hl", "Highlights"), ("lfc", html.escape(cat["team"]["name"])), ("cl", "Classics")]
    page = f"""<!doctype html><html lang="en-GB"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Watch</title><link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png">
<meta name="theme-color" content="#0b0d10"><meta name="apple-mobile-web-app-title" content="Watch">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black">
<meta name="referrer" content="no-referrer"><style>{CSS}</style></head><body>
<div class="top"><div class="row"><h1>Watch</h1><span class="upd">Spoiler-free</span></div></div>
<main><details class="tv"><summary>Watch on TV (Stremio)</summary><p class="note">Install the add-on in Stremio:
<a class="go" id="tvlink" href="#">open in Stremio</a>, or paste <code id="tvurl">this page's address + /stremio/manifest.json</code>
into Stremio's add-on search.</p></details>
{''.join(f'<section id="{sid}"></section>' for sid, _ in tabs)}</main>
<nav class="tabbar">{''.join(f'<button data-t="{sid}">{name}</button>' for sid, name in tabs)}</nav>
<div id="pl"><div class="hd"><b></b><button class="fsb">Full screen</button><button class="close">Close</button></div>
<div class="box" id="ytbox"><div id="yt"></div></div><div class="cover-wrap"></div>
<button class="b ghost snd">🔊 Sound on</button><div class="srcs"></div><div class="sub nt"></div><div id="msg"></div></div>
<script>const W={data};const REPLAY={json.dumps(replay)};{JS}</script></body></html>"""
    # the cover sits inside the player box so it always tracks its top edge
    page = page.replace('<div class="box" id="ytbox"><div id="yt"></div></div><div class="cover-wrap"></div>',
                        '<div class="box"><div id="ytbox"><div id="yt"></div></div><div class="cover"></div>'
                        '<div class="shield"><button class="b">▶ Play</button></div>'
                        '<button class="fsb exitfs">Exit full screen</button></div>')
    p = d / "index.html"
    p.write_text(page, encoding="utf-8")
    write_icon(d)
    (d / "manifest.webmanifest").write_text(json.dumps({
        "name": "Watch", "short_name": "Watch", "start_url": ".", "display": "standalone",
        "background_color": "#0b0d10", "theme_color": "#0b0d10",
        "icons": [{"src": "icon-180.png", "sizes": "180x180", "type": "image/png"},
                  {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"}]}))
    return p
