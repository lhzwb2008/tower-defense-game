// DOM UI: menus, level select, perks, settings, pause, results and the in-game HUD.
import { ICON, AFFIX_ICON, BUFF_ICON } from './icons.js';
import { TOWERS, ENEMIES, TOWER_ORDER, BUILD_DWELL, REPAIR_DWELL, AFFIXES, BUFFS } from '../core/defs.js';
import { LEVELS } from '../core/levels.js';
import { DIFFS, DIFF_ORDER, nextChallenge } from '../core/difficulty.js';
import { nameError, hasProgress, NAME_MAX } from '../core/progress.js';
import { PERKS, PERK_COST } from '../save.js';

const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const SYNC_TXT = { ok: '已保存到云端', saving: '正在保存…', offline: '暂时连不上服务器，联网后会自动保存', off: '' };
const fmt = (n) => (n >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(Math.floor(n)));
const stars = (n, total = 3) => Array.from({ length: total }, (_, i) => `<i class="st ${i < n ? 'on' : ''}">${ICON.star}</i>`).join('');
// launched from the home screen: already fullscreen and there is nothing to toggle. (display-mode: fullscreen)
// can't be used for this, Chrome also matches it while the Fullscreen API is active.
const appMode = () => navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches);
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

// what each level introduces (for cards and intro)
export function levelNews(L, prevLevels) {
  const seenE = new Set(), seenT = new Set();
  for (const P of prevLevels) { for (const w of P.waves) for (const g of w.groups) seenE.add(g.e); for (const p of P.pads) seenT.add(p.t); }
  const ne = new Set(), nt = new Set();
  for (const w of L.waves) for (const g of w.groups) if (!seenE.has(g.e)) ne.add(g.e);
  for (const p of L.pads) if (!seenT.has(p.t)) nt.add(p.t);
  return { enemies: [...ne], towers: [...nt] };
}

