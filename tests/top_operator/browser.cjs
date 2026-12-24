// Plays Top Operator in a real browser. Usage: node browser.cjs <page url> <scenario>. Prints one line of JSON.
const { chromium } = require('playwright');
const [, , URL_, SCENE] = process.argv, BAD = /undefined|NaN|\bnull\b|\[object|Infinity/;
const KEY = 'top-operator:save';

(async () => {
  const b = await chromium.launch(), errs = [], out = { errs, wide: [], words: [] };
  const open = async (o = {}, init) => {
    const x = await b.newContext({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce', ...o }), p = await x.newPage(); p.setDefaultTimeout(12000);
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.clock.install(); if (init) await p.addInitScript(init);
    await p.goto(URL_); return p;
  };
  const hit = async (p, sel) => { await (typeof sel === 'string' ? p.locator(sel) : sel).click(); await p.clock.runFor(400); };   // a tap, then a breath
  const start = async (p, tier, club) => { await p.click(`[data-a=tier][data-v="${tier}"]`); await p.click(`[data-a=club][data-v="${club}"]`); await hit(p, '[data-a=begin]'); await hit(p, '[data-a=ready]'); };
  const tab = (p, t) => p.click(`#tabs [data-v=${t}]`);
  const check = async (p, where) => {
    const r = await p.evaluate(() => ({ w: document.documentElement.scrollWidth - innerWidth, t: document.body.innerText }));
    if (r.w > 0) out.wide.push(where);
    const m = r.t.match(BAD); if (m) out.words.push(`${where}: ${r.t.slice(Math.max(0, m.index - 60), m.index + 40)}`);
  };
  const left = p => p.locator('.memo[data-open]').count();
  const answer = async (p, which) => {
    for (let k = 0; k < 40 && await left(p); k++) {                  // a tap can fall inside the double-tap guard, so keep going
      const o = p.locator('.memo[data-open]').first().locator('.opt > button:first-child:not(:disabled)'), n = await o.count();
      await o.nth(which(k, n)).click(); await p.clock.runFor(400);
    }
  };
  const sackHim = async p => {                                       // every screen has to cope with nobody in charge
    await tab(p, 'club'); await hit(p, '[data-a=ask][data-v=sack]'); await hit(p, '[data-a=sack]'); await check(p, 'no manager');
    for (const t of ['squad', 'market']) { await tab(p, t); await check(p, `${t}, no manager`); await p.locator('.row').first().click(); await check(p, `${t} file, no manager`); await p.click('#sheet .x'); }
    await tab(p, 'league'); await tab(p, 'club'); await check(p, 'club, no manager'); await tab(p, 'desk'); out.sacked = await p.locator('.memo[data-open] h3').first().textContent();
  };
  const look = async (p, where) => {                                 // every tab, and both sides of the squad screen
    for (const t of ['squad', 'market', 'league', 'club', 'desk']) {
      await tab(p, t); await check(p, `${t} ${where}`);
      if (t === 'squad') { await hit(p, '[data-a=show][data-v=form]'); await check(p, `performance ${where}`); await hit(p, '[data-a=show][data-v=squad]'); }
    }
  };
  const season = async (p, which) => {
    const over = () => p.locator('[data-a=next], [data-a=job]').count(), seen = new Set();
    for (let s = 0; s < 30; s++) {
      const day = await p.locator('.date p').count() ? await p.textContent('.date p') : '';
      if (!seen.has(day)) { seen.add(day); await look(p, day); }
      if (await over()) break;
      if (day.startsWith('25 July') && !out.sacked && !await p.locator('.memo[data-open] h3', { hasText: /want your manager|had enough/ }).count()) await sackHim(p);
      await answer(p, which); await check(p, `answered ${day}`);
      await p.click('[data-a=advance]'); await p.clock.runFor(400);
      if (await over()) { await check(p, 'the end'); await look(p, 'at the end'); }
    }
    return p.textContent('h1');
  };

  if (SCENE === 'season-light' || SCENE === 'season-dark') {
    const dark = SCENE === 'season-dark', p = await open({ colorScheme: dark ? 'dark' : 'light' });
    await check(p, 'start'); await start(p, dark ? 5 : 1, dark ? 'wealdstone' : 'liverpool');
    out.end = await season(p, dark ? (k, n) => n - 1 : k => k % 2);
    const next = p.locator('[data-a=next]'); out.jobs = await p.locator('[data-a=job]').count();
    await hit(p, await next.count() ? next : p.locator('[data-a=job]').first());
    await check(p, 'next brief'); await hit(p, '[data-a=ready]'); await check(p, 'next desk'); out.cards = await left(p);
  }
  if (SCENE === 'resume') {
    const p = await open(); await start(p, 2, 'norwich'); const n = await left(p);
    await p.locator('.memo[data-open] .opt > button:first-child:not(:disabled)').last().click();
    const said = await p.locator('.memo.done h3').first().textContent();
    await p.reload();
    out.same = await p.locator('.memo.done h3').first().textContent() === said; out.n = [n, await left(p)];
    await p.evaluate(k => { window.stop(); const t = localStorage.getItem(k); localStorage.clear(); sessionStorage.t = t; }, KEY);
    const q = await p.context().newPage(); await q.goto(URL_); await q.evaluate(([k, t]) => { localStorage.clear(); localStorage.setItem('upstairs:save', t); }, [KEY, await p.evaluate(() => sessionStorage.t)]);
    await q.reload(); out.renamed = [await q.locator('.memo.done h3').first().textContent() === said, await q.evaluate(k => [!!localStorage.getItem(k), localStorage.getItem('upstairs:save')], KEY)];
  }
  if (SCENE === 'bad-save') {
    out.notes = [];
    for (const v of ['{"v":1,"half":', '{"v":0}', '{"v":1,"P":{"keys":["i"],"rows":[]},"C":{},"cards":[]}']) {
      const p = await open(); await p.evaluate(([k, t]) => localStorage.setItem(k, t), [KEY, v]); await p.reload();
      out.notes.push([await p.locator('.note').textContent(), await p.evaluate(() => localStorage.getItem('top-operator:unreadable')) === v]);
      await start(p, 2, 'norwich'); await p.reload(); out.after = await p.locator('.memo').count(); await p.context().close();
    }
  }
  if (SCENE === 'undrawable') {
    const p = await open(); await start(p, 2, 'norwich'); await p.clock.runFor(400);
    await p.evaluate(k => { const g = JSON.parse(localStorage.getItem(k)); g.cards[0].type = 'nonsense'; window.onpagehide = null; sessionStorage.bad = JSON.stringify(g); }, KEY);
    await p.evaluate(k => localStorage.setItem(k, sessionStorage.bad), KEY); await p.reload();
    out.note = await p.locator('.note').textContent(); await start(p, 2, 'norwich'); out.after = await p.locator('.memo').count();
  }
  if (SCENE === 'double-tap' || SCENE === 'double-tap-slow') {
    const p = await open(); if (SCENE === 'double-tap-slow') await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: 8 });
    await start(p, 2, 'norwich'); const n = await left(p);
    await p.locator('.memo[data-open] .opt > button:first-child:not(:disabled)').last().dblclick(); await p.clock.runFor(400);
    out.answered = await p.locator('.memo.done').count(); out.was = n;
    await answer(p, (k, c) => c - 1); const [, , y] = [0, 0, await p.textContent('.date p')];
    await p.locator('[data-a=advance]').dblclick(); await p.clock.runFor(400);
    out.dates = [y, await p.textContent('.date p')]; out.untouched = await p.locator('.memo.done').count();
  }
  if (SCENE === 'no-storage') {
    const p = await open({}, "Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });");
    await start(p, 3, 'reading'); await p.clock.runFor(400); await tab(p, 'club'); await tab(p, 'desk');
    out.note = await p.locator('.note').textContent(); await answer(p, (k, c) => c - 1); await p.click('[data-a=advance]'); out.h = await p.textContent('h1');
  }
  if (SCENE === 'performance') {
    const p = await open(); await start(p, 2, 'norwich'); await tab(p, 'squad'); await hit(p, '[data-a=show][data-v=form]');
    out.before = await p.locator('main .empty').textContent(); await tab(p, 'desk');
    for (let i = 0; i < 4; i++) { await answer(p, (k, c) => c - 1); await hit(p, '[data-a=advance]'); }
    await hit(p, '[data-a=perf]'); await check(p, 'performance');
    out.said = await p.locator('main .why li').count(); out.months = await p.locator('.months tbody tr').count(); out.units = await p.locator('.unit').count();
    out.chart = await p.locator('svg.place').getAttribute('aria-label');
    const box = await p.locator('svg.place').boundingBox(); await p.mouse.move(box.x + 32 * box.width / 340, box.y + 20); out.first = await p.textContent('#placeat');
    const marks = async () => (await p.locator('.row .mark b').allTextContents()).map(Number).filter(x => !Number.isNaN(x));
    out.marks = await marks(); await hit(p, '[data-a=rank][data-v=form]'); out.latest = await marks(); await hit(p, '[data-a=rank][data-v=goals]'); out.top = await p.locator('.row .sub').first().textContent();
    await hit(p, p.locator('.row').first()); await check(p, 'file'); out.file = await p.locator('#sheet dl').first().innerText();
    await p.reload(); await tab(p, 'squad'); await hit(p, '[data-a=show][data-v=form]'); out.again = await marks();
  }
  if (SCENE === 'managers') {
    const p = await open(); await start(p, 2, 'norwich'); await tab(p, 'club'); await hit(p, 'main [data-a=who]'); await check(p, 'his file'); out.mine = await p.locator('#sheet [data-a=swap], #sheet [data-a=hire]').count(); await p.click('#sheet .x');
    await hit(p, '[data-a=page][data-v=history]'); await check(p, 'empty history'); await hit(p, '[data-a=page][data-v=club]');
    await hit(p, 'main [data-a=bosses]'); await check(p, 'managers'); out.found = await p.locator('#found .row').count(); out.old = await p.locator('main p [data-a=who]').first().textContent();
    for (const [a, v] of [['mby', 'rec'], ['mby', 'fit'], ['mstyle', '2'], ['mstyle', '2'], ['mtoggle', 'free'], ['mby', 'fee']]) { await hit(p, `[data-a=${a}][data-v="${v}"]`); await check(p, `managers ${a} ${v}`); }
    const name = await p.locator('#found .row b').first().textContent(); await p.fill('#mq', name); out.searched = [name, await p.locator('#found .row b').first().textContent()];
    await hit(p, p.locator('#found .row').first()); await check(p, 'a manager'); await hit(p, '#sheet [data-a=swap]'); await check(p, 'replace him'); await p.locator('#sheet [data-a=hire]').dblclick(); await p.clock.runFor(400);
    out.said = await p.locator('#sheet .say.big').textContent(); await check(p, 'hired'); await p.click('#sheet .btn'); await tab(p, 'club'); out.boss = await p.locator('main section:nth-of-type(2) b').first().textContent();
    await hit(p, '[data-a=ask][data-v=sack]'); await hit(p, '[data-a=sack]'); await hit(p, p.locator('.memo .peek').first()); await check(p, 'candidate'); await p.click('#sheet .x');
    await hit(p, '.memo [data-a=bosses]'); await hit(p, p.locator('#found .row').first()); await hit(p, '#sheet [data-a=hire]'); await p.click('#sheet .btn'); await tab(p, 'desk'); out.hire = await p.locator('.memo.done h3').first().textContent();
    for (let i = 0; i < 4; i++) { await answer(p, (k, c) => c - 1); await hit(p, '[data-a=advance]'); }
    await tab(p, 'club'); await check(p, 'gauge'); out.gauge = await p.locator('.overs').innerText(); await tab(p, 'league'); await check(p, 'league'); out.league = await p.locator('.two-up').count();
    await hit(p, p.locator('.two-up').first()); await check(p, 'their manager'); out.rows = await p.locator('#sheet tbody tr').count(); await p.click('#sheet .x');
    await tab(p, 'club'); await hit(p, '[data-a=page][data-v=history]'); await check(p, 'history'); out.bosses = await p.locator('main tbody tr').count(); out.players = await p.locator('main .row').count();
    for (const v of ['g', 'a', 'avg']) { await hit(p, `[data-a=pby][data-v=${v}]`); await check(p, `history by ${v}`); } await hit(p, '[data-a=pby][data-v=n]');
    await hit(p, p.locator('main .row').first()); await check(p, 'player history'); out.seasons = await p.locator('#sheet tbody tr').count(); await p.click('#sheet .x');
    await p.reload(); await tab(p, 'club'); await hit(p, '[data-a=page][data-v=history]'); out.kept = await p.locator('main .row').count() === out.players;
  }
  if (SCENE === 'buy') {
    const p = await open(); await start(p, 1, 'arsenal'); await tab(p, 'squad');
    const n = async () => { await tab(p, 'squad'); return parseInt(await p.textContent('.date p'), 10); }, was = await n();
    await tab(p, 'market'); await p.click('[data-a=sort][data-v=later]');
    for (let i = 0; i < 20; i++) {
      await p.locator('#found .row').nth(i).click();
      const go = p.locator('[data-a=go][data-v=bid]');
      if (await go.count()) {
        await hit(p, go); await p.$eval('#slide', e => { e.value = 100; e.dispatchEvent(new Event('input', { bubbles: true })); });
        if (await p.locator('#bidbtn').isEnabled()) { await hit(p, '#bidbtn'); await check(p, 'terms'); const s = p.locator('[data-a=sign]'); if (await s.count() && await s.isEnabled()) { await hit(p, s); out.said = await p.locator('#sheet .say.big').textContent(); await p.click('#sheet .btn'); break; } }
      }
      await p.click('#sheet .x');
    }
    out.squad = [was, await n()]; await p.locator('.row').first().click();
    await p.click('[data-a=go][data-v=offers]'); await check(p, 'offers'); await p.keyboard.press('Escape'); out.closed = !await p.evaluate(() => document.getElementById('sheet').open);
  }
  console.log(JSON.stringify(out)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
