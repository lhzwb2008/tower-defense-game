// Fresh browser per device. Fulfil every request locally, without sending SDK or player data.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
const shots = 'shots/mobile-start';
fs.mkdirSync(shots, { recursive:true });
const sdk = `window.CrazyGames = { SDK: {
  environment:'local', init:async () => events.push('init'),
  data:{ getItem:k=>localStorage.getItem('cg.'+k), setItem:(k,v)=>localStorage.setItem('cg.'+k,v) },
  user:{ systemInfo:{device:{type:'mobile'},locale:'en-US'} },
  game:{ settings:{muteAudio:false}, addSettingsChangeListener() {},
    loadingStart:()=>events.push('loading'), loadingStop:()=>events.push('loaded'),
    gameplayStart:()=>events.push('start'), gameplayStop:()=>events.push('stop') }
} };`;
const errors = [];
async function check(width, height, lang, action, mode='normal') {
  const label = [width,height,lang,action,mode].join('-');
  const ctx = await browser.createBrowserContext();
  const p = await ctx.newPage();
  try {
    const web = mode === 'web', late = mode === 'late', blocked = mode === 'blocked';
    const html = fs.readFileSync((web ? '' : 'platforms/crazygames/') + 'dist/index.html');
    p.setDefaultTimeout(10000);
    p.setDefaultNavigationTimeout(30000);
    p.on('pageerror',e=>errors.push([label,e.message]));
    await p.setUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
    await p.setViewport({width,height,hasTouch:true,isMobile:true,deviceScaleFactor:1});
    await p.evaluateOnNewDocument(()=>{
      window.events = [];
      Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined});
      Object.defineProperty(Element.prototype,'webkitRequestFullscreen',{value:undefined});
    });
    let release;
    const hold = new Promise(resolve=>{release=resolve;});
    await p.setRequestInterception(true);
    p.on('request',async r=>{
      try {
        const u=r.url();
        if (/^(blob|data):/.test(u)) return await r.continue();
        if (r.isNavigationRequest()) return await r.respond({status:200,contentType:'text/html; charset=utf-8',body:html});
        if (u.startsWith('https://sdk.crazygames.com/') && !blocked) {
          if (late) await hold;
          return await r.respond({status:200,contentType:'text/javascript',body:sdk});
        }
        await r.abort();
      } catch (e) { if (!p.isClosed()) errors.push([label,e.message]); }
    });
    const wait = fn => p.waitForFunction(fn,{timeout:15000});
    const goto = p.goto('https://game.test/?lang='+lang,{waitUntil:'domcontentloaded',timeout:30000}).catch(e=>errors.push([label,e.message]));
    if (!late) await goto;
    await wait(()=>window.__ready);
    await sleep(330);
    const shot = name => p.screenshot({path: shots+'/'+label+'-'+name+'.png'});
    const centre = async sel => {
      const result = await p.$eval(sel, el=>{
        const r=el.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;
        const hit=document.elementFromPoint(x,y);
        if (r.width < 5 || r.height < 5 || r.left < -1 || r.top < -1 || r.right > innerWidth+1 || r.bottom > innerHeight+1 ||
          !el.contains(hit)) return {x,y,w:r.width,h:r.height,hit:hit?.outerHTML?.slice(0,80)};
      });
      assert(!result,sel+' not reachable '+JSON.stringify(result));
    };
    const tap = async sel=>{ await centre(sel); await p.tap(sel); };
    const events = ()=>p.evaluate(()=>window.events);
    const marks = ()=>p.evaluate(()=>Object.fromEntries(performance.getEntriesByType('mark').map(m=>[m.name,Math.round(m.startTime)])));
    await shot('ready');
    assert((await marks())['game:interactive'] < 20000,'mobile cold launch under 20s');
    assert.equal(await p.evaluate(()=>!!__app.playing),false);
    const reporting = !web && !blocked;
    const base = reporting ? ['init','loading','loaded'] : [];
    if (late) {
      assert((await marks())['game:sdk-timeout'] >= 5900);
      assert.deepEqual(await events(),[]);
      release();
      await goto;
      await wait(()=>events.includes('loaded'));
      assert.deepEqual(await events(),base);
      assert(await p.evaluate(()=>!!performance.getEntriesByName('game:menu').length));
      console.log('PASS',label,'timeout opens menu and late SDK receives loading once');
      return;
    }
    if (blocked) assert('game:sdk-blocked' in await marks());
    assert.deepEqual(await events(),base);
    const arrow='.hud .marker', card='.hud .first-card', hint='.hud .hint';
    for (const sel of [arrow,card,hint,'.hud [data-a=first-menu]','.hud [data-a=pause]','.hud [data-a=mute]']) await centre(sel);
    assert(await p.evaluate(()=>__app.game.opening && !__app.game.sim.wave && !__app.game.sim.stats.built && !document.querySelector('.hud .call').offsetWidth));
    if (action==='menu') {
      await tap('.hud [data-a=first-menu]');
      await wait(()=>__app.ui.screen?.classList.contains('menu'));
      await sleep(380);
      assert.deepEqual(await events(),base);
      await shot('nav');
      console.log('PASS',label,'menu is not gameplay');
      return;
    }
    if (action==='pause') {
      await tap('.hud [data-a=mute]');
      await tap('.hud [data-a=pause]');
      await wait(()=>__app.paused);
      await sleep(430);
      await tap('[data-a=resume]');
      await wait(()=>!__app.paused);
      await sleep(300);
      assert.deepEqual(await events(),base);
    }
    if (action==='rotate') {
      await p.setViewport({width:height,height:width,hasTouch:true,isMobile:true});
      await sleep(450);
      await shot('rotated');
    }
    const gold=await p.evaluate(()=>__app.game.sim.gold);
    await tap(action==='card'?card:action==='hint'?hint:arrow);
    await wait(()=>__app.game?.sim.stats.built===1);
    assert(await p.evaluate(()=>!!__app.game.sim.pads.find(p=>p.id==='a')?.tower));
    assert.equal(await p.evaluate(()=>__app.game.sim.gold),gold-60);
    await wait(()=>__app.game.sim.wave===1);
    assert('game:first-wave' in await marks());
    assert.deepEqual(await events(),reporting ? [...base,'start'] : []);
    const m = await marks();
    assert(m['game:interactive'] <= m['game:play']);
    assert(m['game:play'] <= m['game:first-tower']);
    await shot('played');
    if (width === 390 && mode === 'normal') {
      assert(await p.evaluate(()=>document.querySelector('[data-r=cmsg]').textContent.includes('20 more gold')));
      await wait(()=>__app.ui.buildTarget?.id==='b' && document.querySelector('.hud .first-card').offsetWidth);
      await shot('second');
      await tap(card);
      await wait(()=>__app.game.sim.stats.built===2);
      assert(await p.evaluate(()=>!!__app.game.sim.pads.find(p=>p.id==='b')?.tower));
      assert.deepEqual(await events(),[...base,'start']);
      await shot('both');
    }
    await p.reload({waitUntil:'domcontentloaded'});
    await wait(()=>window.__ready);
    assert(await p.evaluate(()=>!!performance.getEntriesByName('game:menu').length),'returning player gets menu');
    assert.deepEqual(await events(),base);
    console.log('PASS',label,'interactive',m['game:interactive'],'ms, effect after command',m['game:first-tower']-m['game:play'],'ms');
  } catch(e) {
    errors.push([label,e.message,e.stack?.split('\n').find(l=>l.includes('e2e-mobile.mjs'))]);
    console.error('FAIL',label,e.message);
    await p.screenshot({path:shots+'/'+label+'-error.png'}).catch(()=>{});
  } finally { await ctx.close(); }
}
try {
  for (const args of [
    [390,844,'en','card'], [320,568,'zh','pause'], [568,320,'en','hint'],
    [844,390,'zh','arrow','web'], [768,1024,'en','rotate'], [375,667,'zh','menu','web'],
    [360,780,'en','card','blocked'], [390,844,'zh','timeout','late'],
  ]) await check(...args);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
