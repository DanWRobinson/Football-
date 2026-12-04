"""App shell for the phone page: design, bottom navigation, and the interactive screens
(Today, Matches, match detail with every market, Bet builder, My bets with closing-line value).

report.py builds the data and the data-heavy sections; this module lays them out and provides
the script that renders the interactive parts on the phone.
"""

from __future__ import annotations

import html

# ------------------------------------------------------------------ navigation
# section id -> (title, group). Groups are the five bottom tabs.
SECTIONS = {
    "today": ("Today", "today"),
    "matches": ("Matches", "matches"),
    "fixtures": ("Table view", "matches"),
    "rankings": ("Rankings", "matches"),
    "mxsec": ("Match", "matches"),
    "value": ("Value", "bets"),
    "accas": ("Accas", "bets"),
    "builder": ("Builder", "bets"),
    "mybets": ("My bets", "bets"),
    "fpl": ("FPL", "fpl"),
    "more": ("More", "more"),
    "team": ("Team", "more"),
    "props": ("Player props", "more"),
    "tables": ("League tables", "more"),
    "regression": ("Regression", "more"),
    "cards": ("Cards & referees", "more"),
    "players": ("Players", "more"),
    "backtest": ("Backtest", "more"),
    "tickets": ("LFC tickets", "more"),
    "data": ("Data", "more"),
}
TABS = [("today", "Today"), ("matches", "Matches"), ("bets", "Bets"), ("fpl", "FPL"), ("more", "More")]
SEGMENTS = {"matches": ["matches", "rankings", "fixtures", "mxsec"], "bets": ["value", "accas", "builder", "mybets"]}
SEG_LABEL = {"matches": "Cards", "rankings": "Rankings", "fixtures": "Table", "mxsec": "Calc", "value": "Value",
             "accas": "Accas", "builder": "Builder", "mybets": "My bets"}
ICONS = {  # one line-icon set: 24px grid, stroke = currentColor (see DESIGN.md)
    "today": '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    "matches": '<circle cx="12" cy="12" r="9"/><path d="m12 7.5 4 2.9-1.5 4.6h-5L8 10.4z"/><path d="M12 3v4.5M16 10.4l4.4-1.6M14.5 15l2.6 3.8M9.5 15l-2.6 3.8M8 10.4 3.6 8.8"/>',
    "bets": '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    "fpl": '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    "more": '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    "team": '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    "props": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    "tables": '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14.5h18M9 4v16"/>',
    "regression": '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>',
    "cards": '<rect x="7" y="3" width="10" height="18" rx="1.5"/>',
    "players": '<path d="M8.5 3 3 6l2 4.5 2-1V21h10V9.5l2 1L21 6l-5.5-3a3.5 3.5 0 0 1-7 0z"/>',
    "backtest": '<path d="M9 3h6M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7.5 15h9"/>',
    "tickets": '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
    "data": '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    "moon": '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
}


def icon(name: str) -> str:
    return f'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">{ICONS.get(name, "")}</svg>'


CSS = """
:root{color-scheme:dark;--bg:#0b0d10;--card:#14171c;--raise:#1b1f25;--line:#262b32;--ink:#e9ebee;--muted:#9ba4ae;
--accent:#2fd182;--on-accent:#04140c;--accent-soft:rgba(47,209,130,.14);--warn:#f2b33d;--neg:#ff6b5e;--pos:var(--accent);
--home:#2fd182;--draw:#5c6670;--away:#5b9cff;--shadow:none}
:root[data-theme=light]{color-scheme:light;--bg:#f3f4f6;--card:#fff;--raise:#f6f7f9;--line:#e1e4e8;--ink:#111418;--muted:#59616b;
--accent:#0a7d4f;--on-accent:#fff;--accent-soft:rgba(10,125,79,.10);--warn:#9a5b00;--neg:#c42b1c;
--home:#0a7d4f;--draw:#a3abb4;--away:#2f62d1;--shadow:0 1px 2px rgba(16,24,40,.06)}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;background:var(--bg);color:var(--ink);font:500 15px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,sans-serif;
font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.ico{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;flex:none}
.top{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--bg) 90%,transparent);backdrop-filter:blur(12px);
-webkit-backdrop-filter:blur(12px);padding:calc(env(safe-area-inset-top) + 10px) 16px 8px;border-bottom:1px solid var(--line)}
.top .row{max-width:760px;margin:auto;display:flex;align-items:center;gap:10px}
.top h1{font-size:19px;margin:0;font-weight:800;letter-spacing:-.3px;display:flex;align-items:center;gap:7px}
.top h1:before{content:"";width:9px;height:9px;border-radius:2px;background:var(--accent)}
.top .upd{margin-left:auto;font-size:12px;color:var(--muted)}
.theme{border:1px solid var(--line);background:var(--raise);color:var(--muted);border-radius:10px;width:36px;height:36px;
display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}.theme .ico{width:18px;height:18px}
.back{border:0;background:none;color:var(--accent);font:inherit;font-weight:600;padding:8px 0 4px;cursor:pointer}
main{max-width:760px;margin:auto;padding:8px 16px calc(96px + env(safe-area-inset-bottom))}
section{display:none}section.on{display:block}
.tabbar{position:fixed;left:0;right:0;bottom:0;z-index:30;background:var(--card);border-top:1px solid var(--line);
display:flex;justify-content:center;padding:6px 4px calc(6px + env(safe-area-inset-bottom))}
.tabbar button{flex:1;max-width:120px;border:0;background:none;color:var(--muted);font:inherit;font-size:11px;font-weight:600;
display:flex;flex-direction:column;align-items:center;gap:3px;padding:4px 0;cursor:pointer;min-height:44px}
.tabbar button.on{color:var(--accent)}
.seg{display:flex;background:var(--raise);border:1px solid var(--line);border-radius:10px;padding:3px;margin:4px 0 12px}
.seg button{flex:1;border:0;background:none;font:inherit;font-size:14px;font-weight:600;color:var(--muted);padding:7px 4px;
border-radius:7px;cursor:pointer;min-height:36px}.seg button.on{background:var(--card);color:var(--ink);box-shadow:inset 0 0 0 1px var(--line)}
h2{font-size:17px;margin:18px 0 8px;letter-spacing:-.2px}h3{font-size:15px;margin:12px 0 6px}
.card{background:var(--card);border-radius:10px;padding:12px;margin:8px 0;box-shadow:var(--shadow);border:1px solid var(--line)}
.card h2{margin:2px 0 8px}
.note{color:var(--muted);font-size:13px;margin:4px 0 10px}.sub{color:var(--muted);font-size:12px;overflow-wrap:anywhere}
.warn{color:var(--warn);font-size:13px;font-weight:600;margin:4px 0 10px}
.pos{color:var(--pos);font-weight:700}.drift{color:var(--warn);font-weight:700}.neg{color:var(--neg);font-weight:700}.hide{display:none!important}
details{background:var(--card);border:1px solid var(--line);border-radius:10px;margin:8px 0;padding:0 12px;box-shadow:var(--shadow)}
summary{padding:12px 0;font-weight:600;cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px}
summary::-webkit-details-marker{display:none}
summary:after{content:"";margin-left:auto;width:7px;height:7px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);
transform:rotate(45deg);transition:transform .15s;flex:none}details[open]>summary:after{transform:rotate(225deg)}
details.info{background:none;border:0;box-shadow:none;padding:0;margin:0 0 6px}
details.info>summary{padding:4px 0;font-size:13px;color:var(--muted);font-weight:600;justify-content:flex-start}
details.info>summary:before{content:"i";width:16px;height:16px;border-radius:50%;border:1.5px solid currentColor;font-size:10px;font-weight:800;
display:inline-flex;align-items:center;justify-content:center;font-style:italic}
details.info>summary:after{margin-left:2px;width:5px;height:5px}
details.filters>summary{font-size:14px}details.filters>summary .sub{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:500}
details.filters>.fbar,details.filters>.form{margin-top:0;padding-bottom:12px}
.tw{overflow-x:auto;-webkit-overflow-scrolling:touch;margin-bottom:12px}
table{border-collapse:collapse;width:100%;font-size:13px}
th,td{padding:7px 8px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}
th{color:var(--muted);font-weight:600;font-size:12px;background:var(--card);position:sticky;top:0}
td:first-child,th:first-child,td.l,th.l{text-align:left}
th.s{cursor:pointer;user-select:none}th.s:after{content:" ⇅";opacity:.35;font-size:11px}
.fbar,.form,.mxform{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;align-items:end;margin:8px 0 12px}
.fbar label,.form label,.mxform label{font-size:12px;font-weight:600;color:var(--muted);display:flex;flex-direction:column;gap:4px;min-width:0}
.fbar>.sub,.fbar>span{grid-column:1/-1}.fbar:not(:has(label)){display:flex;flex-wrap:wrap}
.form .wide{grid-column:1/-1}
input,select,textarea{font:inherit;font-size:16px;font-weight:500;color:var(--ink);background:var(--raise);border:1px solid var(--line);
border-radius:10px;padding:8px 10px;min-height:40px;width:100%;min-width:0}
select{appearance:none;-webkit-appearance:none;padding-right:28px;text-overflow:ellipsis;
background-image:linear-gradient(45deg,transparent 50%,var(--muted) 50%),linear-gradient(135deg,var(--muted) 50%,transparent 50%);
background-position:calc(100% - 15px) 52%,calc(100% - 10px) 52%;background-size:5px 5px;background-repeat:no-repeat}
input::placeholder{color:var(--muted);opacity:.7}
button.b{font:inherit;font-weight:700;border:0;background:var(--accent);color:var(--on-accent);border-radius:10px;padding:9px 14px;cursor:pointer;min-height:40px}
button.b.ghost{background:var(--accent-soft);color:var(--accent)}
a.go{color:var(--accent);font-weight:600;text-decoration:none}
.chips{display:flex;gap:6px;overflow-x:auto;padding:2px 0 8px;scrollbar-width:none}.chips::-webkit-scrollbar{display:none}
.chip{border:1px solid var(--line);background:var(--raise);color:var(--ink);border-radius:999px;padding:6px 12px;font:inherit;
font-size:13px;font-weight:600;white-space:nowrap;cursor:pointer;min-height:34px}
.chip.on{background:var(--accent-soft);color:var(--accent);border-color:var(--accent)}
.grid,.kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(108px,1fr));gap:8px;margin:8px 0}
.mk{background:var(--raise);border:1px solid var(--line);border-radius:10px;padding:9px 10px;min-width:0}
.mk b{display:block;font-size:19px;letter-spacing:-.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mk span{font-size:12px;color:var(--muted)}
.mk i,.pill{font-style:normal;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:4px;
margin-right:2px;font-size:11px;font-weight:800;color:#fff;background:var(--draw)}
.pill.W,.mk i.pos{background:var(--pos);color:var(--on-accent)}.pill.L,.mk i.neg{background:var(--neg);color:#fff}.pill.D{background:var(--draw);color:#fff}
.pills{white-space:nowrap;display:inline-flex}
.badge{width:26px;height:26px;border-radius:50%;flex:none;display:inline-flex;position:relative;
align-items:center;justify-content:center;font-size:10px;font-weight:800;color:#fff;overflow:hidden}
.badge img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0}
.badge.ok{background:none!important;color:transparent}.badge.ok img{opacity:1}
.fx{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:8px 0;box-shadow:var(--shadow);cursor:pointer}
.fx .meta{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:var(--muted);margin-bottom:6px}
.fx .tm{display:flex;align-items:center;gap:8px;margin:3px 0;font-weight:600}.fx .tm .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fx .tm .p{font-weight:700}
.bar{display:flex;height:5px;border-radius:3px;overflow:hidden;margin:8px 0 6px;background:var(--line);gap:2px}
.bar i{display:block;height:100%}.bar .h{background:var(--home)}.bar .d{background:var(--draw)}.bar .a{background:var(--away)}
.fx .foot{display:flex;gap:4px 12px;flex-wrap:wrap;font-size:12px;color:var(--muted)}.fx .foot b{color:var(--ink)}
.dayh{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.6px;margin:16px 2px 4px}
.hero{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;text-align:center}
.hero .t{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px;font-weight:700}
.hero .badge{width:44px;height:44px;font-size:14px}.hero .vs{color:var(--muted);font-size:13px;padding-top:12px}
.mrow{display:flex;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid var(--line)}
.mrow:last-child{border-bottom:0}.mrow .l{flex:1;min-width:0}.mrow .p{width:54px;flex:none;text-align:right;font-weight:700}
.mrow .o{width:50px;flex:none;text-align:right;color:var(--muted)}.mrow .o.pos{color:var(--pos)}.mrow .o.neg{color:var(--neg)}
.add{border:1px solid var(--line);background:var(--raise);color:var(--accent);font-weight:800;border-radius:8px;width:36px;height:34px;cursor:pointer;font-size:17px;flex:none}
.add.in{background:var(--accent);color:var(--on-accent);border-color:var(--accent)}
.slipbar{position:fixed;right:14px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:25;background:var(--accent);color:var(--on-accent);
border-radius:999px;padding:10px 16px;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,.35);cursor:pointer}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.tile{background:var(--card);border:1px solid var(--line);
border-radius:10px;padding:12px;box-shadow:var(--shadow);cursor:pointer;font-weight:700}
.tile .ico{display:block;color:var(--accent);margin-bottom:10px}
.tile small{display:block;color:var(--muted);font-weight:500;font-size:12px;margin-top:2px}
table.sg td{text-align:center;padding:5px}table.sg th{text-align:center}
.big{font-size:22px;font-weight:800}
footer{color:var(--muted);font-size:12px;text-align:center;padding:16px 0 0}
"""


