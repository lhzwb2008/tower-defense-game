// Exercise actual inputs on the self-contained build. The first story wave runs its
// normal simulation. Outcome fixtures isolate UI, awards and recovery from combat balance.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
});
const url = 'file://' + path.resolve('dist/index.html');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const dir = process.env.SHOT_DIR || 'shots/return';
fs.mkdirSync(dir, { recursive: true });
const dims = [[390,844], [568,320], [1280,720], [320,568], [844,390], [768,1024]];
async function visit(w, h, i) {
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage();
  const errs = [], touch = w < 1100, lang = i === 4 ? 'zh' : 'en';
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  if (touch) await p.setUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch });
  await p.evaluateOnNewDocument(() => {
    const Original = Date;
    window.testDay = 0;
    window.Date = class extends Original {
      constructor(...args) { super(...(args.length ? args : [2026, 11, 21 + window.testDay, 12])); }
    };
  });
  const wait = f => p.waitForFunction(f, { timeout: 18000 });
  const ready = async () => {
    await wait(() => window.__ready);
    if (await p.$('.hud [data-a="first-menu"]:not(.hidden)')) await p.tap('[data-a="first-menu"]');
    await wait(() => __app.ui.screen?.classList.contains('menu'));
    await sleep(720);
  };
  const click = async selector => {
    await p.waitForSelector(selector, { visible: true, timeout: 8000 });
    if (touch) await p.tap(selector); else await p.click(selector);
  };
  const action = async a => {
    await sleep(340);
    await click(`.scr.in [data-a=${a}]`);
  };
  const shot = async name => {
    await sleep(420);
    const info = await p.evaluate(() => {
      const s = document.querySelector('.scr.in');
      const panel = s?.querySelector('.panel') || s;
      const bad = [];
      if (panel && panel.scrollWidth > panel.clientWidth + 2) bad.push('panel width');
      for (const b of s?.querySelectorAll('button, .logo') || []) {
        const r = b.getBoundingClientRect();
        if (r.width && (r.top < -1 || r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) bad.push(b.dataset.a || b.className);
      }
      if (!s && !document.querySelector('.hud.hidden')) {
        const boxes = ['.tl', '.tr', '.wave', '.call', '.marker', '.hint', '.card'].map(k => [k,document.querySelector('.hud ' + k)?.getBoundingClientRect()]).filter(([,r]) => r?.width);
        for (const [a,x] of boxes) for (const [b,y] of boxes) if (a < b && x.left < y.right && x.right > y.left && x.top < y.bottom && x.bottom > y.top) bad.push(a + '/' + b);
      }
      return { bad, fatal: document.querySelector('#fatal')?.innerText, state: s?.className, errors: window.__errors };
    });
    await p.screenshot({ path: path.join(dir, `${w}-${name}.jpg`), type: 'jpeg', quality: 85 });
    assert(!info.fatal && !info.errors.length && !info.bad.length, `${w} ${name} ${JSON.stringify(info)}`);
  };
  const result = async win => {
    await p.evaluate(win => {
      const s = __app.game.sim;
      if (!win) s.lives = 0;
      s.phase = win ? 'won' : 'lost';
      s.result = { win, stars: win ? 3 : 0 };
    }, win);
    await p.waitForSelector('.scr.in.result');
  };
  try {
    await p.goto(url + '?season=xmas&lang=' + lang);
    await ready();
    await shot('menu');
    await action('daily');
    await p.waitForSelector('.expedition.in');
    await shot('daily');
    assert.equal(await p.evaluate(() => document.querySelectorAll('.expedition.in .stamps i').length), 7);
    assert(await p.evaluate(() => !!document.querySelector('.expedition.in img.pt')?.naturalWidth));
    await action('start-daily');
    await wait(() => __app.game.L.daily && __app.game.state === 'play');
    await shot('raid');
    const raid = await p.evaluate(() => {
      const g = __app.game;
      return { waves: g.sim.waves, id: g.L.daily.id, day: g.L.daily.day, lives: g.sim.lives, hero: g.sim.perks };
    });
    assert.equal(raid.waves, 3);
    assert.equal(raid.lives, 12);
    assert.deepEqual(raid.hero, {});
    if (i === 0 || i === 1) {
      await click('.hud .marker:not(.hidden)');
      await wait(() => !!__app.game.sim.pads[0].tower);
      await shot('raid-second');
      await click('.hud .marker:not(.hidden)');
      await wait(() => !!__app.game.sim.pads[1].tower);
      assert.equal(await p.evaluate(() => __app.game.sim.stats.built), 2);
    }
    await click('.hud [data-a=call]');
    await wait(() => __app.game.sim.wave === 1);
    await result(true);
    await shot('won');
    assert.deepEqual(await p.evaluate(() => [__app.save.freeStars(), __app.save.d.unlocked, __app.save.storyStars(), __app.save.runFor(), __app.save.d.daily.length]), [2, 1, 0, null, 1]);
    await action('perks');
    await click('.scr.in [data-p=gold]');
    await action('back');
    assert.equal(await p.evaluate(() => __app.save.freeStars()), 0);
    await action('story');
    await wait(() => __app.game.L.tutorial && !__app.game.demo);
    assert.equal(await p.evaluate(() => __app.game.sim.gold), 180, '120 base + 40 perk + 20 today');
    await p.waitForSelector('.hud .marker:not(.hidden)');
    await sleep(600);
    await shot('tutorial');
    const t = Date.now();
    await click('.hud .marker:not(.hidden)');
    await wait(() => __app.game.walk || __app.game.sim.builder.dwell > 0);
    await wait(() => __app.game.sim.pads[0].tower);
    console.log('PASS', w, 'arrow to first build (s)', ((Date.now()-t)/1000).toFixed(1));
    await wait(() => __app.game.sim.phase === 'wave');
    await p.evaluate(() => { __app.game.speed = 6; });
    await wait(() => !!__app.save.runFor());
    const cp = await p.evaluate(() => __app.save.runFor());
    assert(cp.pads[0].tower && cp.wave === 1 && cp.lives > 0);
    await p.reload();
    await ready();
    await shot('saved');
    assert.equal(await p.evaluate(() => __app.save.runFor().gold), cp.gold);
    assert(await p.evaluate(() => !!document.querySelector('.menu .daily-lead.cleared')));
    await action('play');
    await wait(() => __app.game.waiting);
    await shot('resumed');
    await sleep(800);
    assert.deepEqual(await p.evaluate(() => {
      const g = __app.game, s = g.sim;
      return [s.wave, s.lives, s.gold, s.time, s.prepT, g.towers.views.size, g.waiting, !!__app.playing];
    }), [1, cp.lives, cp.gold, cp.time, cp.prep, 1, true, false]);
    await click('.hud [data-a=call]');
    await wait(() => __app.game.sim.wave === 2 && __app.playing);
    await result(false);
    await shot('lost');
    if (touch) await action('retry'); else await p.keyboard.press('Enter');
    await wait(() => __app.game.waiting);
    await click('.hud [data-a=call]');
    await wait(() => __app.game.sim.wave === 2);
    await result(true);
    await sleep(950);
    await shot('story-win');
    assert.deepEqual(await p.evaluate(() => [__app.save.runFor(), __app.save.freeStars(), __app.save.storyStars(), __app.save.d.unlocked]), [null, 3, 3, 2]);
    await action('quit');
    await action('daily');
    await p.waitForSelector('.expedition.in');
    await shot('daily-done');
    await p.evaluate(() => window.testDay++);
    await wait(() => __app.ui.screen?.day === __app.save.d.daily[0].day + 1);
    await shot('tomorrow');
    assert.equal(await p.evaluate(() => document.querySelectorAll('.expedition.in .stamps i.lit').length), 1);
    await action('start-daily');
    await wait(() => __app.game.L.daily);
    assert.deepEqual(await p.evaluate(() => [__app.game.L.daily.day, __app.game.sim.perks]), [raid.day + 1, {}]);
    await result(true);
    assert.equal(await p.evaluate(() => __app.save.freeStars()), 4);
    await action('restart');
    await wait(() => __app.game.L.daily && !__app.game.over);
    await result(true);
    assert.equal(await p.evaluate(() => __app.save.freeStars()), 4, 'no duplicate reward');
    assert.deepEqual(errs, []);
    console.log('PASS', w, h, 'daily, perks, story, reload, retry, win, rollover and repeat');
  } catch (error) {
    await p.screenshot({ path: path.join(dir, `${w}-error.jpg`) });
    console.error('FAIL', w, errs.slice(0, 3), await p.evaluate(() => ({ state: window.__app?.game?.state, fatal: document.querySelector('#fatal')?.textContent, screen: document.querySelector('.scr.in')?.innerText.slice(0, 180) })));
    throw error;
  } finally { await ctx.close(); }
}
let failures = 0;
try {
  for (const [i,[w,h]] of dims.entries()) {
    if (process.env.WIDTHS && !process.env.WIDTHS.split(',').includes(String(w))) continue;
    try { await visit(w,h,i); } catch (e) { console.error(e.stack); failures++; }
  }
} finally { await browser.close(); }
if (failures) process.exitCode = 1;
else console.log('ALL PASSED');