export class UI {
  constructor(root, app) {
    this.root = root;
    this.app = app;
    this.portraits = { enemy: {}, tower: {} };
    this.layer = h('div', 'screens');
    this.hudEl = h('div', 'hud hidden');
    this.fxEl = h('div', 'floats');
    this.toastEl = h('div', 'toasts');
    this.bannerEl = h('div', 'banner');
    root.append(this.hudEl, this.fxEl, this.layer, this.toastEl, this.bannerEl);
    this.stick = h('div', 'stick', '<i></i>');
    root.append(this.stick);
    this.floatPool = [];
    for (let i = 0; i < 28; i++) { const f = h('div', 'float'); this.fxEl.append(f); this.floatPool.push({ el: f, t: 0 }); }
    this.floatI = 0;
    this.screen = null;
    this.buildHud();
    root.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) app.sound('click'); });
    window.addEventListener('keydown', (e) => this.key(e), true);
  }

  // Keyboard shortcuts of the screen on top (el.keys = { Enter: fn, KeyR: fn, ... }, used by the result screen)
  // and Enter to skip a level intro. Runs in the capture phase, so a key used here never reaches the game's
  // own hotkeys (Escape would otherwise pause).
  key(e) {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    const t = e.target instanceof Element ? e.target : null;
    if (t && t.closest('input, textarea, select')) return;
    const code = e.code === 'NumpadEnter' ? 'Enter' : e.code;
    // a button focused with Tab presses itself
    if ((code === 'Enter' || code === 'Space') && t && t.closest('button') && this.screen && this.screen.contains(t)) return;
    const skip = code === 'Enter' && this.introSkip, f = skip || this.screen?.keys?.[code];
    if (!f) return;
    e.preventDefault();
    e.stopPropagation();
    if (!skip) this.app.sound('click');
    f();
  }

  img(kind, type, cls = '') {
    const src = this.portraits[kind]?.[type];
    return src ? `<img class="pt ${cls}" src="${src}" alt="">` : `<span class="pt ph ${cls}"></span>`;
  }

  // ---------------------------------------------------------------- generic screen handling
  show(el) {
    this.hide();
    this.screen = el;
    this.layer.append(el);
    requestAnimationFrame(() => el.classList.add('in'));
  }
  hide() {
    const el = this.screen;
    if (!el) return;
    this.screen = null;
    el.classList.remove('in');
    el.classList.add('out');
    setTimeout(() => el.remove(), 260);
  }

  // ---------------------------------------------------------------- main menu
  menu(save) {
    const el = h('div', 'scr menu');
    const next = Math.min(save.d.unlocked, LEVELS.length);
    const total = save.totalStars();
    const D = DIFFS[save.diff];
    const chip = D.id !== 'easy' ? ` <i class="dchip d-${D.id}">${D.name}</i>` : '';
    const tip = `<span class="tip">移动：拖动屏幕 / WASD · 站在建筑位上 ${BUILD_DWELL} 秒建造</span>`;
    const inv = nextChallenge(save.d, LEVELS.length);
    el.innerHTML = `
      <div class="title">
        <div class="logo"><span class="l1">云海</span><span class="l2">孤城</span></div>
        <div class="tagline">CLOUDHOLD · 站定三秒，高塔拔地而起</div>
      </div>
      <div class="menu-btns">
        <button class="btn big gold" data-a="play">${ICON.play}<span>${save.d.unlocked > 1 ? '继续 · 第 ' + next + ' 关' : '开始游戏'}${chip}</span></button>
        <button class="btn" data-a="levels">${ICON.sword}<span>选择关卡 · 难度</span><em>${total} / ${LEVELS.length * 3 * DIFF_ORDER.length} ★</em></button>
        <button class="btn" data-a="perks">${ICON.hammer}<span>工匠天赋</span>${save.freeStars() > 0 ? '<em class="dot">可升级</em>' : ''}</button>
        <div class="row">
          <button class="btn sq" data-a="settings" aria-label="设置">${ICON.gear}</button>
          <button class="btn sq${appMode() ? ' hidden' : ''}" data-a="full" aria-label="${isFull() ? '退出全屏' : '全屏'}">${isFull() ? ICON.unfull : ICON.full}</button>
          <button class="btn sq" data-a="help" aria-label="玩法">${ICON.info}</button>
        </div>
      </div>
      <div class="foot">${inv ? this.invite(inv, D) : tip}<span class="sign">design by wenbo</span></div>
      ${this.app.cloud.available ? `<button class="acct" data-a="account"><i>${ICON.user}</i><span>${save.user ? esc(save.user.name) : '登录 · 保存进度'}</span><b class="sync s-${this.app.cloud.state}" data-sync></b></button>` : ''}`;
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'play') this.app.startLevel(next);
      else if (a === 'levels') this.levels(save);
      else if (a === 'perks') this.perks(save);
      else if (a === 'settings') this.settings(save, () => this.menu(save));
      else if (a === 'full') this.app.fullscreen();
      else if (a === 'help') this.help(() => this.menu(save));
      else if (a === 'account') this.account(save);
      else if (a === 'invite') { this.pickDiff(save, inv.id); this.levels(save); }
      else if (a === 'invite-x') {
        save.seen('invite:' + inv.id);
        el.querySelector('.invite').outerHTML = tip;
        this.toast('想挑战时，在「选择关卡」顶部切换难度');
      }
    });
    this.show(el);
  }
  // the menu's invitation to the next difficulty (see nextChallenge). It takes the place of the controls tip,
  // which a player this far along no longer needs.
  invite(inv, cur) {
    const N = DIFFS[inv.id];
    return `<span class="invite d-${N.id}"><button class="iv-go" data-a="invite">${this.img('enemy', N.face)}
      <span><b>${cur.name}${inv.done ? '难度已全部通关！' : '难度太轻松了？'}试试<i class="dchip d-${N.id}">${N.name}</i></b><small>${N.invite}</small></span>${ICON.next}</button><button class="iv-x" data-a="invite-x" aria-label="不再提示">${ICON.close}</button></span>`;
  }
  // choosing a difficulty also answers the menu's invitation to it (and to any below it)
  pickDiff(save, id) {
    for (const k of DIFF_ORDER.slice(1, DIFF_ORDER.indexOf(id) + 1)) save.seen('invite:' + k);
    save.setDiff(id);
  }
  // progress from another device arrived: redraw the menu if it is showing
  refreshMenu(save) { if (this.screen && this.screen.classList.contains('menu')) this.menu(save); }
  syncState(state) {
    for (const e of this.root.querySelectorAll('[data-sync]')) e.className = (e.tagName === 'B' ? 'sync' : '') + ' s-' + state;
    for (const e of this.root.querySelectorAll('[data-synctxt]')) e.textContent = SYNC_TXT[state] || '';
  }

  // ---------------------------------------------------------------- cloud save: the username is the account
  account(save, switching = false) {
    const cloud = this.app.cloud, el = h('div', 'scr panel-scr');
    const u = switching ? null : save.user;
    el.innerHTML = `<div class="panel narrow acct-panel">
      <div class="ph-head"><button class="btn sq ghost" data-a="back">${ICON.back}</button><h2>云存档</h2></div>
      ${u ? `<div class="who"><i>${ICON.user}</i><div><b>${esc(u.name)}</b><small class="s-${cloud.state}" data-sync data-synctxt>${SYNC_TXT[cloud.state] || ''}</small></div></div>
        <p class="muted">换了设备，输入同一个用户名就能接着玩。</p>
        <div class="col"><button class="btn" data-a="switch">换个用户名</button><button class="btn ghost" data-a="logout">退出登录</button></div>`
      : `<p class="muted">输入一个用户名，进度就会保存到云端。换了设备，输入同一个用户名就能接着玩。不需要密码，所以取个别人想不到的名字。</p>
        <form class="uform"><input type="text" maxlength="${NAME_MAX * 2}" placeholder="用户名" value="${esc(save.user ? '' : save.lastName)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="用户名">
          <button class="btn gold" type="submit">进入</button></form>
        <div class="uerr"></div>
        <p class="muted small">${!save.user && hasProgress(save.d) ? '本机现有的进度会一起存进这个用户名。' : '2~16 个字，可以用中文、字母、数字。'}</p>`}
    </div>`;
    const back = () => this.menu(save);
    el.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'back') back();
      else if (a === 'switch') this.account(save, true);
      else if (a === 'logout') {
        e.target.closest('button').disabled = true;
        const ok = await cloud.logout();
        this.toast(ok ? '已退出登录' : '已退出，没上传的进度留在本机', ok ? '' : 'warn');
        back();
      }
    });
    el.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = el.querySelector('input'), btn = el.querySelector('form .btn'), err = el.querySelector('.uerr');
      const bad = nameError(input.value);
      if (bad) { err.textContent = bad; input.focus(); return; }
      input.blur();
      btn.disabled = true; btn.textContent = '连接中…'; err.textContent = '';
      try {
        const r = await cloud.enter(input.value);
        this.toast(r.created ? `已创建存档「${esc(r.name)}」` : `欢迎回来，${esc(r.name)}`, 'good');
        back();
      } catch (ex) { err.textContent = ex.message; btn.disabled = false; btn.textContent = '进入'; }
    });
    this.show(el);
    const input = el.querySelector('input');
    // a desktop keyboard can type right away; on phones the keyboard would cover the panel before it is read
    if (input && !document.documentElement.classList.contains('is-touch')) setTimeout(() => input.focus(), 50);
  }

  help(back) {
    const el = h('div', 'scr panel-scr');
    el.innerHTML = `<div class="panel wide">
      <div class="ph-head"><button class="btn sq ghost" data-a="back">${ICON.back}</button><h2>玩法说明</h2></div>
      <div class="help">
        <div class="hrow"><b>1</b><p><strong>移动小匠</strong>：手机拖动屏幕任意位置（虚拟摇杆），电脑用 WASD / 方向键。滚轮或双指缩放视角。</p></div>
        <div class="hrow"><b>2</b><p><strong>建造与升级</strong>：走到发光的建筑位上<em>站稳 ${BUILD_DWELL} 秒</em>，金币足够就会建造对应的防御塔。建好后离开再回来站在塔旁，可以继续升级（最多 3 级）。</p></div>
        <div class="hrow"><b>3</b><p><strong>赚金币</strong>：塔和小匠击败敌人会掉落金币，靠近自动吸取；每波结束时地上的金币会自动飞回。金矿会持续产出金币，存满就停工，记得常去收。</p></div>
        <div class="hrow"><b>4</b><p><strong>克制关系</strong>：铁甲兵怕魔法（雷电塔）和巨弩，魔盾卫士怕物理（箭塔、炮塔、巨弩）；飞行单位只有箭塔、霜冻塔、雷电塔、巨弩打得到。</p></div>
        <div class="hrow"><b>5</b><p><strong>解锁</strong>：灰色建筑位会在指定波次或建好某座塔后解锁。提前开战可以拿到额外金币。</p></div>
        <div class="hrow"><b>6</b><p><strong>难度</strong>：在「选择关卡」顶部切换<em>简单 / 中等 / 困难</em>，每个难度的星星分开计算，都能用来点天赋。中等和困难里：精英怪带<em>词缀</em>（疾风、坚盾、再生、霸体）；<em>爆破鬼</em>会把塔炸坏，坏掉的塔要站到旁边 ${REPAIR_DWELL} 秒免费修理；精英和首领会掉<em>宝箱</em>，捡到能触发战鼓、寒潮、金币雨、疾行或流星火雨。困难里首领还会摧毁防御塔。</p></div>
      </div></div>`;
    el.addEventListener('click', (e) => { if (e.target.closest('[data-a=back]')) back(); });
    this.show(el);
  }

  // ---------------------------------------------------------------- level select
  levels(save) {
    const el = h('div', 'scr panel-scr');
    const render = () => {
      const diff = save.diff, D = DIFFS[diff];
      const cards = LEVELS.map((L, i) => {
        const locked = L.id > save.d.unlocked;
        const st = save.starsOf(diff, L.id);
        const news = levelNews(L, LEVELS.slice(0, i));
        const icons = [...news.towers.map((t) => this.img('tower', t, 'sm')), ...news.enemies.slice(0, 3).map((t) => this.img('enemy', t, 'sm'))].join('');
        const medals = DIFF_ORDER.map((k) => `<i class="md d-${k} ${save.starsOf(k, L.id) ? 'on' : ''}" title="${DIFFS[k].name}"></i>`).join('');
        return `<button class="lv th-${L.theme} ${locked ? 'locked' : ''}" data-id="${L.id}" ${locked ? 'disabled' : ''}>
          <span class="num">${L.id}</span>
          <span class="nm">${L.name}</span>
          <span class="sub">${L.sub}</span>
          <span class="news">${locked ? ICON.lock : icons}</span>
          <span class="stars">${stars(st)}<span class="medals">${medals}</span></span>
        </button>`;
      }).join('');
      const tabs = DIFF_ORDER.map((k) => `<button class="${k === diff ? 'on' : ''} d-${k}" data-d="${k}">${DIFFS[k].name}<small>${save.diffStars(k)}★</small></button>`).join('');
      el.innerHTML = `<div class="panel wide lv-panel">
        <div class="ph-head"><button class="btn sq ghost" data-a="back">${ICON.back}</button><h2>选择关卡</h2>
          <div class="seg dseg">${tabs}</div>
          <span class="pill">${ICON.star}${save.totalStars()} / ${LEVELS.length * 3 * DIFF_ORDER.length}</span></div>
        <div class="ddesc d-${diff}"><b>${D.name}</b>${D.desc}</div>
        <div class="lvgrid">${cards}</div></div>`;
    };
    render();
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-a=back]')) return this.menu(save);
      const d = e.target.closest('[data-d]');
      if (d) { this.pickDiff(save, d.dataset.d); render(); return; }
      const c = e.target.closest('.lv');
      if (c && !c.disabled) this.app.startLevel(+c.dataset.id, save.diff);
    });
    this.show(el);
  }

  // ---------------------------------------------------------------- perks
  perks(save) {
    const el = h('div', 'scr panel-scr');
    const render = () => {
      el.innerHTML = `<div class="panel">
        <div class="ph-head"><button class="btn sq ghost" data-a="back">${ICON.back}</button><h2>工匠天赋</h2><span class="pill">${ICON.star}可用 ${save.freeStars()}</span></div>
        <p class="muted">通关获得的星星可以用来强化小匠。随时可以重置并退回全部星星。</p>
        <div class="perks">${PERKS.map((p) => {
          const r = save.perkRank(p.id), max = r >= PERK_COST.length, cost = PERK_COST[r];
          return `<div class="perk"><span class="pi">${ICON[p.icon]}</span><div class="pt-txt"><b>${p.name}</b><small>${p.desc}（每级）</small>
            <span class="pips">${[0, 1, 2].map((k) => `<i class="${k < r ? 'on' : ''}"></i>`).join('')}</span></div>
            <button class="btn sm ${max ? '' : 'gold'}" data-p="${p.id}" ${max || save.freeStars() < cost ? 'disabled' : ''}>${max ? '已满级' : ICON.star + cost}</button></div>`;
        }).join('')}</div>
        <div class="row end"><button class="btn sm ghost" data-a="reset">重置天赋</button></div></div>`;
    };
    render();
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-a=back]')) return this.menu(save);
      if (e.target.closest('[data-a=reset]')) { save.resetPerks(); render(); return; }
      const b = e.target.closest('[data-p]');
      if (b && save.buyPerk(b.dataset.p)) { this.app.sound('upgrade'); render(); }
    });
    this.show(el);
  }

  // ---------------------------------------------------------------- settings
  settings(save, back) {
    const s = save.settings;
    const el = h('div', 'scr panel-scr');
    const fsOK = this.app.fullscreenSupported();
    const item = (label, ctrl) => `<div class="si"><label>${label}</label>${ctrl}</div>`;
    const onOff = (k) => `<div class="seg" data-k="${k}"><button class="${s[k] ? 'on' : ''}" data-v="1">开</button><button class="${!s[k] ? 'on' : ''}" data-v="0">关</button></div>`;
    el.innerHTML = `<div class="panel set-panel">
      <div class="ph-head"><button class="btn sq ghost" data-a="back">${ICON.back}</button><h2>设置</h2></div>
      <div class="set">
        ${item('画质', `<div class="seg" data-k="quality">${[['auto', '自动'], ['low', '流畅'], ['medium', '均衡'], ['high', '精美']].map(([k, n]) => `<button class="${s.quality === k ? 'on' : ''}" data-v="${k}">${n}</button>`).join('')}</div>`)}
        ${item(`${ICON.music} 音乐`, `<input type="range" min="0" max="100" value="${Math.round(s.music * 100)}" data-k="music">`)}
        ${item(`${ICON.sound} 音效`, `<input type="range" min="0" max="100" value="${Math.round(s.sfx * 100)}" data-k="sfx">`)}
        ${item('镜头震动', onOff('shake'))}
        ${item('伤害数字', onOff('numbers'))}
        ${item('全屏', `<div>${fsOK ? `<button class="btn sm" data-a="full">${ICON.full}<span>切换全屏</span></button>` : '<small class="fs-tip">此浏览器不支持网页全屏。iPhone 请用 Safari「分享 → 添加到主屏幕」，从桌面图标打开即全屏。</small>'}</div>`)}
        ${item('存档', save.user ? `<small class="fs-tip">已登录「${esc(save.user.name)}」，进度自动保存到云端，在主菜单左上角可以切换。</small>` : '<div><button class="btn sm danger" data-a="wipe">清除进度</button></div>')}
      </div>
      <div class="muted small">当前画质：${this.app.qualityLabel()} · 分辨率 ${this.app.resInfo()}</div></div>`;
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-a=back]')) return back();
      if (e.target.closest('[data-a=full]')) return this.app.fullscreen();
      if (e.target.closest('[data-a=wipe]')) {
        const b = e.target.closest('[data-a=wipe]');
        if (b.dataset.sure) { save.reset(); b.textContent = '已清除'; b.disabled = true; } else { b.dataset.sure = 1; b.textContent = '再点一次确认清除'; }
        return;
      }
      const sb = e.target.closest('.seg button');
      if (sb) {
        const k = sb.parentElement.dataset.k, v = sb.dataset.v;
        s[k] = k === 'quality' ? v : v === '1';
        sb.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === sb));
        save.write();
        this.app.applySettings(k);
      }
    });
    el.addEventListener('input', (e) => {
      const k = e.target.dataset.k;
      if (k === 'music' || k === 'sfx') { s[k] = +e.target.value / 100; save.write(); this.app.applySettings(k); }
    });
    this.show(el);
  }

  // ---------------------------------------------------------------- pause / results
  pause(save) {
    const el = h('div', 'scr panel-scr dim');
    el.innerHTML = `<div class="panel narrow">
      <h2 class="center">暂停</h2>
      <div class="col">
        <button class="btn big gold" data-a="resume">${ICON.play}<span>继续</span></button>
        <button class="btn" data-a="restart">${ICON.retry}<span>重新开始</span></button>
        <button class="btn" data-a="settings">${ICON.gear}<span>设置</span></button>
        <button class="btn" data-a="help">${ICON.info}<span>玩法说明</span></button>
        <button class="btn ghost" data-a="quit">${ICON.home}<span>返回主菜单</span></button>
      </div></div>`;
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'resume') this.app.resume();
      else if (a === 'restart') this.app.restart();
      else if (a === 'quit') this.app.quit();
      else if (a === 'settings') this.settings(save, () => this.pause(save));
      else if (a === 'help') this.help(() => this.pause(save));
    });
    this.show(el);
  }

  result(r) {
    const el = h('div', `scr panel-scr dim result ${r.win ? 'win' : 'lose'}`);
    const L = r.level;
    const D = L.diff || DIFFS.easy;
    const hasNext = r.win && L.id < LEVELS.length;
    const extra = D.id !== 'easy' ? `<div class="rextra"><span>${ICON.wrench} 修理 ${r.stats.repairs} 次</span><span>${ICON.chest} 宝箱 ${r.stats.chests} 个</span></div>` : '';
    const go = { next: () => this.app.startLevel(L.id + 1, D.id), restart: () => this.app.restart(), quit: () => this.app.quit() };
    // keyboard: Enter takes the main button, R plays again, Esc goes to the menu. The key badges show on computers only.
    const main = hasNext ? 'next' : r.win ? 'quit' : 'restart';
    const kb = (a) => `<kbd>${a === main ? 'Enter' : a === 'restart' ? 'R' : 'Esc'}</kbd>`;
    el.keys = { Enter: go[main], KeyR: go.restart, Escape: go.quit };
    el.innerHTML = `<div class="panel narrow">
      <div class="rtitle">${r.win ? '守城成功！' : '城堡失守'}</div>
      <div class="rsub">${L.id} · ${L.name} <i class="dchip d-${D.id}">${D.name}</i></div>
      ${r.win ? `<div class="bigstars">${[0, 1, 2].map((i) => `<i class="bs" style="--d:${0.35 + i * 0.28}s">${ICON.star}</i>`).join('')}</div>` : `<div class="tipbox">${r.tip}</div>`}
      <div class="stats">
        <div><b>${r.stats.kills}</b><span>击败敌人</span></div>
        <div><b>${r.stats.gold}</b><span>获得金币</span></div>
        <div><b>${r.lives}/${r.maxLives}</b><span>城堡生命</span></div>
        <div><b>${r.time}</b><span>用时</span></div>
      </div>
      ${extra}
      ${r.win && r.newBest ? '<div class="newbest">新纪录！获得的星星可用于「工匠天赋」</div>' : ''}
      ${r.win && r.nextDiff ? `<div class="newbest">敢不敢试试「${DIFFS[r.nextDiff].name}」难度？在选择关卡顶部切换</div>` : ''}
      <div class="col">
        ${hasNext ? `<button class="btn big gold" data-a="next">${ICON.next}<span>下一关</span>${kb('next')}</button>` : ''}
        ${!r.win ? `<button class="btn big gold" data-a="restart">${ICON.retry}<span>再来一次</span>${kb('restart')}</button>` : `<button class="btn" data-a="restart">${ICON.retry}<span>重玩本关</span>${kb('restart')}</button>`}
        <button class="btn ghost" data-a="quit">${ICON.home}<span>主菜单</span>${kb('quit')}</button>
      </div></div>`;
    if (r.win) setTimeout(() => el.querySelectorAll('.bs').forEach((s, i) => { if (i < r.stars) { s.classList.add('on'); setTimeout(() => this.app.sound('coin', { rate: 1 + i * 0.2 }), 350 + i * 280); } }), 10);
    el.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (go[a]) go[a](); });
    this.show(el);
  }

  // level intro card
  intro(L, news, onDone) {
    const el = h('div', 'intro');
    const D = L.diff || DIFFS.easy;
    const cards = [
      ...(D.id !== 'easy' ? [`<div class="icard dcard d-${D.id}"><div class="ik">${D.name}难度</div><b>${D.tags.join(' · ')}</b><small>${D.desc}</small></div>`] : []),
      ...news.towers.map((t) => `<div class="icard"><div class="ik">新防御塔</div>${this.img('tower', t)}<b>${TOWERS[t].name}</b><small>${TOWERS[t].role}</small></div>`),
      ...news.enemies.map((t) => `<div class="icard foe"><div class="ik">新敌人</div>${this.img('enemy', t)}<b>${ENEMIES[t].name}</b><small>${ENEMIES[t].desc}</small></div>`),
    ].join('');
    el.innerHTML = `<div class="ititle"><span>第 ${L.id} 关${D.id !== 'easy' ? ' · ' + D.name : ''}</span><b>${L.name}</b><em>${L.sub}</em></div>${cards ? `<div class="icards">${cards}</div>` : ''}<div class="iskip">点击任意处<span class="kb-only">或按 Enter </span>继续</div>`;
    this.root.append(el);
    requestAnimationFrame(() => el.classList.add('in'));
    let done = false;
    const close = () => {
      if (done) return;
      done = true;
      if (this.introSkip === close) this.introSkip = null;
      el.classList.remove('in'); el.classList.add('out'); setTimeout(() => el.remove(), 400); onDone && onDone();
    };
    this.introSkip = close; // Enter, see key()
    el.addEventListener('pointerdown', close);
    setTimeout(close, cards ? 6500 : 3000);
    return close;
  }

  // ---------------------------------------------------------------- feedback
  toast(text, kind = '') {
    const t = h('div', 'toast ' + kind, text);
    this.toastEl.append(t);
    while (this.toastEl.children.length > 3) this.toastEl.firstChild.remove();
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, 2600);
  }
  banner(title, sub = '', kind = '') {
    const b = this.bannerEl;
    b.className = 'banner ' + kind;
    b.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`;
    void b.offsetWidth;
    b.classList.add('in');
    clearTimeout(this._bt);
    this._bt = setTimeout(() => b.classList.remove('in'), 2200);
  }
  float(text, x, y, cls = '') {
    const f = this.floatPool[this.floatI++ % this.floatPool.length];
    f.el.className = 'float ' + cls;
    f.el.textContent = text;
    f.el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    void f.el.offsetWidth;
    f.el.classList.add('go');
  }

  // ---------------------------------------------------------------- HUD
  buildHud() {
    const H = this.hudEl;
    H.innerHTML = `
      <div class="tl">
        <div class="pill gold-pill"><i>${ICON.coin}</i><b data-r="gold">0</b></div>
        <div class="pill life-pill"><i>${ICON.heart}</i><b data-r="lives">20</b></div>
        <div class="buffs" data-r="buffs"></div>
      </div>
      <div class="tc">
        <div class="wave"><i class="dchip hidden" data-r="dchip"></i><span data-r="waveTxt">准备</span><div class="preview" data-r="preview"></div><span class="cd" data-r="cd"></span></div>
        <button class="btn call gold" data-a="call"><span data-r="callTxt">开始进攻</span></button>
        <div class="boss hidden" data-r="boss"><span data-r="bossName"></span><div class="bar"><i data-r="bossFill"></i></div></div>
      </div>
      <div class="tr">
        <button class="btn sq hud-b" data-a="speed" aria-label="加速"><b data-r="speed">×1</b></button>
        <button class="btn sq hud-b" data-a="full" data-r="fullBtn" aria-label="全屏">${ICON.full}</button>
        <button class="btn sq hud-b" data-a="pause" aria-label="暂停">${ICON.pause}</button>
        <canvas class="minimap" data-r="mini"></canvas>
      </div>
      <div class="card hidden" data-r="card">
        <div class="cimg" data-r="cimg"></div>
        <div class="cbody">
          <div class="ctop"><b data-r="cname"></b><span class="lvl" data-r="clv"></span><span class="ccost" data-r="ccost"></span></div>
          <div class="cstats" data-r="cstats"></div>
          <div class="cbar"><i data-r="cfill"></i><span data-r="cmsg"></span></div>
        </div>
      </div>
      <div class="hint hidden" data-r="hint"><i>${ICON.hand}</i><span data-r="hintTxt"></span></div>
      <div class="marker hidden" data-r="marker">${ICON.arrowDown}</div>
      <div class="tags" data-r="tags"></div>
      <div class="keys">WASD / 方向键 移动 · 空格 开战 · F 加速 · P 暂停</div>`;
    this.r = {};
    H.querySelectorAll('[data-r]').forEach((e) => { this.r[e.dataset.r] = e; });
    H.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'call') this.app.callWave();
      else if (a === 'speed') this.app.toggleSpeed();
      else if (a === 'pause') this.app.pause();
      else if (a === 'full') this.app.fullscreen();
    });
    H.addEventListener('pointerdown', (e) => { if (e.target.closest('button, .minimap')) e.stopPropagation(); });
    this.cache = {};
    this.tags = new Map();
  }
  set(key, val, prop = 'textContent') {
    if (this.cache[key] === val) return;
    this.cache[key] = val;
    const el = this.r[key];
    if (el) el[prop] = val;
  }
  hudShow(on) {
    this.hudEl.classList.toggle('hidden', !on);
    if (on) {
      this.cache = {};
      // outside a home-screen launch the button either toggles fullscreen or (iPhone Safari)
      // explains how to add the game to the home screen
      this.r.fullBtn.classList.toggle('hidden', appMode());
      this.fullscreenState(isFull());
    }
  }
  // keep the icon of the menu and HUD fullscreen buttons in step with the real state
  fullscreenState(on) {
    for (const b of this.root.querySelectorAll('.btn.sq[data-a=full]')) {
      b.innerHTML = on ? ICON.unfull : ICON.full;
      b.setAttribute('aria-label', on ? '退出全屏' : '全屏');
    }
  }

  setupLevel(sim) {
    this.sim = sim;
    const tg = this.r.tags;
    tg.innerHTML = '';
    this.tags.clear();
    for (const p of sim.pads) {
      const el = h('div', 'tag');
      tg.append(el);
      this.tags.set(p.id, { el, key: '', x: -1, y: -1, vis: null });
    }
    this.chestTags = [];
    for (let i = 0; i < 4; i++) {
      const el = h('div', 'tag chest-tag', `${ICON.chest}<b></b>`);
      el.style.display = 'none';
      tg.append(el);
      this.chestTags.push({ el, b: el.querySelector('b'), txt: '', vis: false });
    }
    this.cache = {};
    this.miniBg = null;
    const D = sim.D;
    const chip = this.r.dchip;
    chip.className = `dchip d-${D.id} ${D.id === 'easy' ? 'hidden' : ''}`;
    chip.textContent = D.name || '';
    this.r.buffs.innerHTML = '';
  }

  // world-anchored chest markers; items: [{x, y, on, left}]
  chestMarks(items) {
    for (let i = 0; i < this.chestTags.length; i++) {
      const T = this.chestTags[i], it = items[i];
      const vis = !!(it && it.on);
      if (vis !== T.vis) { T.vis = vis; T.el.style.display = vis ? '' : 'none'; }
      if (!vis) continue;
      const txt = Math.ceil(it.left) + 's';
      if (txt !== T.txt) { T.txt = txt; T.b.textContent = txt; T.el.classList.toggle('urgent', it.left < 5); }
      T.el.style.transform = `translate3d(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px, 0)`;
    }
  }

  buffBar(sim) {
    const parts = [];
    for (const k of ['rage', 'haste']) if (sim.buffs[k] > 0) parts.push([k, Math.ceil(sim.buffs[k])]);
    const key = parts.map((p) => p.join(':')).join('|');
    if (this.cache._buffs === key) return;
    this.cache._buffs = key;
    this.r.buffs.innerHTML = parts.map(([k, s]) => `<span class="buff b-${k}"><i>${BUFF_ICON[k]}</i>${BUFFS[k].name}<b>${s}s</b></span>`).join('');
  }

  hudFrame(s) {
    const sim = this.sim;
    this.set('gold', fmt(sim.gold));
    this.set('lives', `${sim.lives}`);
    if (this.cache._lives != null && sim.lives < this.cache._lives) { this.r.lives.parentElement.classList.remove('hurt'); void this.r.lives.offsetWidth; this.r.lives.parentElement.classList.add('hurt'); }
    this.cache._lives = sim.lives;
    if (this.cache._gold != null && sim.gold > this.cache._gold) { const p = this.r.gold.parentElement; p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }
    this.cache._gold = sim.gold;
    // wave pill
    const prep = sim.phase === 'prep';
    const nextN = prep ? sim.wave + 1 : sim.wave;
    this.set('waveTxt', prep ? (sim.wave === 0 ? '准备阶段' : `下一波 ${nextN}/${sim.waves}`) : `第 ${sim.wave}/${sim.waves} 波`);
    this.set('cd', prep && Number.isFinite(sim.prepT) ? Math.ceil(sim.prepT) + 's' : '');
    const pk = `${nextN}`;
    if (this.cache._prev !== pk) {
      this.cache._prev = pk;
      const info = sim.waveInfo(nextN) || [];
      this.r.preview.innerHTML = info.map((g) => {
        const ax = g.affix && g.affix.length ? `<span class="axs">${g.affix.map((a) => `<i style="color:${AFFIXES[a].color}">${AFFIX_ICON[a]}</i>`).join('')}</span>` : '';
        return `<span class="pv ${g.elite ? 'elite' : ''} ${ENEMIES[g.e].boss ? 'bossy' : ''}" title="${ENEMIES[g.e].name}">${this.img('enemy', g.e, 'xs')}${ax}<b>${g.n}</b></span>`;
      }).join('');
    }
    this.buffBar(sim);
    const callable = prep && sim.wave < sim.waves;
    if (this.cache._callVis !== callable) { this.cache._callVis = callable; this.hudEl.querySelector('.call').classList.toggle('hidden', !callable); }
    if (callable) this.set('callTxt', sim.wave === 0 ? '开始进攻 ▶' : `立即开战 +${Math.max(0, Math.floor(sim.prepT) * 2)}`);
    // boss bar
    const boss = sim.enemies.find((e) => e.alive && e.def.boss);
    if (!!boss !== this.cache._boss) { this.cache._boss = !!boss; this.r.boss.classList.toggle('hidden', !boss); }
    if (boss) { this.set('bossName', `${ENEMIES[boss.type].name}`); this.r.bossFill.style.width = (100 * boss.hp / boss.maxHp).toFixed(1) + '%'; }
    this.padCard(s);
  }

  padCard(s) {
    const sim = this.sim, b = sim.builder;
    const pad = b.onPad || s.nearPad;
    const card = this.r.card;
    if (!pad) { if (this.cache._card !== 0) { this.cache._card = 0; card.classList.add('hidden'); } return; }
    if (this.cache._card !== 1) { this.cache._card = 1; card.classList.remove('hidden'); }
    const def = pad.def, t = pad.tower;
    const act = sim.padAction(pad);
    const broken = !!(t && t.broken);
    const key = `${pad.id}:${t ? t.lv : -1}:${pad.open}:${broken}`;
    if (this.cache._ckey !== key) {
      this.cache._ckey = key;
      this.r.cimg.innerHTML = this.img('tower', pad.t);
      this.r.cname.textContent = def.name;
      this.r.clv.textContent = !pad.open ? '未解锁' : broken ? `Lv${t.lv + 1} · 已损坏` : t ? `Lv${t.lv + 1}${act ? ' → ' + (act.lv + 1) : ' · 满级'}` : '建造';
      this.r.ccost.innerHTML = broken ? '<b class="free">免费修理</b>' : act && pad.open ? `${ICON.coin}<b>${act.cost}</b>` : '';
      this.r.cstats.innerHTML = statLine(pad.t, t ? t.lv : -1, act && !broken ? act.lv : null);
    }
    let msg, fill = 0, cls = '';
    if (broken) {
      if (b.onPad !== pad) { msg = '被炸坏了！站到塔旁边修理'; cls = 'deny'; }
      else if (b.dwell > 0) { fill = b.dwell; msg = '修理中…'; cls = 'fix'; }
      else { msg = '站稳不动即可修理'; cls = 'deny'; }
    } else if (!pad.open) { msg = pad.u != null ? (typeof pad.u === 'number' ? `第 ${pad.u} 波开始时解锁` : `建成「${sim.pads.find((q) => q.id === pad.u)?.def.name}」后解锁`) : '未解锁'; cls = 'lock'; }
    else if (!act) { msg = def.kind === 'mine' ? `已满级 · 矿口存放 ${t.store}/${def.levels[t.lv].store}` : '已满级'; cls = 'max'; }
    else if (b.onPad !== pad) { msg = t ? '站到塔旁边升级' : '站到建筑位上建造'; }
    else if (b.lock === pad) { msg = '离开后再站上来，可以继续升级'; cls = 'lock'; }
    else if (b.blocked) { msg = `金币不足，还差 ${act.cost - Math.floor(sim.gold)}`; cls = 'deny'; }
    else if (b.dwell > 0) { fill = b.dwell; msg = t ? '升级中…' : '建造中…'; cls = 'go'; }
    else { msg = Math.hypot(b.vx, b.vz) > 0.9 ? '站稳不动即可开工' : '准备开工…'; }
    if (def.kind === 'mine' && t && act && !broken) msg += ` · 存放 ${t.store}/${def.levels[t.lv].store}`;
    this.set('cmsg', msg);
    this.r.cfill.style.transform = `scaleX(${fill.toFixed(3)})`;
    if (this.cache._ccls !== cls) { this.cache._ccls = cls; card.dataset.s = cls; }
  }

  // world-anchored labels over pads; items: [{pad, x, y, on}]
  padTags(items) {
    const sim = this.sim, b = sim.builder;
    for (const it of items) {
      const T = this.tags.get(it.pad.id);
      if (!T) continue;
      const p = it.pad, t = p.tower;
      const act = sim.padAction(p);
      const near = Math.hypot(p.x - b.x, p.z - b.z) < 7;
      let key, html, cls = 'tag';
      if (t && t.broken) { key = 'R'; html = `${ICON.wrench}<b>修理</b>`; cls += ' broken'; }
      else if (!p.open) { key = 'L' + p.u; html = `${ICON.lock}<span>${typeof p.u === 'number' ? '第' + p.u + '波' : '待解锁'}</span>`; cls += ' locked'; }
      else if (!t) { const ok = sim.gold >= act.cost; key = 'B' + act.cost + ok; html = `${ICON.coin}<b>${act.cost}</b>`; cls += ok ? ' ok' : ' no'; }
      else if (act && near) { const ok = sim.gold >= act.cost; key = 'U' + act.cost + ok + t.lv; html = `${ICON.up}<b>${act.cost}</b>`; cls += ' up' + (ok ? ' ok' : ' no'); }
      else if (p.def.kind === 'mine' && t.store > 0) { key = 'M' + t.store; html = `${ICON.coin}<b>${t.store}</b>`; cls += ' mine'; }
      else key = 'none';
      const vis = it.on && key !== 'none' && b.onPad !== p;
      if (vis !== T.vis) { T.vis = vis; T.el.style.display = vis ? '' : 'none'; }
      if (!vis) continue;
      if (key !== T.key) { T.key = key; T.el.className = cls; T.el.innerHTML = html; }
      if (Math.abs(it.x - T.x) > 0.5 || Math.abs(it.y - T.y) > 0.5) { T.x = it.x; T.y = it.y; T.el.style.transform = `translate3d(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px, 0)`; }
    }
  }

  hint(text) {
    const on = !!text;
    if (this.cache._hint !== text) { this.cache._hint = text; this.r.hint.classList.toggle('hidden', !on); if (on) this.r.hintTxt.innerHTML = text; }
  }
  marker(x, y, on) {
    if (this.cache._mk !== on) { this.cache._mk = on; this.r.marker.classList.toggle('hidden', !on); }
    if (on) this.r.marker.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  }

  // ---------------------------------------------------------------- minimap
  minimap(sim, lay, cam) {
    const cv = this.r.mini;
    const W = lay.W, Hh = lay.H;
    const cssW = Math.min(150, Math.max(100, innerWidth * 0.14)), cssH = cssW * Hh / W;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (!this.miniBg || this.miniBg.w !== cssW) {
      cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
      cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
      const bg = document.createElement('canvas');
      bg.width = cv.width; bg.height = cv.height;
      const c = bg.getContext('2d');
      const k = cv.width / W;
      c.fillStyle = '#3d6b3a'; c.fillRect(0, 0, bg.width, bg.height);
      c.fillStyle = '#3a7fc8';
      for (const lk of lay.lakes) { c.beginPath(); c.arc(lk.x * k, lk.z * k, lk.r * k, 0, 7); c.fill(); }
      c.strokeStyle = '#d8b37a'; c.lineWidth = 1.9 * k; c.lineJoin = c.lineCap = 'round';
      for (const p of lay.paths) { c.beginPath(); for (let i = 0; i < p.n; i++) c.lineTo(p.xs[i] * k, p.zs[i] * k); c.stroke(); }
      c.fillStyle = '#7fb0ff'; c.fillRect((lay.base.x - 1.4) * k, (lay.base.z - 1.4) * k, 2.8 * k, 2.8 * k);
      this.miniBg = { cv: bg, w: cssW, k };
    }
    const c = cv.getContext('2d');
    const k = this.miniBg.k;
    c.drawImage(this.miniBg.cv, 0, 0);
    const blink = (performance.now() / 250) % 2 < 1;
    for (const p of sim.pads) {
      const broken = p.tower && p.tower.broken;
      c.fillStyle = !p.open ? 'rgba(120,120,120,.6)' : broken ? (blink ? '#ff3a2a' : '#5a1a14') : p.tower ? p.def.color : 'rgba(255,255,255,.55)';
      c.beginPath(); c.arc(p.x * k, p.z * k, (p.tower ? 1.1 : 0.8) * k, 0, 7); c.fill();
    }
    c.fillStyle = '#ffd23a';
    for (const co of sim.coins) c.fillRect(co.x * k - 1, co.z * k - 1, 2, 2);
    c.strokeStyle = '#3a1a00'; c.lineWidth = 1;
    for (const ch of sim.chests) { c.fillStyle = blink ? '#ffe066' : '#ff9a1a'; c.fillRect(ch.x * k - 3, ch.z * k - 3, 6, 6); c.strokeRect(ch.x * k - 3, ch.z * k - 3, 6, 6); }
    for (const e of sim.enemies) {
      if (!e.alive) continue;
      c.fillStyle = e.def.boss ? '#ff3af0' : e.flying ? '#d0a0ff' : '#ff4a3a';
      const r = e.def.boss ? 3.2 : 1.6;
      c.fillRect(e.x * k - r, e.z * k - r, r * 2, r * 2);
    }
    const b = sim.builder;
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1;
    c.beginPath(); c.arc(b.x * k, b.z * k, 3.2, 0, 7); c.fill(); c.stroke();
    if (cam) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.strokeRect((cam.x - cam.hw) * k, (cam.z - cam.hh) * k, cam.hw * 2 * k, cam.hh * 2 * k); }
  }
}

function statLine(type, cur, next) {
  const d = TOWERS[type];
  const L = (i) => (i == null || i < 0 ? null : d.levels[i]);
  const a = L(cur), b = L(next);
  const row = (name, get, unit = '') => {
    const va = a ? get(a) : null, vb = b ? get(b) : null;
    if (va == null && vb == null) return '';
    if (va != null && vb != null && va !== vb) return `<span>${name} ${va}${unit}<em>→${vb}${unit}</em></span>`;
    return `<span>${name} ${vb ?? va}${unit}</span>`;
  };
  if (d.kind === 'mine') return row('产量', (l) => l.income, '金') + row('间隔', (l) => l.period, '秒') + row('存放', (l) => l.store);
  if (d.kind === 'flame') return row('秒伤', (l) => l.dps) + row('灼烧', (l) => l.burn, '/秒') + row('射程', (l) => l.range);
  let s = row('伤害', (l) => l.dmg) + row('射速', (l) => l.rate, '/秒') + row('射程', (l) => l.range);
  if (type === 'cannon') s += row('爆炸', (l) => l.splash);
  if (type === 'frost') s += row('减速', (l) => Math.round(l.slow * 100), '%');
  if (type === 'tesla') s += row('连锁', (l) => l.chain);
  if (type === 'ballista') s += row('穿甲', (l) => Math.round(l.pierce * 100), '%');
  return s;
}
export { TOWER_ORDER };