def section_shell(sid: str, inner: str) -> str:
    title, group = SECTIONS.get(sid, (sid, "more"))
    head = ""
    if group in SEGMENTS and sid in SEGMENTS[group]:
        btns = "".join(f'<button data-go="{s}" class="{"on" if s == sid else ""}">{SEG_LABEL[s]}</button>'
                       for s in SEGMENTS[group])
        head = f'<div class="seg">{btns}</div>'
    elif group == "more" and sid != "more":
        head = f'<button class="back" data-go="more">‹ More</button><h2>{html.escape(title)}</h2>'
    return f'<section id="{sid}" data-group="{group}">{head}{inner}</section>'


def more_menu(present: list[str], blurbs: dict[str, str]) -> str:
    tiles = "".join(f'<div class="tile" data-go="{s}">{icon(s)}{html.escape(SECTIONS[s][0])}'
                    f'<small>{html.escape(blurbs.get(s, ""))}</small></div>'
                    for s in present if SECTIONS.get(s, ("", ""))[1] == "more" and s != "more")
    return f'<h2>More</h2><div class="tiles">{tiles}</div>'


TODAY_HTML = '<div id="tdOut"></div>'
RANKINGS_HTML = """
<p class="note">The model's probabilities ranked across every fixture in the window you pick. Best price and
edge show where live prices exist; ↓/↑ show how the market has moved. Tap a row to open the match.</p>
<div class="form"><label class="wide">Ranking<select id="rkCat"></select></label><label>When<select id="rkWhen"></select></label></div>
<div class="chips" id="rkLg" style="margin-top:8px"></div>
<div class="card" id="rkOut"></div>
"""

MATCHES_HTML = ('<div class="chips" id="mlChips"></div>'
                '<input type="search" id="mlQ" placeholder="Search team" style="width:100%;margin-bottom:4px">'
                '<div id="mlOut"></div>')
MATCH_HTML = """
<div class="card" id="mdHero"></div>
<div class="card"><div class="form">
<label>Home xG<input id="mxXH" type="number" step="0.05" min="0.05"></label>
<label>Away xG<input id="mxXA" type="number" step="0.05" min="0.05"></label></div>
<p class="note" id="mxNews" style="margin:8px 0 0"></p>
<details style="box-shadow:none;margin:8px 0 0"><summary>Change match / any two teams</summary><div class="form" style="padding-bottom:12px">
<label>Competition<select id="mxL"></select></label><label>Fixture<select id="mxF"></select></label>
<label>Home<select id="mxH"></select></label><label>Away<select id="mxA"></select></label></div></details></div>
<div class="chips" id="mdGroups"></div>
<div class="card" id="mdList"></div>
<div class="card"><h2>Check a price</h2><div class="form">
<label>Market<select id="mxMk"></select></label>
<label>Bookmaker odds<input id="mxP" type="number" step="0.01" min="1.01" placeholder="e.g. 2.10"></label>
<label>Stake<input id="mxStake" type="number" step="1" value="10"></label></div>
<p id="mxEdge"></p><div class="fbar"><button class="b" id="mxTrack">Track this bet</button>
<button class="b ghost" id="mxSlip">Add to builder</button><span class="sub" id="mxTracked"></span></div></div>
"""
ACCAS_HTML = """
<p class="note">Suggested accumulators priced at <b>Bet365</b>, one leg per match, from match results and
Over/Under 2.5 (no European games). Chances are market-adjusted, as on Value. Each leg's margin multiplies
in an acca, so most lose value even when every leg is likely. Check your Bet365 slip; tap a leg to open its match.</p>
<div class="form collapse"><label>Legs<select id="acN"></select></label><label>When<select id="acWhen"></select></label>
<label>Markets<select id="acMk"><option value="all">Results + goals</option><option value="1x2">Results only</option><option value="ou">Goals only</option></select></label>
<label>Odds per leg<select id="acRange"><option value="1.2-2">1.20 – 2.00</option><option value="1.3-3" selected>1.30 – 3.00</option><option value="1.5-4">1.50 – 4.00</option><option value="1.01-100">Any</option></select></label>
<label>Acca boost %<input id="acBoost" type="number" step="5" min="0" placeholder="0"></label></div>
<div id="acOut"></div>
"""
BUILDER_HTML = """
<p class="note">Add selections with <b>+</b> on any match. Legs from the <b>same match</b> are priced together
from the scoreline probabilities (so Over 2.5 + BTTS isn't simply multiplied); corners and half markets are treated
as independent. Legs from different matches are multiplied.</p>
<div id="blOut"></div>
"""
MYBETS_HTML = """
<p class="note">Bets you track settle automatically from results. <b>CLV</b> (closing-line value) compares your
odds with the margin-free closing price: consistently beating the close is the best early sign of a real edge,
long before profit tells you anything. Stored on this device - export to move phones.</p>
<div class="fbar"><label>Bankroll £ (this device)<input id="bkroll" type="number" step="10" min="0" placeholder="e.g. 200"></label>
<span class="sub">Used to show stakes in £ (quarter-Kelly, max 5% per bet).</span></div>
<div class="kpi" id="btSum"></div><div id="btList"></div>
<div class="fbar"><button class="b ghost" id="btExport">Export</button><button class="b ghost" id="btImport">Import</button>
<button class="b ghost" id="btClear">Clear settled</button></div>
<textarea id="btIO" class="hide" rows="4" style="width:100%;font:13px monospace"></textarea>
"""


