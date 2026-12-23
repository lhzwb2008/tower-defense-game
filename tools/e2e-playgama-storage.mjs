// Network smoke test. Load the shipped archive on loopback with the public
// Bridge, without a publisher session or live ads. A second, game-free page
// must see the writes. Reading back within the first page can mask a lost save.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const zip = resolve(process.argv[2] || 'platforms/playgama/release/cloudhold-playgama.zip');
const root = 'platforms/playgama/dist/';
const bridgeUrl = 'https://bridge.playgama.com/v2/stable/playgama-bridge.js';
function extract(name) {
  const body = execFileSync('unzip', ['-p',zip,name], {maxBuffer:4*1024*1024});
  assert(body.equals(readFileSync(root+name)),name+' does not match this build');
  return body;
}
const game = extract('index.html'), config = extract('playgama-bridge-config.json');
const server = createServer((req,res) => {
  const mime = type => res.writeHead(200, {'Content-Type':type,'Cache-Control':'no-store'});
  if (req.url === '/') return mime('text/html; charset=utf-8').end(game);
  if (req.url === '/sdk') return mime('text/html').end('<script src="'+bridgeUrl+'"></script>');
  if (req.url === '/playgama-bridge-config.json') return mime('application/json').end(config);
  res.writeHead(404).end();
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const base = 'http://127.0.0.1:'+server.address().port+'/';
let browser;
try {
  browser = await puppeteer.launch({
    executablePath:process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless:true,timeout:90000, args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage(), errors = [];
  await page.setViewport({width:960,height:540});
  await page.setRequestInterception(true);
  page.on('request', req => {
    const u = req.url();
    if (u === bridgeUrl || u.startsWith(base) || /^(data|blob):/.test(u)) return req.continue();
    return req.abort();
  });
  page.on('pageerror',e => errors.push(e.message));
  await page.evaluateOnNewDocument(() => {
    window.originalGet = Storage.prototype.getItem;
    window.originalSet = Storage.prototype.setItem;
  });
  const visit = async () => {
    await page.goto(base,{timeout:60000});
    await page.waitForFunction(()=>window.__ready && window.bridge?.storage,{timeout:45000});
    assert(await page.evaluate(()=>originalGet===Storage.prototype.getItem && originalSet===Storage.prototype.setItem));
  };
  await visit();
  await page.evaluate(() => {
    const save = __app.save;
    save.settings.muted = true;
    save.finishDaily(20810,3,125);
  });
  await page.waitForFunction(async () => {
    const [a,b] = await bridge.storage.get(['builders-stand.v1','cloudhold.device']);
    return a && b;
  },{timeout:10000,polling:250});
  await page.goto(base+'sdk',{timeout:60000});
  const data = await page.evaluate(async () => {
    await bridge.initialize();
    const result = await bridge.storage.get(['builders-stand.v1','cloudhold.device']);
    return result.map(v=>typeof v==='string'?JSON.parse(v):v);
  });
  assert.equal(data[0]?.daily?.find(r=>r.day===20810)?.lives,3);
  assert.equal(data[1]?.settings?.muted,true);
  await visit();
  assert.deepEqual(await page.evaluate(()=>[__app.save.dailyBest(20810)?.lives,__app.save.settings.muted]),[3,true]);
  assert.deepEqual(errors,[]);
  console.log('PASS Cloudhold Playgama ZIP, stock Bridge, independent read and cold restore');
} finally {
  await browser?.close();
  server.close();
}
