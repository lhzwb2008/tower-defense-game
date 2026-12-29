// This is the last parser-inserted script. The portal tag has defer, so its
// download overlaps the splash and we subscribe before it can execute.
import { platform } from './platform.js';
import { mark } from './milestones.js';

const tag = document.getElementById('portal-sdk');
const splash = document.getElementById('boot');
const zh = (new URLSearchParams(location.search).get('lang') || navigator.language || 'en').startsWith('zh');
document.documentElement.lang = zh ? 'zh-CN' : 'en';
splash.querySelectorAll('[data-zh]').forEach(el => { if (zh) el.textContent = el.dataset.zh; });
mark('shell');

async function launch() {
  const script = tag ? new Promise(resolve => {
    tag.addEventListener('load', () => { mark('sdk-loaded'); resolve(); }, { once:true });
    tag.addEventListener('error', () => { mark('sdk-blocked'); resolve(); }, { once:true });
  }) : Promise.resolve();
  const init = script.then(() => platform.init()).catch(() => ({}));
  // One deadline covers download, SDK init and cloud storage. A late SDK may
  // receive lifecycle events, but can't replace a live session's progress.
  let timer;
  const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(null), 6000); });
  const info = await Promise.race([init, timeout]);
  clearTimeout(timer);
  mark(info === null ? 'sdk-timeout' : 'platform-ready');
  // esbuild inlines this import. In particular GamePix sees no game or save
  // initialization before its SDK has installed its storage hooks.
  const game = await import('./main.js');
  await game.start(info || {}, info === null);
  mark('interactive');
  await init;
  platform.loadingFinished();
  if (info === null && window.__app?.playing) platform.gameplayStart();
}

launch().catch(error => {
  mark('failed');
  console.error('[boot]', error);
  const message = document.createElement('div');
  message.id = 'fatal';
  message.setAttribute('role', 'alert');
  message.textContent = zh ? '暂时无法启动，请重试。' : 'Could not start the game. Please try again.';
  const retry = document.createElement('button');
  retry.textContent = zh ? '重新加载' : 'Reload';
  retry.onclick = () => location.reload();
  message.append(retry);
  splash.classList.add('done');
  document.getElementById('app').append(message);
});