JS = r"""
const D=JSON.parse(document.getElementById('footy-data').textContent);
const $=(q,el=document)=>el.querySelector(q), $$=(q,el=document)=>[...el.querySelectorAll(q)];
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},
 set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
function nm(k){return D.names[k]||k}
const pc=x=>x==null||isNaN(x)?'-':(100*x).toFixed(x<0.1&&x>0?1:0)+'%', fo=x=>x>0?(1/x).toFixed(2):'-';
function mvOf(id,k){const m=((D.moves||{})[id]||{})[k];if(!m)return null;return{dp:m[1]-m[0],from:m[0],to:m[1],p0:m[2],p1:m[3],h:m[4]}}
function mvTag(id,k,short){const m=mvOf(id,k);if(!m||Math.abs(m.dp)<0.02)return'';const up=m.dp>0;
 const when=m.h>=48?Math.round(m.h/24)+'d':m.h+'h';
 return`<span class="${up?'pos':'drift'}">${up?'↓ shortening':'↑ drifting'}</span>`+(short?'':` <span class="sub">${m.p0?m.p0.toFixed(2):''}${m.p1?'→'+m.p1.toFixed(2):''} · market ${pc(m.from)}→${pc(m.to)} · ${when}</span>`)}
function bankroll(){const b=parseFloat(LS.get('bankroll',0));return b>0?b:0}
function gbp(frac){const b=bankroll();return b&&frac>0?` · £${(frac*b).toFixed(2)}`:''}
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- navigation */
const TAB_OF={};$$('section').forEach(s=>TAB_OF[s.id]=s.dataset.group);
const lastIn=LS.get('lastIn',{});
function show(id,push=true){const s=document.getElementById(id);if(!s)return;
 $$('section').forEach(e=>e.classList.toggle('on',e===s));const g=TAB_OF[id];
 $$('.tabbar button').forEach(b=>b.classList.toggle('on',b.dataset.tab===g));
 $$('[data-go]',s).forEach(b=>b.classList&&b.closest('.seg')&&b.classList.toggle('on',b.dataset.go===id));
 lastIn[g]=id;LS.set('lastIn',lastIn);LS.set('tab',id);if(push)window.scrollTo(0,0);
 if(id==='mybets')drawBets();if(id==='builder')drawSlip();if(id==='today')drawToday()}
const ROOT={today:'today',matches:'matches',bets:'value',fpl:'fpl',more:'more'};
$$('.tabbar button').forEach(b=>b.onclick=()=>{const t=b.dataset.tab,cur=TAB_OF[LS.get('tab','today')];
 show(cur===t||t==='more'?ROOT[t]:(lastIn[t]&&document.getElementById(lastIn[t])?lastIn[t]:ROOT[t]))});
document.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g){e.preventDefault();show(g.dataset.go)}
 const th=e.target.closest('th.s');if(th)sortBy(th);
 const fx=e.target.closest('[data-fx]');if(fx){e.preventDefault();openFixture(fx.dataset.fx,fx.dataset.mk,fx.dataset.pr)}
 const ad=e.target.closest('[data-add]');if(ad){e.preventDefault();e.stopPropagation();toggleSlip(ad.dataset.fid,ad.dataset.add);ad.classList.toggle('in')}
 const del=e.target.closest('[data-del]');if(del){e.preventDefault();const b=loadBets();b.splice(parseInt(del.dataset.del),1);saveBets(b);drawBets()}
 const sd=e.target.closest('[data-sdel]');if(sd){e.preventDefault();const s=LS.get('slip',[]);s.splice(parseInt(sd.dataset.sdel),1);LS.set('slip',s);drawSlip()}});

/* ---------- generic table filters + sorting (data sections) */
function applyFilters(sec){const f={};$$('[data-f]',sec).forEach(c=>{f[c.dataset.f]=(c.value||'').toLowerCase()});const q=f.q||'';
 $$('details[data-lg]',sec).forEach(d=>d.classList.toggle('hide',!!f.lg&&d.dataset.lg.toLowerCase()!==f.lg));
 $$('tbody tr',sec).forEach(tr=>{let ok=true;if(q&&!tr.textContent.toLowerCase().includes(q))ok=false;
  if(f.lg&&tr.dataset.lg&&tr.dataset.lg.toLowerCase()!==f.lg)ok=false;if(f.pos&&tr.dataset.pos&&tr.dataset.pos.toLowerCase()!==f.pos)ok=false;
  if(f.maxp&&tr.dataset.price&&parseFloat(tr.dataset.price)>parseFloat(f.maxp))ok=false;tr.classList.toggle('hide',!ok)});
 if(q)$$('details',sec).forEach(d=>{if(!d.classList.contains('hide')&&$$('tbody tr:not(.hide)',d).length)d.open=true})}
$$('section').forEach(sec=>$$('[data-f]',sec).forEach(c=>c.addEventListener('input',()=>applyFilters(sec))));
function sortBy(th){const tb=th.closest('table').tBodies[0],i=[...th.parentNode.children].indexOf(th);const dir=th.dataset.dir==='d'?'a':'d';
 $$('th',th.parentNode).forEach(x=>delete x.dataset.dir);th.dataset.dir=dir;
 const v=tr=>{const t=(tr.children[i]||{}).textContent||'';const n=parseFloat(t.replace(/[%£+,]/g,''));return isNaN(n)?t.toLowerCase():n};
 [...tb.rows].sort((a,b)=>{const x=v(a),y=v(b);const c=(typeof x==='number'&&typeof y==='number')?x-y:String(x).localeCompare(String(y));return dir==='a'?c:-c}).forEach(r=>tb.appendChild(r))}

/* ---------- badges */
const PAL=['#0b7a55','#3563c9','#c2341f','#7b3fc2','#c27b1f','#1f8fa8','#a8326e','#4a5a1f'];
function badge(t,cls='badge'){const id=(D.badges||{})[t],n=nm(t),ini=n.split(/\s+/).filter(w=>w.length>2||n.split(' ').length==1).map(w=>w[0]).join('').slice(0,3).toUpperCase()||n.slice(0,2).toUpperCase();
 let h=0;for(const c of t)h=(h*31+c.charCodeAt(0))>>>0;const bg=PAL[h%PAL.length];
 return`<span class="${cls}" style="background:${bg}">${esc(ini)}${id?`<img loading="lazy" alt="" src="https://images.fotmob.com/image_resources/logo/teamlogo/${id}_small.png" onload="this.parentNode.classList.add('ok')" onerror="this.remove()">`:''}</span>`}

/* ---------- market engine */
function pmf(l,n){const p=[Math.exp(-l)];for(let k=1;k<=n;k++)p.push(p[k-1]*l/k);return p}
function nbPmf(m,n=30,vr=1.3){const r=m/(vr-1),q=r/(r+m),out=[Math.pow(q,r)];for(let k=1;k<=n;k++)out.push(out[k-1]*(k-1+r)/k*(1-q));return out}
function matrix(lh,la,rho){const n=10,ph=pmf(lh,n),pa=pmf(la,n);const M=[];let s=0;
 for(let i=0;i<=n;i++){M.push([]);for(let j=0;j<=n;j++){let v=ph[i]*pa[j];
  if(i==0&&j==0)v*=1-lh*la*rho;else if(i==0&&j==1)v*=1+lh*rho;else if(i==1&&j==0)v*=1+la*rho;else if(i==1&&j==1)v*=1-rho;
  v=Math.max(v,0);M[i].push(v);s+=v}}return M.map(r=>r.map(v=>v/s))}
function sumM(M,f){let s=0;for(let i=0;i<M.length;i++)for(let j=0;j<M.length;j++)if(f(i,j))s+=M[i][j];return s}
/* each market: k key, g group, l label, p prob, f(i,j) scoreline predicate (if goal-based), s(r) settle from [hg,ag,hht,aht,hc,ac] */
function ahRes(d,l){/* d = margin from the backed side's view, l = its handicap -> W/HW/P/HL/L */
 const one=x=>x>0?1:x<0?-1:0;const q=Math.round(l*4);
 if(Math.abs(q)%2===1){const a=one(d+l-0.25),b=one(d+l+0.25),t=a+b;return t===2?'W':t===1?'HW':t===0?'P':t===-1?'HL':'L'}
 const r=one(d+l);return r>0?'W':r<0?'L':'P'}
function marketList(c){const M=matrix(c.lh,c.la,c.rho),hn=c.hn,an=c.an,out=[];
 const S=(k,g,l,f)=>out.push({k,g,l,f,p:sumM(M,f),s:r=>f(r[0],r[1])});
 S('H','Result',hn+' win',(i,j)=>i>j);S('D','Result','Draw',(i,j)=>i==j);S('A','Result',an+' win',(i,j)=>i<j);
 S('1X','Result',hn+' or draw',(i,j)=>i>=j);S('X2','Result',an+' or draw',(i,j)=>i<=j);S('12','Result','Either team wins',(i,j)=>i!=j);
 for(const t of ['H','A']){const nmx=t=='H'?hn:an,p=sumM(M,(i,j)=>t=='H'?i>j:j>i),d=sumM(M,(i,j)=>i==j);
  out.push({k:'DNB_'+t,g:'Result',l:nmx+' draw no bet',p:p/(1-d),s:r=>r[0]==r[1]?null:(t=='H'?r[0]>r[1]:r[1]>r[0])})}
 for(const l of [0.5,1.5,2.5,3.5,4.5]){S('O'+l,'Goals','Over '+l+' goals',(i,j)=>i+j>l);S('U'+l,'Goals','Under '+l+' goals',(i,j)=>i+j<l)}
 S('BTTS','Goals','Both teams to score',(i,j)=>i>0&&j>0);S('BTTS_N','Goals','Both teams to score - No',(i,j)=>!(i>0&&j>0));
 S('O2.5_BTTS','Goals','Over 2.5 & BTTS',(i,j)=>i+j>2&&i>0&&j>0);
 for(const l of [0.5,1.5,2.5]){S('H_O'+l,'Team goals',hn+' over '+l,(i,j)=>i>l);S('A_O'+l,'Team goals',an+' over '+l,(i,j)=>j>l)}
 S('H_CS','Team goals',hn+' clean sheet',(i,j)=>j==0);S('A_CS','Team goals',an+' clean sheet',(i,j)=>i==0);
 S('H_WTN','Team goals',hn+' win to nil',(i,j)=>i>j&&j==0);S('A_WTN','Team goals',an+' win to nil',(i,j)=>j>i&&i==0);
 /* Asian handicaps -2.5..+2.5 in quarter steps. Half lines can't push; whole lines push on the exact margin;
    quarter lines split the stake across the two neighbouring lines (half win / half loss / half refund).
    p is the win chance with refunds taken out, so fair odds = 1/p and edge = p x odds - 1 stay correct. */
 const diff={};for(let i=0;i<M.length;i++)for(let j=0;j<M.length;j++)diff[i-j]=(diff[i-j]||0)+M[i][j];
 const ahLabel=l=>l===0?'0':(l>0?'+':'')+l;
 for(let q=-10;q<=10;q++){const l=q/4;
  for(const side of ['H','A']){const sign=side==='H'?1:-1,name=side==='H'?hn:an;
   const o={W:0,HW:0,P:0,HL:0,L:0};for(const d in diff)o[ahRes(sign*Number(d),l)]+=diff[d];
   const a=o.W+o.HW/2,b=o.L+o.HL/2;
   out.push({k:(side==='H'?'AH':'AHA')+ahLabel(l),g:'Handicap',l:name+' '+ahLabel(l)+(Math.abs(q)%2===1?'':Number.isInteger(l)?' (refund if level)':''),
    p:a/(a+b),refund:o.P+o.HW/2+o.HL/2,
    /* only half lines (x.5) can be priced inside a same-game builder - the others can refund */
    f:Math.abs(q)%4===2?((i,j)=>sign*(i-j)+l>0):undefined,
    s:r=>({W:true,L:false,P:null,HW:'hw',HL:'hl'}[ahRes(sign*(r[0]-r[1]),l)])})}}
 const h1=c.h1||0.44,l1=(c.lh+c.la)*h1,l2=(c.lh+c.la)*(1-h1),P1=matrix(c.lh*h1,c.la*h1,0);
 const sumP=f=>sumM(P1,f);
 out.push({k:'1H_H',g:'Halves',l:'Half-time: '+hn,p:sumP((i,j)=>i>j),s:r=>r[2]==null?null:r[2]>r[3]});
 out.push({k:'1H_D',g:'Halves',l:'Half-time: draw',p:sumP((i,j)=>i==j),s:r=>r[2]==null?null:r[2]==r[3]});
 out.push({k:'1H_A',g:'Halves',l:'Half-time: '+an,p:sumP((i,j)=>i<j),s:r=>r[2]==null?null:r[2]<r[3]});
 for(const l of [0.5,1.5]){out.push({k:'1H_O'+l,g:'Halves',l:'1st half over '+l,p:1-pmf(l1,2).slice(0,l+0.5).reduce((a,b)=>a+b,0),s:r=>r[2]==null?null:r[2]+r[3]>l});
  out.push({k:'2H_O'+l,g:'Halves',l:'2nd half over '+l,p:1-pmf(l2,2).slice(0,l+0.5).reduce((a,b)=>a+b,0),s:r=>r[2]==null?null:(r[0]-r[2])+(r[1]-r[3])>l})}
 out.push({k:'BOTH_H',g:'Halves',l:'Goal in both halves',p:(1-Math.exp(-l1))*(1-Math.exp(-l2)),s:r=>r[2]==null?null:(r[2]+r[3]>0&&(r[0]-r[2])+(r[1]-r[3])>0)});
 out.push({k:'2H_MORE',g:'Halves',l:'More goals in 2nd half',p:(()=>{const a=pmf(l1,12),b=pmf(l2,12);let s=0;for(let x=0;x<=12;x++)for(let y=x+1;y<=12;y++)s+=a[x]*b[y];return s})(),
  s:r=>r[2]==null?null:(r[0]-r[2])+(r[1]-r[3])>r[2]+r[3]});
 if(c.ch&&c.ca){const ph=nbPmf(c.ch),pa=nbPmf(c.ca),pt=nbPmf(c.ch+c.ca,40),cum=(p,l)=>1-p.slice(0,Math.floor(l)+1).reduce((a,b)=>a+b,0);
  for(const l of [7.5,8.5,9.5,10.5,11.5,12.5]){out.push({k:'C_O'+l,g:'Corners',l:'Corners over '+l,p:cum(pt,l),s:r=>r[4]==null?null:r[4]+r[5]>l});
   out.push({k:'C_U'+l,g:'Corners',l:'Corners under '+l,p:1-cum(pt,l),s:r=>r[4]==null?null:r[4]+r[5]<l})}
  for(const l of [3.5,4.5,5.5,6.5]){out.push({k:'HC_O'+l,g:'Corners',l:hn+' corners over '+l,p:cum(ph,l),s:r=>r[4]==null?null:r[4]>l});
   out.push({k:'AC_O'+l,g:'Corners',l:an+' corners over '+l,p:cum(pa,l),s:r=>r[4]==null?null:r[5]>l})}
  let hm=0,eq=0;for(let x=0;x<ph.length;x++)for(let y=0;y<pa.length;y++){if(x>y)hm+=ph[x]*pa[y];else if(x==y)eq+=ph[x]*pa[y]}
  out.push({k:'C_H',g:'Corners',l:'Most corners: '+hn,p:hm,s:r=>r[4]==null?null:r[4]>r[5]});
  out.push({k:'C_A',g:'Corners',l:'Most corners: '+an,p:1-hm-eq,s:r=>r[4]==null?null:r[5]>r[4]})}
 const sc=[];for(let i=0;i<=5;i++)for(let j=0;j<=5;j++)sc.push([i,j,M[i][j]]);sc.sort((a,b)=>b[2]-a[2]);
 for(const [i,j] of sc.slice(0,12))S('CS_'+i+'-'+j,'Scores','Correct score '+i+'-'+j,(x,y)=>x==i&&y==j);
 out.M=M;return out}
function ctxFor(f,lh,la){return{lh:lh??f.xh,la:la??f.xa,rho:(D.ratings[f.lg]||{}).rho||-0.05,h1:(D.h1||{})[f.lg],ch:f.ch,ca:f.ca,hn:nm(f.h),an:nm(f.a)}}
function fxById(id){return D.fixtures.find(x=>x.id===id)}
function started(f){return !!(f&&f.kt&&new Date(f.kt)<new Date())}
/* "This weekend" = the first Fri-Mon run in the fixture list, not every Fri-Mon in the next 7 days */
const WKD=(()=>{const ds=[...new Set(D.fixtures.map(f=>f.day))];const i=ds.findIndex(d=>/^(Fri|Sat|Sun|Mon)/.test(d));if(i<0)return new Set();
 const out=new Set();for(let j=i;j<ds.length&&/^(Fri|Sat|Sun|Mon)/.test(ds[j]);j++)out.add(ds[j]);return out})();
function pHDA(f){const m=marketList(ctxFor(f));const g=k=>m.find(x=>x.k===k).p;return[g('H'),g('D'),g('A'),g('O2.5'),g('BTTS')]}
function probBar(h,d,a){return`<div class="bar"><i class="h" style="width:${100*h}%"></i><i class="d" style="width:${100*d}%"></i><i class="a" style="width:${100*a}%"></i></div>`}
function formPills(t,n=5){const d=(D.teams||{})[t];if(!d)return'';return d.m.slice(-n).map(x=>{const r=x[4]>x[5]?'W':x[4]==x[5]?'D':'L';return`<span class="pill ${r}">${r}</span>`}).join('').replace(/^/,'<span class="pills">')+'</span>'}

/* ---------- Matches (cards) */
function fxCard(f){const [h,d,a,o,b]=pHDA(f);const news=(f.nh||f.na)?' · <span title="team news">🩹</span>':'';
 return`<div class="fx" data-fx="${f.id}"><div class="meta"><span>${esc(D.lgnames[f.lg]||f.lg)}</span><span>${esc(f.day)}${f.ko?' · '+esc(f.ko):''}</span></div>
 <div class="tm">${badge(f.h)}<span class="nm">${esc(nm(f.h))}</span><span class="p">${pc(h)}</span></div>
 <div class="tm">${badge(f.a)}<span class="nm">${esc(nm(f.a))}</span><span class="p">${pc(a)}</span></div>
 ${probBar(h,d,a)}<div class="foot"><span>Draw <b>${pc(d)}</b></span><span>xG <b>${f.xh.toFixed(1)}–${f.xa.toFixed(1)}</b></span><span>O2.5 <b>${pc(o)}</b></span><span>BTTS <b>${pc(b)}</b></span>${news}</div></div>`}
(()=>{const box=$('#mlOut');if(!box)return;const lgs=[...new Set(D.fixtures.map(f=>f.lg))];let cur=LS.get('mlLg','');
 const ch=$('#mlChips');function chips(){ch.innerHTML=['',...lgs].map(k=>`<button class="chip ${k===cur?'on':''}" data-lg="${k}">${k?esc(D.lgnames[k]||k):'All'}</button>`).join('')}
 function draw(){const q=($('#mlQ').value||'').toLowerCase();const fx=D.fixtures.filter(f=>(!cur||f.lg===cur)&&(!q||(nm(f.h)+' '+nm(f.a)).toLowerCase().includes(q)));
  let h='',day='';for(const f of fx){if(f.day!==day){day=f.day;h+=`<div class="dayh">${esc(day)}</div>`}h+=fxCard(f)}
  box.innerHTML=h||'<p class="note">No fixtures in the next week for this filter.</p>'}
 ch.addEventListener('click',e=>{const b=e.target.closest('[data-lg]');if(!b)return;cur=b.dataset.lg;LS.set('mlLg',cur);chips();draw()});
 $('#mlQ').addEventListener('input',draw);chips();draw()})();

/* ---------- Rankings */
(()=>{const out=$('#rkOut');if(!out)return;
 const CATS=[['win','Most likely winners'],['upset','Upset chances (underdogs)'],['draw','Most likely draws'],
  ['o25','Over 2.5 goals'],['u25','Under 2.5 goals'],['o35','Over 3.5 goals'],['btts','Both teams to score'],['bttsn','BTTS - No'],
  ['cs','Clean sheets'],['wtn','Win to nil'],['goals','Most goals expected'],['corners','Corners over 9.5']];
 $('#rkCat').innerHTML=CATS.map(([k,l])=>`<option value="${k}">${l}</option>`).join('');
 const days=[...new Set(D.fixtures.map(f=>f.day))];
 const wkd=d=>WKD.has(d);
 $('#rkWhen').innerHTML='<option value="all">Next 7 days</option>'+(days.some(wkd)?'<option value="wkd">This weekend (Fri–Mon)</option>':'')+days.map(d=>`<option value="${d}">${d}</option>`).join('');
 $('#rkCat').value=LS.get('rkCat','win');$('#rkWhen').value=LS.get('rkWhen','all');if(!$('#rkWhen').value)$('#rkWhen').value='all';
 let lg=LS.get('rkLg','');const lgs=[...new Set(D.fixtures.map(f=>f.lg))];
 const chips=()=>{$('#rkLg').innerHTML=['',...lgs].map(k=>`<button class="chip ${k===lg?'on':''}" data-rlg="${k}">${k?esc(D.lgnames[k]||k):'All'}</button>`).join('')};
 const cache={};const mk=f=>cache[f.id]||(cache[f.id]=marketList(ctxFor(f)));
 function rows(cat,fx){const R=[];
  for(const f of fx){const m=mk(f),g=k=>(m.find(x=>x.k===k)||{}).p,H=nm(f.h),A=nm(f.a),sub=`${H} v ${A}`;
   const add=(key,title,p,extra)=>{if(p!=null&&!isNaN(p))R.push({f,key,title,sub,p,...(extra||{})})};
   if(cat==='win'||cat==='upset'){const ph=g('H'),pa=g('A');
    if(cat==='win'){add('H',H+' to win',ph);add('A',A+' to win',pa)}
    else{if(ph<pa)add('H',H+' to win',ph);else add('A',A+' to win',pa)}}
   else if(cat==='draw')add('D','Draw',g('D'));
   else if(cat==='o25')add('O2.5','Over 2.5',g('O2.5'));
   else if(cat==='u25')add('U2.5','Under 2.5',g('U2.5'));
   else if(cat==='o35')add('O3.5','Over 3.5',g('O3.5'));
   else if(cat==='btts')add('BTTS','Both teams score',g('BTTS'));
   else if(cat==='bttsn')add('BTTS_N','BTTS - No',g('BTTS_N'));
   else if(cat==='cs'){add('H_CS',H+' clean sheet',g('H_CS'));add('A_CS',A+' clean sheet',g('A_CS'))}
   else if(cat==='wtn'){add('H_WTN',H+' win to nil',g('H_WTN'));add('A_WTN',A+' win to nil',g('A_WTN'))}
   else if(cat==='corners'){if(f.ch&&f.ca)add('C_O9.5','Corners over 9.5',g('C_O9.5'),{note:`exp. ${(f.ch+f.ca).toFixed(1)}`})}
   else if(cat==='goals')add(null,`${(f.xh+f.xa).toFixed(2)} goals expected`,f.xh+f.xa,{val:true,note:`${f.xh.toFixed(1)}–${f.xa.toFixed(1)} · O2.5 ${pc(g('O2.5'))}`})}
  return R.sort((a,b)=>b.p-a.p).slice(0,25)}
 function draw(){const cat=$('#rkCat').value,w=$('#rkWhen').value;LS.set('rkCat',cat);LS.set('rkWhen',w);
  const fx=D.fixtures.filter(f=>!started(f)&&(!lg||f.lg===lg)&&(w==='all'||(w==='wkd'?wkd(f.day):f.day===w)));
  const R=rows(cat,fx);
  out.innerHTML=R.length?R.map((r,i)=>{const x=r.key?((r.f.px||{})[r.key]):null,e=x?r.p*x[0]-1:null,mv=r.key?mvTag(r.f.id,r.key,true):'';
   return`<div class="mrow" data-fx="${r.f.id}"${r.key?` data-mk="${r.key}"`:''} style="cursor:pointer"><span style="width:22px;color:var(--muted);font-weight:700">${i+1}</span>
   <span class="l"><b>${esc(r.title)}</b><br><span class="sub">${esc(r.sub)} · ${esc(r.f.day)} · ${esc(D.lgnames[r.f.lg]||r.f.lg)}${r.note?' · '+esc(r.note):''}</span>
   ${x?`<br><span class="sub">best ${x[0].toFixed(2)} ${esc(x[1]||'')} · <span class="${e>0?'pos':'neg'}">${(e>0?'+':'')+(100*e).toFixed(0)}%</span></span>`:''}${mv?' '+mv:''}</span>
   <span class="p">${r.val?r.p.toFixed(2):pc(r.p)}</span>${r.val?'':`<span class="o">${fo(r.p)}</span>`}</div>`}).join('')
   :'<p class="note">No fixtures in this window.</p>'}
 $('#rkLg').addEventListener('click',e=>{const b=e.target.closest('[data-rlg]');if(!b)return;lg=b.dataset.rlg;LS.set('rkLg',lg);chips();draw()});
 $('#rkCat').onchange=draw;$('#rkWhen').onchange=draw;chips();draw()})();

/* ---------- Accas (Bet365) */
(()=>{const out=$('#acOut');if(!out)return;
 const B=D.value.filter(v=>v.book==='b365'&&(v.market==='1X2'||v.market==='Over/Under')&&v.price>1);
 const P=v=>v.pb!=null?v.pb:v.p;
 const order=[...new Set(D.fixtures.map(f=>f.day))],days=[...new Set(B.map(v=>v.day))].sort((a,b)=>order.indexOf(a)-order.indexOf(b));
 const wkd=d=>WKD.has(d);
 $('#acN').innerHTML=[2,3,4,5,6,8,10].map(n=>`<option value="${n}">${n}-fold</option>`).join('');
 $('#acWhen').innerHTML='<option value="all">Next 7 days</option>'+(days.some(wkd)?'<option value="wkd">This weekend (Fri–Mon)</option>':'')+days.map(d=>`<option value="${d}">${d}</option>`).join('');
 const ids=['acN','acWhen','acMk','acRange','acBoost'],dflt={acN:'4',acWhen:days.some(wkd)?'wkd':'all',acMk:'all',acRange:'1.3-3',acBoost:''};
 for(const k of ids){$('#'+k).value=LS.get(k,dflt[k]);if($('#'+k).value===''&&k!=='acBoost')$('#'+k).value=dflt[k]}
 const STY=[['safe','Safest','the most likely leg in each match, most likely first'],
  ['bal','Balanced','legs at least 50% likely, best price against our probability first'],
  ['val','Value only','only legs where Bet365 beats our probability']];
 let built={};
 function pick(style,n,pool){const by={};for(const v of pool){const e=P(v)*v.price-1;
   if(style==='bal'&&P(v)<0.5)continue;if(style==='val'&&e<=0)continue;
   const sc=style==='safe'?P(v):e;if(!by[v.id]||sc>by[v.id].sc)by[v.id]={v,sc}}
  return Object.values(by).sort((a,b)=>b.sc-a.sc).slice(0,n).map(x=>x.v)}
 function draw(){for(const k of ids)LS.set(k,$('#'+k).value);
  const n=parseInt($('#acN').value),w=$('#acWhen').value,mk=$('#acMk').value,[lo,hi]=$('#acRange').value.split('-').map(Number),
   boost=Math.max(parseFloat($('#acBoost').value)||0,0)/100;
  const pool=B.filter(v=>(w==='all'||(w==='wkd'?wkd(v.day):v.day===w))&&(mk==='all'||(mk==='1x2'?v.market==='1X2':v.market==='Over/Under'))&&v.price>=lo&&v.price<=hi&&fxById(v.id)&&!started(fxById(v.id)));
  if(!pool.length){out.innerHTML='<div class="card"><p class="note">No Bet365 prices in this window yet - football-data.co.uk usually publishes them a day or two before each round.</p></div>';return}
  const seen=new Set();let h='';built={};
  for(const [st,title,how] of STY){const legs=pick(st,n,pool);const key=legs.map(v=>v.id+v.mkkey).sort().join();
   if(!legs.length){h+=`<div class="card"><h2>${title}</h2><p class="note">No legs qualify (${how}).</p></div>`;continue}
   if(seen.has(key)){h+=`<div class="card"><h2>${title}</h2><p class="note">Same legs as above.</p></div>`;continue}seen.add(key);built[st]=legs;
   const p=legs.reduce((a,v)=>a*P(v),1),o=legs.reduce((a,v)=>a*v.price,1),ret=1+(o-1)*(1+boost),e=p*ret-1,
    k=Math.min(Math.max(e/(ret-1),0)*0.25,0.02);
   h+=`<div class="card"><h2>${title} <span class="sub">${legs.length}-fold</span></h2><p class="note" style="margin-top:0">${how}${legs.length<n?` - only ${legs.length} qualify`:''}.</p>`+
    legs.map(v=>{const le=P(v)*v.price-1;return`<div class="mrow" data-fx="${v.id}" data-mk="${v.mkkey}" data-pr="${v.price}" style="cursor:pointer"><span class="l"><b>${esc(v.sel)}</b><br><span class="sub">${esc(v.match)} · ${esc(v.day)} · ${esc(D.lgnames[v.lg]||v.lg)}</span>
     <br><span class="sub">${pc(P(v))} · fair ${fo(P(v))} · <span class="${le>0?'pos':'neg'}">${(le>0?'+':'')+(100*le).toFixed(0)}%</span>${mvTag(v.id,v.mkkey,true)?' · '+mvTag(v.id,v.mkkey,true):''}</span></span>
     <span class="p">${v.price.toFixed(2)}</span></div>`}).join('')+
    `<div class="kpi"><div class="mk"><span>Bet365 odds</span><b>${o.toFixed(2)}</b></div><div class="mk"><span>Chance</span><b>${pc(p)}</b></div>
     <div class="mk"><span>Value${boost?' (boosted)':''}</span><b class="${e>0?'pos':'neg'}">${(e>0?'+':'')+(100*e).toFixed(0)}%</b></div></div>
     <p class="note">Fair odds ${fo(p)}. ${e>0?`Quarter-Kelly stake <b>${(100*k).toFixed(1)}%</b>${gbp(k)} (capped at 2% for accas).`:`Expected to return ${(100*(1+e)).toFixed(0)}p per £1 staked${boost?'':' - a Bet365 acca boost, if offered, narrows the gap'}. Fun-money stakes only.`}</p>
     <div class="fbar"><button class="b" data-actrack="${st}">Track at ${o.toFixed(2)}</button><button class="b ghost" data-acslip="${st}">Open in builder</button></div></div>`}
  out.innerHTML=h}
 out.addEventListener('click',e=>{const t=e.target.closest('[data-actrack]'),s=e.target.closest('[data-acslip]');if(!t&&!s)return;e.stopPropagation();
  const legs=built[(t||s).dataset[t?'actrack':'acslip']];if(!legs)return;
  if(s){const cur=LS.get('slip',[]);for(const v of legs)if(!cur.some(x=>x.id===v.id&&x.mk===v.mkkey))cur.push({id:v.id,mk:v.mkkey});
   LS.set('slip',cur);show('builder');return}
  const boost=Math.max(parseFloat($('#acBoost').value)||0,0)/100,o0=legs.reduce((a,v)=>a*v.price,1),o=+(1+(o0-1)*(1+boost)).toFixed(2),
   stake=bankroll()?Math.max(+(Math.min(Math.max((legs.reduce((a,v)=>a*P(v),1)*o-1)/(o-1),0)*0.25,0.02)*bankroll()).toFixed(2),1):1;
  const b=loadBets();b.push({legs:legs.map(v=>({id:v.id,mk:v.mkkey,label:v.sel,match:v.match,day:v.day})),label:legs.length+'-fold acca (Bet365)',day:legs[0].day,
   match:legs.map(v=>v.match).join(', '),p:legs.reduce((a,v)=>a*P(v),1),odds:o,stake,at:new Date().toISOString()});saveBets(b);show('mybets')},true);
 ids.forEach(k=>$('#'+k).addEventListener('input',draw));draw()})();

/* ---------- Match detail / calculator */
const mx={L:$('#mxL'),F:$('#mxF'),H:$('#mxH'),A:$('#mxA'),XH:$('#mxXH'),XA:$('#mxXA'),M:$('#mxMk'),P:$('#mxP')};
let MK=[],CUR=null,GRP=LS.get('mdGrp','Result');
function lamb(L,h,a){const r=D.ratings[L];if(!r)return[1.3,1.1];const th=r.teams[h]||[-0.15,0.15],ta=r.teams[a]||[-0.15,0.15];
 return[Math.exp(r.mu+r.ha+th[0]+ta[1]),Math.exp(r.mu+ta[0]+th[1])]}
function fillTeams(L,h,a){const ts=Object.keys((D.ratings[L]||{teams:{}}).teams).sort((x,y)=>nm(x).localeCompare(nm(y)));
 const o=ts.map(t=>`<option value="${t}">${esc(nm(t))}</option>`).join('');mx.H.innerHTML=o;mx.A.innerHTML=o;mx.H.value=h||ts[0];mx.A.value=a||ts[1]}
function fillFixtures(){const L=mx.L.value;mx.F.innerHTML='<option value="">- any two teams -</option>'+D.fixtures.filter(f=>!L||f.lg===L).map(f=>`<option value="${f.id}">${esc(f.day)} · ${esc(nm(f.h))} v ${esc(nm(f.a))}</option>`).join('')}
function setXG(){const[lh,la]=lamb(mx.L.value,mx.H.value,mx.A.value);mx.XH.value=lh.toFixed(2);mx.XA.value=la.toFixed(2);mx.F.value='';render()}
function openFixture(id,mk,pr){const f=fxById(id);if(!f)return;mx.L.value=f.lg;fillFixtures();fillTeams(f.lg,f.h,f.a);mx.F.value=id;
 mx.XH.value=f.xh.toFixed(2);mx.XA.value=f.xa.toFixed(2);render();if(mk){mx.M.value=mk;const b=pr?parseFloat(pr):((f.b365||{})[mk]||((f.px||{})[mk]||[])[0]);mx.P.value=b?b.toFixed(2):'';
  const m=MK.find(x=>x.k===mk);if(m&&m.g!==GRP){GRP=m.g;drawList()}}price();show('mxsec')}
function curCtx(){const f=fxById(mx.F.value);const lh=parseFloat(mx.XH.value)||0.05,la=parseFloat(mx.XA.value)||0.05;
 if(f)return[f,ctxFor(f,lh,la)];const L=mx.L.value;return[null,{lh,la,rho:(D.ratings[L]||{}).rho||-0.05,h1:(D.h1||{})[L],hn:nm(mx.H.value),an:nm(mx.A.value)}]}
function render(){const[f,c]=curCtx();CUR=f;MK=marketList(c);const g=k=>MK.find(x=>x.k===k).p;
 const h=f?f.h:mx.H.value,a=f?f.a:mx.A.value;
 $('#mdHero').innerHTML=`<div class="sub" style="text-align:center;margin-bottom:8px">${esc(D.lgnames[mx.L.value]||'')}${f?' · '+esc(f.day)+(f.ko?' '+esc(f.ko):''):''}</div>
  <div class="hero"><div class="t">${badge(h,'badge')}${esc(nm(h))}<div>${formPills(h)}</div></div><div class="vs">xG<br><b class="big">${c.lh.toFixed(1)}–${c.la.toFixed(1)}</b></div>
  <div class="t">${badge(a,'badge')}${esc(nm(a))}<div>${formPills(a)}</div></div></div>${probBar(g('H'),g('D'),g('A'))}
  <div class="hero sub"><span>${pc(g('H'))}</span><span>Draw ${pc(g('D'))}</span><span>${pc(g('A'))}</span></div>`;
 $('#mxNews').innerHTML=f&&(f.nh||f.na)?'Team news already in these xG: '+esc([f.nh,f.na].filter(Boolean).join(' · ')):(f&&f.ref?'':'');
 const groups=[...new Set(MK.map(m=>m.g))];if(!groups.includes(GRP))GRP='Result';
 $('#mdGroups').innerHTML=groups.map(x=>`<button class="chip ${x===GRP?'on':''}" data-grp="${x}">${x}</button>`).join('');drawList();
 const cur=mx.M.value;mx.M.innerHTML=MK.map(m=>`<option value="${m.k}">${esc(m.l)}</option>`).join('');if(cur&&MK.find(m=>m.k===cur))mx.M.value=cur;price()}
function canBuild(m){return !(m.g==='Handicap'&&!m.f)}
function drawList(){const slip=LS.get('slip',[]),fid=CUR?CUR.id:'';$$('#mdGroups .chip').forEach(b=>b.classList.toggle('on',b.dataset.grp===GRP));
 const PX=(CUR&&CUR.px)||{};
 let h=MK.filter(m=>m.g===GRP).map(m=>{const x=PX[m.k],e=x?m.p*x[0]-1:null;return`<div class="mrow"><span class="l">${esc(m.l)}${x?`<br><span class="sub">best ${x[0].toFixed(2)} ${esc(x[1]||'')} · <span class="${e>0?'pos':'neg'}">${(e>0?'+':'')+(100*e).toFixed(0)}%</span></span>`:''}${fid&&mvTag(fid,m.k)?'<br>'+mvTag(fid,m.k):''}</span><span class="p">${pc(m.p)}</span><span class="o">${fo(m.p)}</span>
  ${fid?(canBuild(m)?`<button class="add ${slip.some(s=>s.id===fid&&s.mk===m.k)?'in':''}" data-add="${m.k}" data-fid="${fid}" aria-label="add to builder">+</button>`:'<span style="width:34px"></span>'):''}</div>`}).join('');
 if(GRP==='Scores'){const M=MK.M;let g='<div class="tw"><table class="sg"><thead><tr><th></th>'+[0,1,2,3,4,5].map(j=>`<th>${j}</th>`).join('')+'</tr></thead><tbody>';
  for(let i=0;i<=5;i++){g+=`<tr><th>${i}</th>`;for(let j=0;j<=5;j++)g+=`<td>${(100*M[i][j]).toFixed(1)}</td>`;g+='</tr>'}h=g+'</tbody></table></div><p class="note">Rows = home goals, columns = away goals (%).</p>'+h}
 $('#mdList').innerHTML='<div class="mrow sub"><span class="l">Market</span><span class="p">Prob.</span><span class="o">Fair</span>'+(fid?'<span style="width:34px"></span>':'')+'</div>'+h+
  (GRP==='Corners'?'<p class="note">Corners: team corner rates vs league average, negative binomial (checked out-of-sample this season).</p>':'')+
  (GRP==='Handicap'?'<p class="note">Whole lines (0, ±1, ±2) refund your stake on that exact margin; quarter lines (±0.25, ±0.75...) split it across the two neighbouring lines, so you can half-win or half-lose. Prob. is the win chance with refunds taken out, so fair odds = 1 ÷ Prob. Only ±0.5 / ±1.5 / ±2.5 lines can go in the builder.</p>':'')+
  (GRP==='Halves'?`<p class="note">Halves: ${pc((D.h1||{})[mx.L.value]||0.44)} of goals in this league come before half-time.</p>`:'')}
$('#mdGroups')&&$('#mdGroups').addEventListener('click',e=>{const b=e.target.closest('[data-grp]');if(!b)return;GRP=b.dataset.grp;LS.set('mdGrp',GRP);drawList()});
function price(){const m=MK.find(x=>x.k===mx.M.value);const o=parseFloat(mx.P.value);const out=$('#mxEdge');
 if(!m){out.textContent='';return}if(!(o>1)){out.innerHTML=`Model ${pc(m.p)} · fair odds <b>${fo(m.p)}</b> - type the bookmaker's price`;return}
 const e=m.p*o-1,k=Math.min(Math.max((m.p*o-1)/(o-1),0)*0.25,0.05);
 out.innerHTML=`Model ${pc(m.p)} · fair ${fo(m.p)} · edge <span class="${e>0?'pos':'neg'} big">${(e>0?'+':'')+(100*e).toFixed(1)}%</span><br>`+(e>0?`quarter-Kelly stake <b>${(100*k).toFixed(1)}%</b> of bankroll${gbp(k)}`:'no bet at this price');
 if(e>0&&bankroll()&&!mx.stakeTouched)$('#mxStake').value=(k*bankroll()).toFixed(2)}
if(mx.L){mx.L.innerHTML=Object.keys(D.ratings).map(k=>`<option value="${k}">${esc(D.lgnames[k]||k)}</option>`).join('');
 mx.L.onchange=()=>{fillFixtures();fillTeams(mx.L.value);setXG()};mx.F.onchange=()=>mx.F.value?openFixture(mx.F.value):setXG();
 mx.H.onchange=setXG;mx.A.onchange=setXG;mx.XH.oninput=render;mx.XA.oninput=render;mx.M.onchange=price;mx.P.oninput=price;
 const first=D.fixtures.find(f=>f.h===D.fav||f.a===D.fav)||D.fixtures[0];
 if(first){mx.L.value=first.lg;fillFixtures();fillTeams(first.lg,first.h,first.a);mx.F.value=first.id;mx.XH.value=first.xh.toFixed(2);mx.XA.value=first.xa.toFixed(2);render()}
 else{fillFixtures();fillTeams(mx.L.value);setXG()}}

/* ---------- Value */
function renderValue(){const box=$('#vbox');if(!box)return;const adj=($('#vMode')||{}).value!=='raw';
 const P=v=>adj&&v.pb!=null?v.pb:v.p, E=v=>P(v)*v.price-1, S=v=>Math.min(Math.max((P(v)*v.price-1)/(v.price-1),0)*0.25,0.05);
 const me=parseFloat($('#vMin').value)/100||0,bk=$('#vBook').value,mk=$('#vMk').value,lg=($('#vLg').value||''),q=($('#vQ').value||'').toLowerCase(),mx_=parseFloat($('#vMax').value)||99;
 const rows=D.value.filter(v=>v.book===bk&&E(v)>=me&&v.price<=mx_&&(!mk||v.market===mk)&&(!lg||v.lg===lg)&&(!q||(v.match+' '+v.sel).toLowerCase().includes(q))).sort((a,b)=>E(b)-E(a));
 $('#vCount').textContent=rows.length+' selection'+(rows.length==1?'':'s');
 box.innerHTML=rows.length?rows.map(v=>`<div class="fx" data-fx="${v.id}" data-mk="${v.mkkey}" data-pr="${v.price}"><div class="meta"><span>${esc(D.lgnames[v.lg]||v.lg)} · ${esc(v.day)}</span><span class="${E(v)>0?'pos':'neg'}">${(E(v)>0?'+':'')+(100*E(v)).toFixed(1)}% edge</span></div>
  <div class="tm"><span class="nm">${esc(v.sel)} <span class="sub">· ${esc(v.match)}</span></span><span class="p">${v.price.toFixed(2)}<br><span class="sub">${esc(v.bk||'')}</span></span></div>
  <div class="foot"><span>Model <b>${pc(P(v))}</b></span><span>Market <b>${v.mp!=null?pc(v.mp):'-'}</b></span><span>Fair <b>${fo(P(v))}</b></span><span>Stake <b>${(100*S(v)).toFixed(1)}%${gbp(S(v))}</b></span>${mvTag(v.id,v.mkkey)?`<span>${mvTag(v.id,v.mkkey,true)}</span>`:''}${v.news?`<span>🩹 ${esc(v.news)}</span>`:''}</div></div>`).join('')
  :(()=>{const other=bk==='b365'?D.value.filter(v=>v.book==='best'&&E(v)>=me&&v.price<=mx_&&(!mk||v.market===mk)&&(!lg||v.lg===lg)).length:0;
    return `<p class="note">${!D.value.length?'No bookmaker prices for the coming fixtures yet. Use the fair odds below and type a price into a match.':
     other?`Nothing clears ${Math.round(me*100)}% at Bet365, but <b>${other}</b> selection${other==1?' does':'s do'} at other UK bookmakers.`:'No selections match these filters - lower the minimum edge.'}</p>`+
     (other?'<button class="b ghost" id="vSwitch">Show best UK prices</button>':'')})();
 const sw=$('#vSwitch');if(sw)sw.onclick=()=>{$('#vBook').value='best';renderValue()}}
$$('#vMin,#vBook,#vMode,#vMk,#vLg,#vQ,#vMax').forEach(c=>c&&c.addEventListener('input',renderValue));renderValue();

/* ---------- Bet builder (slip) */
function toggleSlip(fid,mk){const s=LS.get('slip',[]);const i=s.findIndex(x=>x.id===fid&&x.mk===mk);if(i>=0)s.splice(i,1);else s.push({id:fid,mk});LS.set('slip',s);slipBadge()}
function slipBadge(){let b=$('#slipbar');const n=LS.get('slip',[]).length;if(!b){b=document.createElement('div');b.id='slipbar';b.className='slipbar';b.dataset.go='builder';document.body.appendChild(b)}
 b.textContent=`Builder · ${n} leg${n==1?'':'s'}`;b.classList.toggle('hide',!n)}
function slipProb(legs){/* legs: [{id,mk}] -> {p, parts} */ const by={};for(const l of legs)(by[l.id]=by[l.id]||[]).push(l.mk);let p=1;const parts=[];
 for(const id in by){const f=fxById(id);if(!f){parts.push({id,miss:true});continue}const m=marketList(ctxFor(f));const sel=by[id].map(k=>m.find(x=>x.k===k)).filter(Boolean);
  const goal=sel.filter(x=>x.f),other=sel.filter(x=>!x.f);let pg=goal.length?sumM(m.M,(i,j)=>goal.every(x=>x.f(i,j))):1;
  const pind=goal.reduce((a,x)=>a*x.p,1);let po=other.reduce((a,x)=>a*x.p,1);p*=pg*po;parts.push({f,sel,p:pg*po,naive:pind*po})}
 return{p,parts}}
function drawSlip(){const box=$('#blOut');if(!box)return;const legs=LS.get('slip',[]);slipBadge();
 if(!legs.length){box.innerHTML='<div class="card"><p class="note">Your builder is empty. Open a match and tap <b>+</b> next to any market.</p></div>';return}
 const r=slipProb(legs);let h='';let i=0;
 for(const pt of r.parts){if(pt.miss){h+=`<div class="card"><p class="note">A fixture in your builder has started or dropped out of the next 7 days.</p></div>`;continue}
  h+=`<div class="card"><div class="meta sub">${esc(D.lgnames[pt.f.lg]||pt.f.lg)} · ${esc(pt.f.day)}</div><h3>${esc(nm(pt.f.h))} v ${esc(nm(pt.f.a))}</h3>`+
  pt.sel.map(m=>{const idx=legs.findIndex(l=>l.id===pt.f.id&&l.mk===m.k);return`<div class="mrow"><span class="l">${esc(m.l)}</span><span class="p">${pc(m.p)}</span><button class="add" data-sdel="${idx}">✕</button></div>`}).join('')+
  (pt.sel.length>1?`<p class="note">Together: <b>${pc(pt.p)}</b> (fair ${fo(pt.p)})${Math.abs(pt.p-pt.naive)>0.005?` - simply multiplying would say ${pc(pt.naive)}`:''}</p>`:'')+'</div>'}
 h+=`<div class="card"><h2>Combined</h2><div class="kpi"><div class="mk"><span>Probability</span><b>${pc(r.p)}</b></div><div class="mk"><span>Fair odds</span><b>${fo(r.p)}</b></div></div>
  <div class="form"><label>Bookmaker odds<input id="blOdds" type="number" step="0.01" placeholder="e.g. 6.50"></label><label>Stake<input id="blStake" type="number" value="5"></label></div>
  <p id="blEdge"></p><div class="fbar"><button class="b" id="blTrack">Track this bet</button><button class="b ghost" id="blClear">Clear</button></div></div>`;
 box.innerHTML=h;const upd=()=>{const o=parseFloat($('#blOdds').value);const e=r.p*o-1;const k=o>1?Math.min(Math.max((r.p*o-1)/(o-1),0)*0.25,0.05):0;
  $('#blEdge').innerHTML=o>1?`Edge <span class="${e>0?'pos':'neg'} big">${(e>0?'+':'')+(100*e).toFixed(1)}%</span>`+(e>0?`<br>quarter-Kelly stake <b>${(100*k).toFixed(1)}%</b>${gbp(k)}`:''):'';
  if(e>0&&bankroll())$('#blStake').value=(k*bankroll()).toFixed(2)};
 $('#blOdds').oninput=upd;$('#blClear').onclick=()=>{LS.set('slip',[]);drawSlip()};
 $('#blTrack').onclick=()=>{const o=parseFloat($('#blOdds').value);if(!(o>1)){$('#blEdge').textContent='Type the bookmaker odds first';return}
  const legsFull=[];for(const pt of r.parts)if(!pt.miss)for(const m of pt.sel)legsFull.push({id:pt.f.id,mk:m.k,label:m.l,match:nm(pt.f.h)+' v '+nm(pt.f.a),day:pt.f.day});
  const b=loadBets();b.push({legs:legsFull,label:legsFull.length+'-leg builder',day:legsFull[0].day,match:[...new Set(legsFull.map(l=>l.match))].join(', '),p:r.p,odds:o,stake:parseFloat($('#blStake').value)||1,at:new Date().toISOString()});
  saveBets(b);LS.set('slip',[]);show('mybets')}}

/* ---------- My bets + closing-line value */
function loadBets(){return LS.get('footy-bets',[])}function saveBets(b){LS.set('footy-bets',b)}
let _DUMMY=null;
function settleLeg(id,mk){const r=(D.results||{})[id];if(!r)return undefined;
 if(mk.startsWith('CS_')){const [i,j]=mk.slice(3).split('-').map(Number);return r[0]==i&&r[1]==j}
 _DUMMY=_DUMMY||marketList({lh:1.4,la:1.2,rho:0,hn:'',an:'',ch:5,ca:4});const m=_DUMMY.find(x=>x.k===mk);if(!m)return undefined;
 const v=m.s(r);return v==null?null:v}
function settle(b){if(b.res)return b;const legs=b.legs||[{id:b.id,mk:b.mk}];let all=true,anyVoid=false;
 if(!b.legs){const v=settleLeg(b.id,b.mk);if(v===undefined)return b;const r=(D.results||{})[b.id];const sc=r?r[0]+'-'+r[1]:'';
  return{...b,res:v===null?'void':v==='hw'?'half-won':v==='hl'?'half-lost':v?'won':'lost',score:sc}}
 for(const l of legs){const v=settleLeg(l.id,l.mk);if(v===undefined)return b;if(v===null){anyVoid=true;continue}if(!v){const r=(D.results||{})[l.id];return{...b,res:'lost',score:r?r[0]+'-'+r[1]:''}}}
 const r=(D.results||{})[legs[0].id];return{...b,res:anyVoid&&legs.length==1?'void':'won',score:legs.length==1&&r?r[0]+'-'+r[1]:''}}
function clvOf(b){if(b.legs)return null;const c=((D.closing||{})[b.id]||{})[b.mk];return c?b.odds/c-1:null}
function drawBets(){const list=$('#btList');if(!list)return;let bets=loadBets().map(settle);saveBets(bets);
 const pl=b=>b.res==='won'?b.stake*(b.odds-1):b.res==='half-won'?b.stake*(b.odds-1)/2:b.res==='lost'?-b.stake:b.res==='half-lost'?-b.stake/2:0;
 const st=bets.filter(b=>b.res&&b.res!=='void');
 const staked=st.reduce((a,b)=>a+b.stake,0),profit=st.reduce((a,b)=>a+pl(b),0),exp=bets.reduce((a,b)=>a+b.stake*(b.p*b.odds-1),0);
 const cl=bets.map(clvOf).filter(x=>x!=null),avgC=cl.length?cl.reduce((a,b)=>a+b,0)/cl.length:null;
 const card=(l,v,s)=>`<div class="mk"><span>${l}</span><b>${v}</b><span>${s||''}</span></div>`;
 $('#btSum').innerHTML=card('Profit',(profit>=0?'+':'')+profit.toFixed(2),`${st.length} settled · ${bets.filter(b=>!b.res).length} open`)+
  card('ROI',staked?((profit>=0?'+':'')+(100*profit/staked).toFixed(1)+'%'):'-',`${st.filter(b=>b.res==='won'||b.res==='half-won').length}/${st.length} won`)+
  card('Avg CLV',avgC==null?'-':((avgC>=0?'+':'')+(100*avgC).toFixed(1)+'%'),cl.length?`${cl.filter(x=>x>0).length}/${cl.length} beat the close`:'after kick-off')+
  card('Expected',(exp>=0?'+':'')+exp.toFixed(2),'from model edges');
 list.innerHTML=bets.length?bets.map((b,i)=>({b,i})).reverse().map(({b,i})=>{const c=clvOf(b);return`<div class="fx"><div class="meta"><span>${esc(b.day||'')} · ${esc(b.match||'')}</span>
  <span class="${/won/.test(b.res||'')?'pos':/lost/.test(b.res||'')?'neg':''}">${b.res?(b.res+(b.score?' '+b.score:'')):'open'}</span></div>
  <div class="tm"><span class="nm">${esc(b.label)}</span><span class="p">${b.odds.toFixed(2)}</span><a class="go" href="#" data-del="${i}" style="margin-left:8px">✕</a></div>
  ${b.legs?`<div class="sub">${b.legs.map(l=>esc(l.label)+' ('+esc(l.match)+')').join(' · ')}</div>`:''}
  <div class="foot"><span>Stake <b>${b.stake}</b></span><span>Edge <b>${(100*(b.p*b.odds-1)).toFixed(0)}%</b></span>${c!=null?`<span>CLV <b class="${c>0?'pos':'neg'}">${(c>0?'+':'')+(100*c).toFixed(1)}%</b></span>`:''}</div></div>`}).join('')
  :'<div class="card"><p class="note">No bets yet - open a match, type the odds and tap "Track this bet", or build a multi in the Builder.</p></div>'}
(()=>{if(!$('#btExport'))return;const io=$('#btIO');
 $('#btExport').onclick=()=>{io.classList.remove('hide');io.value=JSON.stringify(loadBets());io.select();try{navigator.clipboard.writeText(io.value)}catch(e){}};
 $('#btImport').onclick=()=>{if(io.classList.contains('hide')){io.classList.remove('hide');io.value='';io.placeholder='Paste exported bets here, then tap Import again';return}
  try{const b=JSON.parse(io.value);if(Array.isArray(b)){saveBets(b);drawBets();io.classList.add('hide')}}catch(e){alert('That doesn\'t look like exported bets')}};
 $('#btClear').onclick=()=>{saveBets(loadBets().filter(b=>!b.res));drawBets()}})();
(()=>{const t=$('#mxTrack');if(!t)return;t.onclick=()=>{const m=MK.find(x=>x.k===mx.M.value),o=parseFloat(mx.P.value),s=parseFloat($('#mxStake').value)||1;
  if(!m||!(o>1)){$('#mxTracked').textContent='Type the odds first';return}if(!CUR){$('#mxTracked').textContent='Pick a fixture to track a bet';return}
  const b=loadBets();b.push({id:CUR.id,day:CUR.day,match:nm(CUR.h)+' v '+nm(CUR.a),mk:m.k,label:m.l,p:m.p,odds:o,stake:s,at:new Date().toISOString()});
  saveBets(b);$('#mxTracked').textContent='✓ saved to My bets'};
 $('#mxSlip').onclick=()=>{if(!CUR){$('#mxTracked').textContent='Pick a fixture first';return}const mm=MK.find(x=>x.k===mx.M.value);if(mm&&!canBuild(mm)){$('#mxTracked').textContent='Lines that can refund (whole/quarter handicaps) can\'t go in the builder';return}
  toggleSlip(CUR.id,mx.M.value);drawList();$('#mxTracked').textContent='✓ builder updated'}})();

/* ---------- Today */
function drawToday(){const box=$('#tdOut');if(!box)return;let h='';const fav=D.fav;
 const nowD=new Date();h+=`<p class="sub" style="margin:4px 2px 0">${nowD.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}</p>`;
 if(fav&&D.teams&&D.teams[fav]){const up=(D.upcoming||{})[fav]||[];const f=up.length?fxById(up[0][4]):null;
  h+=`<div class="card"><div class="tm" style="display:flex;align-items:center;gap:10px">${badge(fav)}<h2 style="margin:0;flex:1">${esc(nm(fav))}</h2><span>${formPills(fav)}</span></div>`;
  if(f){const [ph,pd,pa,po,pb]=pHDA(f);h+=`<div class="fx" data-fx="${f.id}" style="box-shadow:none"><div class="meta"><span>${esc(D.lgnames[f.lg]||f.lg)}</span><span>${esc(f.day)}${f.ko?' · '+esc(f.ko):''}</span></div>
   <div class="tm">${badge(f.h)}<span class="nm">${esc(nm(f.h))}</span><span class="p">${pc(ph)}</span></div><div class="tm">${badge(f.a)}<span class="nm">${esc(nm(f.a))}</span><span class="p">${pc(pa)}</span></div>
   ${probBar(ph,pd,pa)}<div class="foot"><span>Draw <b>${pc(pd)}</b></span><span>O2.5 <b>${pc(po)}</b></span><span>BTTS <b>${pc(pb)}</b></span></div>
   ${(f.nh||f.na)?`<p class="note" style="margin:6px 0 0">🩹 ${esc([f.nh,f.na].filter(Boolean).join(' · '))}</p>`:''}</div>`}
  else if(up.length)h+=`<p>Next: ${esc(up[0][0])} ${up[0][3]=='H'?'v':'@'} ${esc(nm(up[0][2]))}</p>`;
  if(up.length>1)h+=`<p class="note">Then ${up.slice(1,4).map(u=>`${esc(u[0])} ${u[3]=='H'?'v':'@'} ${esc(nm(u[2]))}`).join(' · ')}</p>`;h+='</div>'}
 const F=D.fpl;if(F){const dl=F.deadline?new Date(F.deadline):null;let left='';if(dl){const ms=dl-nowD;if(ms>0){const d=Math.floor(ms/864e5),hh=Math.floor(ms%864e5/36e5);left=d?`${d}d ${hh}h`:`${hh}h ${Math.floor(ms%36e5/6e4)}m`}}
  h+=`<div class="card" data-go="fpl" style="cursor:pointer"><h2>FPL · GW${F.gw}${left?` <span class="sub">deadline in ${left}</span>`:''}</h2><div class="kpi">
   <div class="mk"><span>Captain pick</span><b style="font-size:17px">${esc(F.captain||'-')}</b><span>vice ${esc(F.vice||'-')}</span></div>
   <div class="mk"><span>Your XI</span><b>${F.now_pts.toFixed(1)}</b><span>best ${F.best_pts.toFixed(1)}</span></div>
   ${F.move?`<div class="mk"><span>Best transfer</span><b style="font-size:15px">${esc(F.move)}</b><span>${esc(F.move_gain)}</span></div>`:''}</div>
   ${F.changes&&F.changes.length?`<p class="note">Line-up: ${esc(F.changes)}</p>`:''}${F.flagged&&F.flagged.length?`<p class="note">⚠ ${esc(F.flagged.join(' · '))}</p>`:''}</div>`}
 const adj=v=>v.pb!=null?v.pb:v.p;const short=(D.value||[]).map(v=>({...v,e:adj(v)*v.price-1})).filter(v=>v.e>=0.03).sort((a,b)=>b.e-a.e)
  .filter((v,i,a)=>a.findIndex(x=>x.id===v.id&&x.mkkey===v.mkkey)===i).slice(0,4);
 h+=`<div class="card"><h2>Shortlist <span class="sub">market-adjusted</span></h2>`+(short.length?short.map(v=>`<div class="mrow" data-fx="${v.id}" data-mk="${v.mkkey}" data-pr="${v.price}" style="cursor:pointer"><span class="l">${esc(v.sel)}<br><span class="sub">${esc(v.match)} · ${esc(v.day)} · ${esc(v.book==='b365'?'Bet365':(v.bk||''))}</span></span><span class="p">${v.price.toFixed(2)}</span><span class="o pos">+${(100*v.e).toFixed(0)}%</span></div>`).join('')
  :`<p class="note">${(D.value||[]).length?'Nothing clears a 3% market-adjusted edge right now.':'No bookmaker prices for the next games yet.'}</p>`)+`<p style="margin:6px 0 0"><a class="go" href="#" data-go="value">All value ›</a></p></div>`;
 const bets=loadBets().map(settle),open=bets.filter(b=>!b.res);const st=bets.filter(b=>b.res&&b.res!=='void');const pr=st.reduce((a,b)=>a+(b.res==='won'?b.stake*(b.odds-1):b.res==='half-won'?b.stake*(b.odds-1)/2:b.res==='half-lost'?-b.stake/2:-b.stake),0);
 if(bets.length)h+=`<div class="card" data-go="mybets" style="cursor:pointer"><h2>My bets</h2><div class="kpi"><div class="mk"><span>Open</span><b>${open.length}</b></div><div class="mk"><span>Profit</span><b class="${pr>=0?'pos':'neg'}">${(pr>=0?'+':'')+pr.toFixed(2)}</b></div></div></div>`;
 const big=D.fixtures.filter(f=>['E0','UCL','UEL','SP1','I1','D1','F1'].includes(f.lg)).slice(0,6);
 if(big.length)h+='<h2>Coming up</h2>'+big.map(fxCard).join('')+'<p><a class="go" href="#" data-go="matches">All matches ›</a></p>';
 h+=`<footer>Updated ${esc(D.stamp||'')} · probabilities, not certainties<br>Bet only what you can afford to lose · BeGambleAware.org · 0808 8020 133</footer>`;
 box.innerHTML=h}
/* ---------- bankroll + price movers */
(()=>{const b=$('#bkroll');if(b){if(bankroll())b.value=bankroll();b.oninput=()=>{LS.set('bankroll',parseFloat(b.value)||0);renderValue()}}
 const st=$('#mxStake');if(st)st.addEventListener('input',()=>{mx.stakeTouched=true});
 const box=$('#mvOut');if(!box)return;const lab=(f,k)=>({H:nm(f.h),D:'Draw',A:nm(f.a)}[k]||(k[0]=='O'&&!isNaN(k[1])?'Over '+k.slice(1):k[0]=='U'&&!isNaN(k[1])?'Under '+k.slice(1):k.startsWith('AHA')?nm(f.a)+' '+k.slice(3):k.startsWith('AH')?nm(f.h)+' '+k.slice(2):k));
 const rows=[];for(const id in (D.moves||{})){const f=fxById(id);if(!f)continue;for(const k in D.moves[id]){const m=mvOf(id,k);if(m&&Math.abs(m.dp)>=0.02)rows.push({f,k,m})}}
 rows.sort((a,b)=>Math.abs(b.m.dp)-Math.abs(a.m.dp));
 box.innerHTML=rows.length?rows.slice(0,20).map(({f,k,m})=>`<div class="mrow" data-fx="${f.id}" data-mk="${k}" style="cursor:pointer"><span class="l">${esc(lab(f,k))}<br><span class="sub">${esc(nm(f.h))} v ${esc(nm(f.a))} · ${esc(f.day)}</span></span>
  <span class="o" style="width:auto;text-align:right">${mvTag(f.id,k)}</span></div>`).join('')
  :'<p class="note">No big moves yet - movement shows once prices have been seen on at least two runs.</p>'})();
/* ---------- layout helpers: fold long explanations and big filter sets (DESIGN.md) */
$$('section').forEach(sec=>{const notes=[];for(const el of [...sec.children]){if(el.matches('.seg,.back,h2'))continue;
  if(el.matches('p.note')&&!el.id){notes.push(el);continue}break}
 const long=notes.filter(n=>n.textContent.length>90);if(!long.length)return;
 const d=document.createElement('details');d.className='info';d.innerHTML='<summary>How this works</summary>';long[0].before(d);long.forEach(n=>d.appendChild(n))});
$$('.collapse').forEach(f=>{f.classList.remove('collapse');if(f.classList.contains('hide'))return;
 const d=document.createElement('details');d.className='filters';d.innerHTML='<summary>Filters <span class="sub"></span></summary>';f.before(d);d.appendChild(f);
 const sum=()=>{d.querySelector('summary .sub').textContent=$$('label',f).map(l=>{const c=l.querySelector('select,input');if(!c)return'';
   const lab=(l.firstChild.textContent||'').trim(),v=c.tagName==='SELECT'?(c.options[c.selectedIndex]||{}).text:c.value;
   return !v||v==='All'?'':c.tagName==='SELECT'?v.replace(/ \(.*\)$/,''):lab+' '+v}).filter(Boolean).join(' · ')};
 f.addEventListener('input',sum);f.addEventListener('change',sum);sum()});
/* ---------- light / dark */
(()=>{const b=$('#thm');if(!b)return;const I={sun:'<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
 moon:'<svg class="ico" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>'};
 const set=t=>{document.documentElement.dataset.theme=t;LS.set('theme',t);b.innerHTML=t==='light'?I.moon:I.sun;
  b.setAttribute('aria-label',t==='light'?'Switch to dark':'Switch to light');const m=$('meta[name=theme-color]');if(m)m.content=t==='light'?'#f3f4f6':'#0b0d10'};
 set(document.documentElement.dataset.theme||'dark');b.onclick=()=>set(document.documentElement.dataset.theme==='light'?'dark':'light')})();
slipBadge();
show(LS.get('tab','today'),false);if(!document.querySelector('section.on'))show('today',false);
"""


def page(title: str, head_extra: str, sections: dict[str, str], data_json: str, extra_js: str, stamp: str,
         blurbs: dict[str, str]) -> str:
    order = list(SECTIONS)
    present = [s for s in order if s in sections]
    body = "".join(section_shell(s, sections[s]) for s in present)
    body += section_shell("more", more_menu(present, blurbs))
    tabs = "".join(f'<button data-tab="{t}">{icon(t)}{lab}</button>' for t, lab in TABS)
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>{html.escape(title)}</title>
<meta name="apple-mobile-web-app-capable" content="yes">{head_extra}
<script>try{{var t=JSON.parse(localStorage.getItem('theme'));if(t)document.documentElement.dataset.theme=t}}catch(e){{}}</script>
<style>{CSS}</style></head><body>
<div class="top"><div class="row"><h1>{html.escape(title)}</h1><span class="upd">{html.escape(stamp)}</span>
<button class="theme" id="thm" aria-label="Switch light/dark">{icon("sun")}</button></div></div>
<main>{body}</main><nav class="tabbar">{tabs}</nav>
<script type="application/json" id="footy-data">{data_json}</script>
<script>{JS}{extra_js}</script></body></html>"""
