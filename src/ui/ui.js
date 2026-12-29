// DOM UI: menus, level select, perks, settings, pause, results and the in-game HUD.
import { ICON, AFFIX_ICON, BUFF_ICON, ITEM_ICON } from './icons.js';
import { TOWERS, ENEMIES, TOWER_ORDER, BUILD_DWELL, REPAIR_DWELL, AFFIXES, BUFFS, ITEMS, SHOP, DEMOLISH } from '../core/defs.js';
import { LEVELS, XMAS } from '../core/levels.js';
import { dailyButton, dailyPanel, dailySummary, tomorrow } from './expedition.js';
import { expedition, localDay } from '../core/daily.js';
import { dress } from '../season.js';
import { DIFFS, DIFF_ORDER, nextChallenge } from '../core/difficulty.js';
import { nameProblem, hasProgress, NAME_MAX, DEFAULT_DIFF } from '../core/progress.js';
import { PERKS, PERK_COST } from '../save.js';
import { t, joinList, foeName, foeKey, foeLabel, foeDesc, lang, LANGS, LANG_NAMES } from '../i18n.js';

const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const syncTxt = (state) => (state === 'ok' || state === 'saving' || state === 'offline' ? t('sync.' + state) : '');
const nameErr = (v) => { const p = nameProblem(v); return p && t('name.' + p.code, { n: p.n }); };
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
    const H = this.hudEl;
    H.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'first-menu' && this.app.game?.opening && !this.app.hadPlay) {
        this.app.save.write();
        this.app.menu();
      } else if (a === 'first-build' && this.hudEl.classList.contains('first-build')) {
        const p = this.buildTarget;
        if (p?.open && !p.tower && this.sim.gold >= this.sim.padAction(p)?.cost) this.app.game.walkTo(p, p);
      } else if (a === 'guide' && this.focusTarget) {
        const spot = this.focusTarget;
        this.app.game.walkTo(spot, this.sim.pads.includes(spot) ? spot : null);
      }
      else if (a === 'call') this.app.callWave();
      else if (a === 'speed') this.app.toggleSpeed();
      else if (a === 'pause') this.app.pause();
      else if (a === 'full') this.app.fullscreen();
      else if (a === 'mute') this.app.toggleMute();
      else if (a === 'buy') this.app.shopNow();
      else if (a === 'demolish') this.app.demolishNow();
      else if (a === 'item') this.app.useItem(+e.target.closest('[data-a]').dataset.i);
    });
    H.addEventListener('pointerdown', (e) => { if (e.target.closest('button, .minimap, .first-build .hint')) e.stopPropagation(); });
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
    const skip = (code === 'Enter' && this.introSkip) || ((code === 'Enter' || code === 'Escape') && this.cineSkip), f = skip || this.screen?.keys?.[code];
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
    el.day = localDay();
    el.refreshDay = () => this.menu(save);
    const cp = save.runFor(), festival = save.runFor(XMAS.id);
    const D = DIFFS[cp?.diff || save.diff];
    const chip = D.id !== DEFAULT_DIFF ? ` <i class="dchip d-${D.id}">${D.name}</i>` : '';
    const title = cp ? t('run.resume', { n: cp.wave + 1 }) : (next > 1 ? t('menu.continue', { n: next }) : t('menu.start')) + chip;
    const detail = cp ? t('run.hint', { id: cp.id, d: D.name, g: cp.gold, l: cp.lives }) : save.dailyBest(el.day) ? t('daily.gold') :
      next > 1 ? LEVELS[next - 1].name + ' · ' + next + ' / ' + LEVELS.length : t('menu.playHint');
    const tip = `<span class="tip">${t('menu.tip', { s: BUILD_DWELL })}</span>`;
    const inv = !cp && nextChallenge(save.d, LEVELS.length);
    // guests: a login card where the controls tip goes, ahead of the difficulty invitation
    // ("Not now" hides it until the next visit)
    const guest = this.app.cloud.available && !save.user && !this.loginLater;
    const login = guest ? `<span class="invite login"><button class="iv-go" data-a="account"><i class="lg-i">${ICON.user}</i>
      <span><b>${t(hasProgress(save.d) ? 'acct.guestTip' : 'acct.firstTip')}</b></span><em class="lg-go">${t('acct.tipGo')}</em></button><button class="iv-x" data-a="login-x" aria-label="${t('acct.later')}">${ICON.close}</button></span>` : '';
    el.innerHTML = `
      <div class="title">
        <div class="logo"><span class="l1">${t('logo.1')}</span><span class="l2">${t('logo.2')}</span></div>
        <div class="tagline">${t('tagline')}</div>
      </div>
      <div class="menu-btns">
        <button class="btn big gold story-lead" data-a="play">${ICON.play}<span class="xmas-copy"><b>${title}</b><small>${detail}</small></span></button>
        ${dailyButton(this, save, el.day)}
        <div class="menu-pair">
          <button class="btn" data-a="levels" aria-label="${t('menu.levels')}">${ICON.sword}<span>${t('menu.levelShort')}</span><em>${save.storyStars()}★</em></button>
          <button class="btn" data-a="perks" aria-label="${t('menu.perks')}">${ICON.hammer}<span>${t('menu.perkShort')}</span>${save.canBuy() ? `<em class="dot">${save.freeStars()}★</em>` : ''}</button>
        </div>
        <button class="btn xmas-btn xmas-lead" data-a="xmas"><i class="xm-i">${ICON.snow}</i><span>${festival ? t('run.festival', { n: festival.wave + 1 }) : t('menu.xmas')}</span><em>${t('menu.xmasBadge')}</em></button>
        <div class="row">
          <button class="btn sq" data-a="settings" aria-label="${t('menu.settings')}">${ICON.gear}</button>
          <button class="btn sq" data-a="mute" aria-label="${this.app.soundOff() ? t('unmute') : t('mute')}">${this.app.soundOff() ? ICON.muted : ICON.sound}</button>
          <button class="btn sq${appMode() ? ' hidden' : ''}" data-a="full" aria-label="${isFull() ? t('fs.exit') : t('fs.enter')}">${isFull() ? ICON.unfull : ICON.full}</button>
          <button class="btn sq" data-a="help" aria-label="${t('menu.help')}">${ICON.info}</button>
        </div>
      </div>
      <div class="foot">${login || (inv ? this.invite(inv, D) : tip)}<span class="sign">design by wenbo</span></div>
      ${this.app.cloud.available ? `<button class="acct${save.user ? '' : ' guest'}" data-a="account"><i>${ICON.user}</i><span>${save.user ? esc(save.user.name) : t('acct.login')}</span><b class="sync s-${this.app.cloud.state}" data-sync></b></button>` : ''}`;
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'play') cp ? this.app.continueRun(cp) : this.app.play(next);
      else if (a === 'daily') dailyPanel(this, save);
      else if (a === 'levels') this.levels(save);
      else if (a === 'xmas') festival ? this.app.continueRun(festival) : this.app.play(XMAS.id);
      else if (a === 'perks') this.perks(save);
      else if (a === 'settings') this.settings(save, () => this.menu(save));
      else if (a === 'full') this.app.fullscreen();
      else if (a === 'mute') this.app.toggleMute();
      else if (a === 'help') this.help(() => this.menu(save));
      else if (a === 'account') this.account(save);
      else if (a === 'login-x') { this.loginLater = true; this.menu(save); }
      else if (a === 'invite') { this.pickDiff(save, inv.id); this.levels(save); }
      else if (a === 'invite-x') {
        save.seen('invite:' + inv.id);
        el.querySelector('.invite').outerHTML = tip;
        this.toast(t('invite.toast'));
      }
    });
    el.keys = { Enter: () => el.querySelector('[data-a=play]').click() };
    this.show(el);
  }
  // the menu's invitation to the next difficulty (see nextChallenge). It takes the place of the controls tip,
  // which a player this far along no longer needs.
  invite(inv, cur) {
    const N = DIFFS[inv.id];
    return `<span class="invite d-${N.id}"><button class="iv-go" data-a="invite">${this.img('enemy', N.face)}
      <span><b>${t(inv.done ? 'invite.done' : 'invite.easy', { d: cur.name })}${t('invite.try')}<i class="dchip d-${N.id}">${N.name}</i></b><small>${N.invite}</small></span>${ICON.next}</button><button class="iv-x" data-a="invite-x" aria-label="${t('invite.close')}">${ICON.close}</button></span>`;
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
    for (const e of this.root.querySelectorAll('[data-synctxt]')) e.textContent = syncTxt(state);
  }

  // ---------------------------------------------------------------- cloud save: the username is the account
  account(save, switching = false) {
    const cloud = this.app.cloud, el = h('div', 'scr panel-scr');
    const u = switching ? null : save.user;
    el.innerHTML = `<div class="panel narrow acct-panel">
      <div class="ph-head"><button class="btn sq ghost" data-a="back">${ICON.back}</button><h2>${t('acct.title')}</h2></div>
      ${u ? `<div class="who"><i>${ICON.user}</i><div><b>${esc(u.name)}</b><small class="s-${cloud.state}" data-sync data-synctxt>${syncTxt(cloud.state)}</small></div></div>
        <p class="muted">${t('acct.sameName')}</p>
        <div class="col"><button class="btn" data-a="switch">${t('acct.switch')}</button><button class="btn ghost" data-a="logout">${t('acct.logout')}</button></div>`
      : `<p class="muted">${t('acct.intro')}</p>
        <form class="uform"><input type="text" maxlength="${NAME_MAX * 2}" placeholder="${t('acct.placeholder')}" value="${esc(save.user ? '' : save.lastName)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="${t('acct.placeholder')}">
          <button class="btn gold" type="submit">${t('acct.enter')}</button></form>
        <div class="uerr"></div>
        <p class="muted small">${!save.user && hasProgress(save.d) ? t('acct.carry') : t('acct.rule')}</p>`}
    </div>`;
    const back = () => this.menu(save);
    el.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'back') back();
      else if (a === 'switch') this.account(save, true);
      else if (a === 'logout') {
        e.target.closest('button').disabled = true;
        const ok = await cloud.logout();
        this.toast(ok ? t('acct.loggedOut') : t('acct.loggedOutLocal'), ok ? '' : 'warn');
        back();
      }
    });
    el.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = el.querySelector('input'), btn = el.querySelector('form .btn'), err = el.querySelector('.uerr');
      const bad = nameErr(input.value);
      if (bad) { err.textContent = bad; input.focus(); return; }
      input.blur();
      btn.disabled = true; btn.textContent = t('acct.connecting'); err.textContent = '';
      try {
        const r = await cloud.enter(input.value);
        this.toast(t(r.created ? 'acct.created' : 'acct.welcome', { name: esc(r.name) }), 'good');
        back();
      } catch (ex) { err.textContent = ex.message; btn.disabled = false; btn.textContent = t('acct.enter'); }
    });
    this.show(el);
    const input = el.querySelector('input');
    // a desktop keyboard can type right away; on phones the keyboard would cover the panel before it is read
    if (input && !document.documentElement.classList.contains('is-touch')) setTimeout(() => input.focus(), 50);
  }

  help(back) {
    const el = h('div', 'scr panel-scr');
    el.innerHTML = `<div class="panel wide">
      <div class="ph-head"><button class="btn sq ghost" data-a="back">${ICON.back}</button><h2>${t('help.title')}</h2></div>
      <div class="help">
        <div class="hrow"><b>★</b><p>${t('run.explain')} ${t('daily.help')}</p></div>
        ${[1, 2, 3, 4, 5, 6].map((i) => `<div class="hrow"><b>${i}</b><p>${t('help.' + i, { b: BUILD_DWELL, r: REPAIR_DWELL })}</p></div>`).join('\n        ')}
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
        const shown = dress(L, this.app.season); // December: the tutorial card is the snowy night, not the meadow
        const look = (type) => shown.skin?.[type] || type;
        const locked = L.id > save.d.unlocked;
        const st = save.starsOf(diff, L.id);
        const news = levelNews(L, LEVELS.slice(0, i));
        const icons = [...news.towers.map((t) => this.img('tower', t, 'sm')), ...news.enemies.slice(0, 3).map((t) => this.img('enemy', look(t), 'sm'))].join('');
        const medals = DIFF_ORDER.map((k) => `<i class="md d-${k} ${save.starsOf(k, L.id) ? 'on' : ''}" title="${DIFFS[k].name}"></i>`).join('');
        return `<button class="lv th-${shown.theme} ${locked ? 'locked' : ''}" data-id="${L.id}" ${locked ? 'disabled' : ''}>
          <span class="num">${L.id}</span>
          <span class="nm">${shown.name}</span>
          <span class="sub">${shown.sub}</span>
          <span class="news">${locked ? ICON.lock : icons}</span>
          <span class="stars">${stars(st)}<span class="medals">${medals}</span></span>
        </button>`;
      }).join('');
      const tabs = DIFF_ORDER.map((k) => `<button class="${k === diff ? 'on' : ''} d-${k}" data-d="${k}">${DIFFS[k].name}<small>${save.diffStars(k)}★</small></button>`).join('');
      el.innerHTML = `<div class="panel wide lv-panel">
        <div class="ph-head"><button class="btn sq ghost" data-a="back">${ICON.back}</button><h2>${t('levels.title')}</h2>
          <div class="seg dseg">${tabs}</div>
          <span class="pill">${ICON.star}${save.storyStars()} / ${LEVELS.length * 3 * DIFF_ORDER.length}</span></div>
        <div class="ddesc d-${diff}"><b>${D.name}</b>${D.desc}</div>
        <div class="lvgrid">${cards}</div></div>`;
    };
    render();
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-a=back]')) return this.menu(save);
      const d = e.target.closest('[data-d]');
      if (d) { this.pickDiff(save, d.dataset.d); render(); return; }
      const c = e.target.closest('.lv');
      if (c && !c.disabled) this.app.play(+c.dataset.id, save.diff);
    });
    this.show(el);
  }

  // ---------------------------------------------------------------- perks
  perks(save, back = () => this.menu(save)) {
    const el = h('div', 'scr panel-scr');
    const render = () => {
      el.innerHTML = `<div class="panel">
        <div class="ph-head"><button class="btn sq ghost" data-a="back">${ICON.back}</button><h2>${t('perks.title')}</h2><span class="pill">${ICON.star}${t('perks.free', { n: save.freeStars() })}</span></div>
        <p class="muted">${t('perks.intro')}</p>
        <div class="perks">${PERKS.map((p) => {
          const r = save.perkRank(p.id), max = r >= PERK_COST.length, cost = PERK_COST[r];
          return `<div class="perk"><span class="pi">${ICON[p.icon]}</span><div class="pt-txt"><b>${p.name}</b><small>${p.desc}${t('perks.per')}</small>
            <span class="pips">${[0, 1, 2].map((k) => `<i class="${k < r ? 'on' : ''}"></i>`).join('')}</span></div>
            <button class="btn sm ${max ? '' : 'gold'}" data-p="${p.id}" ${max || save.freeStars() < cost ? 'disabled' : ''}>${max ? t('perks.max') : ICON.star + cost}</button></div>`;
        }).join('')}</div>
        <div class="row end"><button class="btn sm ghost" data-a="reset">${t('perks.reset')}</button></div></div>`;
    };
    render();
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-a=back]')) return back();
      if (e.target.closest('[data-a=reset]')) { save.resetPerks(); render(); return; }
      const b = e.target.closest('[data-p]');
      if (b && save.buyPerk(b.dataset.p)) { this.app.sound('upgrade'); render(); }
    });
    el.keys = { Escape: back };
    this.show(el);
  }

  // ---------------------------------------------------------------- settings
  settings(save, back) {
    const s = save.settings;
    const el = h('div', 'scr panel-scr');
    const fsOK = this.app.fullscreenSupported();
    const item = (label, ctrl) => `<div class="si"><label>${label}</label>${ctrl}</div>`;
    const onOff = (k) => `<div class="seg" data-k="${k}"><button class="${s[k] ? 'on' : ''}" data-v="1">${t('on')}</button><button class="${!s[k] ? 'on' : ''}" data-v="0">${t('off')}</button></div>`;
    el.innerHTML = `<div class="panel set-panel">
      <div class="ph-head"><button class="btn sq ghost" data-a="back">${ICON.back}</button><h2>${t('set.title')}</h2></div>
      <div class="set">
        ${item(t('set.lang'), `<div class="seg" data-k="lang">${LANGS.map((k) => `<button class="${lang() === k ? 'on' : ''}" data-v="${k}" lang="${k}">${LANG_NAMES[k]}</button>`).join('')}</div>`)}
        ${item(t('set.quality'), `<div class="seg" data-k="quality">${['auto', 'low', 'medium', 'high'].map((k) => `<button class="${s.quality === k ? 'on' : ''}" data-v="${k}">${t('q.' + k)}</button>`).join('')}</div>`)}
        ${item(`${ICON.music} ${t('set.music')}`, `<input type="range" min="0" max="100" value="${Math.round(s.music * 100)}" data-k="music">`)}
        ${item(`${ICON.sound} ${t('set.sfx')}`, `<input type="range" min="0" max="100" value="${Math.round(s.sfx * 100)}" data-k="sfx">`)}
        ${item(t('set.shake'), onOff('shake'))}
        ${item(t('set.numbers'), onOff('numbers'))}
        ${this.app.platform.features.fullscreen ? item(t('set.full'), `<div>${fsOK ? `<button class="btn sm" data-a="full">${ICON.full}<span>${t('set.fullBtn')}</span></button>` : `<small class="fs-tip">${t('set.fsTip')}</small>`}</div>`) : ''}
        ${item(t('set.save'), save.user ? `<small class="fs-tip">${t('set.loggedIn', { name: esc(save.user.name) })}</small>` : `<div><button class="btn sm danger" data-a="wipe">${t('set.wipe')}</button></div>`)}
      </div>
      <div class="muted small">${t('set.current', { q: this.app.qualityLabel(), r: this.app.resInfo() })}</div></div>`;
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-a=back]')) return back();
      if (e.target.closest('[data-a=full]')) return this.app.fullscreen();
      if (e.target.closest('[data-a=wipe]')) {
        const b = e.target.closest('[data-a=wipe]');
        if (b.dataset.sure) { save.reset(); b.textContent = t('set.wiped'); b.disabled = true; } else { b.dataset.sure = 1; b.textContent = t('set.wipeSure'); }
        return;
      }
      const sb = e.target.closest('.seg button');
      if (sb && sb.parentElement.dataset.k === 'lang') {
        if (sb.dataset.v !== lang()) { this.app.setLanguage(sb.dataset.v); this.settings(save, back); }
        return;
      }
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
    const L = this.app.game.L;
    const cp = !L.daily && save.runFor(L.id, this.app.levelDiff);
    const el = h('div', 'scr panel-scr dim');
    el.innerHTML = `<div class="panel narrow">
      <h2 class="center">${t('pause.title')}</h2>
      <div class="tomorrow">${L.daily ? t('daily.title') : cp ? t(save.stored === false ? 'run.memory' : 'run.inPause', { n: cp.wave }) : t('run.explain')}</div>
      <div class="col">
        <button class="btn big gold" data-a="resume">${ICON.play}<span>${t('pause.resume')}</span></button>
        <button class="btn" data-a="restart">${ICON.retry}<span>${t('pause.restart')}</span></button>
        <button class="btn" data-a="settings">${ICON.gear}<span>${t('set.title')}</span></button>
        <button class="btn" data-a="help">${ICON.info}<span>${t('help.title')}</span></button>
        <button class="btn ghost" data-a="quit">${ICON.home}<span>${t('pause.quit')}</span></button>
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
    const D = L.diff || DIFFS[DEFAULT_DIFF];
    const save = this.app.save, day = localDay();
    const cp = !r.win && !L.daily && save.runFor(L.id, D.id);
    const hasNext = r.win && L.id < LEVELS.length && !L.special;
    const story = save.runFor(), wonToday = save.dailyBest(day);
    const extra = D.id !== 'easy' ? `<div class="rextra"><span>${ICON.wrench} ${t('res.repairs', { n: r.stats.repairs })}</span><span>${ICON.chest} ${t('res.chests', { n: r.stats.chests })}</span></div>` : '';
    const go = {
      next: () => this.app.play(L.id + 1, D.id),
      xmas: () => this.app.play(XMAS.id, D.id),
      retry: () => this.app.continueRun(cp),
      restart: () => this.app.restart(), quit: () => this.app.quit(),
      story: () => story ? this.app.continueRun(story) : this.app.play(save.d.unlocked),
      perks: () => this.perks(save, () => this.result(r)),
      daily: () => dailyPanel(this, save, () => this.result(r)),
    };
    const main = cp ? 'retry' : !r.win ? 'restart' : hasNext ? 'next' : L.daily ? 'story' : 'quit';
    const action = (a, icon, text, cls = '') => {
      const key = a === main ? 'Enter' : a === 'restart' ? 'R' : a === 'quit' ? 'Esc' : '';
      return `<button class="btn ${a === main ? 'big gold' : cls}" data-a="${a}">${ICON[icon]}<span>${text}</span>${key ? `<kbd>${key}</kbd>` : ''}</button>`;
    };
    el.keys = { Enter: go[main], KeyR: go.restart, Escape: go.quit };
    el.innerHTML = `<div class="panel narrow">
      <div class="rtitle">${r.win ? t(L.daily ? 'daily.won' : 'res.win') : t('res.lose')}</div>
      <div class="rsub">${L.special ? '' : L.id + ' · '}${L.name} <i class="dchip d-${D.id}">${L.daily ? t('daily.title') : D.name}</i></div>
      ${r.win && L.daily ? dailySummary(r.award, L.daily.day) : r.win ? `<div class="bigstars">${[0, 1, 2].map((i) => `<i class="bs" style="--d:${0.35 + i * 0.28}s">${ICON.star}</i>`).join('')}</div>` : `<div class="tipbox">${r.tip}</div>`}
      <div class="stats">
        <div><b>${r.stats.kills}</b><span>${t('res.kills')}</span></div>
        <div><b>${r.stats.gold}</b><span>${t('res.gold')}</span></div>
        <div><b>${r.lives}/${r.maxLives}</b><span>${t('res.lives')}</span></div>
        <div><b>${r.time}</b><span>${t('res.time')}</span></div>
      </div>
      ${extra}
      ${r.win && !L.daily && r.newBest ? `<div class="newbest">${t('res.newBest')}</div>` : ''}
      ${r.win && r.nextDiff ? `<div class="newbest">${t('res.nudge', { d: DIFFS[r.nextDiff].name })}</div>` : ''}
      <div class="col result-actions">
        ${hasNext ? action('next', 'next', t('res.next')) : ''}
        ${main === 'story' ? action('story', 'play', story ? t('run.resume', { n: story.wave + 1 }) : t('daily.story')) : ''}
        ${cp ? action('retry', 'retry', t('run.offer', { n: cp.wave + 1 })) : ''}
        ${main === 'restart' ? action('restart', 'retry', t('res.retry')) : ''}
        ${r.win && save.canBuy() ? action('perks', 'hammer', t('menu.perkBuy', { n: save.freeStars() }), 'perk-cta') : ''}
        ${!L.daily && r.win ? action('daily', 'star', wonToday ? tomorrow(day) : t('daily.title') + ' · ' + t('daily.3', { boss: ENEMIES[expedition(day).boss].name }), 'day-cta') : ''}
        ${r.win && L.tutorial && L.skin ? action('xmas', 'snow', t('menu.xmas'), 'xmas-btn') : ''}
        <div class="result-pair">
          ${main !== 'restart' ? action('restart', 'retry', t(cp ? 'run.fresh' : 'res.replay'), 'ghost') : ''}
          ${action('quit', 'home', t('res.menu'), 'ghost')}
        </div>
      </div>
      ${this.app.cloud.available && !this.app.save.user ? `<div class="rsave"><b>${ICON.user}${t('res.saveTitle')}</b><small>${t('res.saveSub')}</small>
        <form class="uform"><input type="text" maxlength="${NAME_MAX * 2}" placeholder="${t('acct.placeholder')}" value="${esc(this.app.save.lastName)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="${t('acct.placeholder')}">
        <button class="btn sm gold" type="submit">${t('res.saveBtn')}</button></form><div class="uerr"></div></div>` : ''}
      </div>`;
    if (r.win) setTimeout(() => el.querySelectorAll('.bs').forEach((s, i) => { if (i < r.stars) { s.classList.add('on'); setTimeout(() => this.app.sound('coin', { rate: 1 + i * 0.2 }), 350 + i * 280); } }), 10);
    el.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (go[a]) go[a](); });
    // guest: save right here (progress made so far, including this level, goes into the account)
    el.addEventListener('submit', async (e) => {
      e.preventDefault();
      const box = el.querySelector('.rsave'), input = box.querySelector('input'), btn = box.querySelector('.btn'), err = box.querySelector('.uerr');
      const bad = nameErr(input.value);
      if (bad) { err.textContent = bad; input.focus(); return; }
      input.blur();
      btn.disabled = true; err.textContent = '';
      try {
        const res = await this.app.cloud.enter(input.value);
        box.classList.add('done');
        box.innerHTML = `<b>${ICON.user}${t('res.saved', { name: esc(res.name) })}</b>`;
        this.app.sound('upgrade');
      } catch (ex) { err.textContent = ex.message; btn.disabled = false; }
    });
    this.show(el);
  }

  // level intro card
  intro(L, news, onDone) {
    const el = h('div', 'intro');
    const D = L.diff || DIFFS[DEFAULT_DIFF];
    // a card for a difficulty with extra rules the player chose over the default (hard)
    const feat = (k) => k === 'choose' ? ['arrow', 'frost', 'cannon'].map((x) => this.img('tower', x, 'sm')).join('') : ['freeze', 'meteor', 'repair'].map((x) => `<i class="itm">${ITEM_ICON[x]}</i>`).join('');
    const cards = [
      ...(news.feats || []).map((k) => `<div class="icard feat"><div class="ik">${t('intro.newFeat')}</div><span class="ficons">${feat(k)}</span><b>${t('feat.' + k)}</b><small>${t('feat.' + k + '.d')}</small></div>`),
      ...(D.id !== DEFAULT_DIFF && D.tags.length && !L.tutorial ? [`<div class="icard dcard d-${D.id}"><div class="ik">${t('intro.diff', { d: D.name })}</div><b>${D.tags.join(' · ')}</b><small>${D.desc}</small></div>`] : []),
      ...news.towers.map((k) => `<div class="icard"><div class="ik">${t('intro.newTower')}</div>${this.img('tower', k)}<b>${TOWERS[k].name}</b><small>${TOWERS[k].role}</small></div>`),
      ...news.enemies.map((k) => `<div class="icard foe"><div class="ik">${t('intro.newEnemy')}</div>${this.img('enemy', foeKey(k))}<b>${foeLabel(k)}</b><small>${foeDesc(k)}</small></div>`),
    ].join('');
    el.innerHTML = `<div class="ititle"><span>${L.special ? '' : t('intro.level', { n: L.id })}${D.id !== DEFAULT_DIFF ? (L.special ? '' : ' · ') + D.name : ''}</span><b>${L.name}</b><em>${L.sub}</em></div>${cards ? `<div class="icards">${cards}</div>` : ''}<div class="iskip">${t('intro.skip1')}<span class="kb-only">${t('intro.skipKb')}</span>${t('intro.skip2')}</div>`;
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
    setTimeout(close, L.tutorial ? 1250 : cards ? 6500 : 3000);
    return close;
  }

  // story ending overlay (gfx/ending.js): letterbox bars, one caption at a time, then the closing card.
  // Skip with its button, Enter or Esc. Returns { line(i), fin(), close() }.
  cinema(kind, onSkip) {
    const el = h('div', `cinema ${kind}`);
    const title = kind === 'xmas'
      ? `<div class="cn-title xm">${t('end.xmas.title')}</div><b>${t('end.xmas.fin')}</b>`
      : `<div class="logo"><span class="l1">${t('logo.1')}</span><span class="l2">${t('logo.2')}</span></div><b>${t('end.main.fin')}</b>`;
    el.innerHTML = `<i class="cn-bar top"></i><i class="cn-bar bot"></i><div class="cn-cap"></div>
      <div class="cn-fin">${title}<small>${t('end.thanks')}</small><em>design by wenbo</em></div>
      <button class="btn sm ghost cn-skip">${t('end.skip')}<kbd>Enter</kbd></button><div class="cn-curtain"></div>`;
    this.root.append(el);
    requestAnimationFrame(() => el.classList.add('in'));
    const cap = el.querySelector('.cn-cap');
    let closed = false;
    const skip = () => { if (!closed) onSkip(); };
    el.querySelector('.cn-skip').addEventListener('click', skip);
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.cineSkip = skip;
    return {
      line: (i) => {
        const old = cap.querySelector('p');
        if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 600); }
        const p = h('p', '', t(`end.${kind}.${i + 1}`));
        cap.append(p);
        requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('in')));
      },
      fin: () => { cap.querySelector('p')?.classList.add('out'); el.classList.add('fin'); },
      close: () => {
        if (closed) return;
        closed = true;
        if (this.cineSkip === skip) this.cineSkip = null;
        el.classList.add('out');
        setTimeout(() => el.remove(), 700);
      },
    };
  }

  // ---------------------------------------------------------------- feedback
  toast(text, kind = '', ms = 2600) {
    const t = h('div', 'toast ' + kind, text);
    this.toastEl.append(t);
    while (this.toastEl.children.length > 3) this.toastEl.firstChild.remove();
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, ms);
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
  // (re)builds the HUD markup; the click handlers live on hudEl itself (constructor), so this can run again
  // after a language change
  buildHud() {
    const H = this.hudEl;
    H.innerHTML = `
      <div class="tl">
        <div class="pill gold-pill"><i>${ICON.coin}</i><b data-r="gold">0</b></div>
        <div class="pill life-pill"><i>${ICON.heart}</i><b data-r="lives">20</b></div>
        <div class="buffs" data-r="buffs"></div>
      </div>
      <div class="tc">
        <div class="wave"><i class="dchip hidden" data-r="dchip"></i><span data-r="waveTxt">${t('hud.prep')}</span><div class="preview" data-r="preview"></div><span class="cd" data-r="cd"></span></div>
        <button class="btn first-menu hidden" data-r="firstMenu" data-a="first-menu">☰ ${t('tut.menu')}</button>
        <button class="btn call gold" data-a="call"><span data-r="callTxt">${t('hud.call')}</span><kbd>Enter</kbd></button>
        <div class="boss hidden" data-r="boss"><span data-r="bossName"></span><div class="bar"><i data-r="bossFill"></i></div></div>
      </div>
      <div class="tr">
        <button class="btn sq hud-b" data-a="speed" aria-label="${t('hud.speed')}"><b data-r="speed">×1</b></button>
        <button class="btn sq hud-b" data-a="mute" data-r="muteBtn" aria-label="${this.app.soundOff() ? t('unmute') : t('mute')}">${this.app.soundOff() ? ICON.muted : ICON.sound}</button>
        <button class="btn sq hud-b" data-a="full" data-r="fullBtn" aria-label="${t('fs.enter')}">${ICON.full}</button>
        <button class="btn sq hud-b" data-a="pause" aria-label="${t('hud.pause')}">${ICON.pause}</button>
        <canvas class="minimap" data-r="mini"></canvas>
      </div>
      <div class="card hidden" data-r="card">
        <div class="cimg" data-r="cimg"></div>
        <div class="cbody">
          <div class="ctop"><b data-r="cname"></b><span class="lvl" data-r="clv"></span><span class="ccost" data-r="ccost"></span></div>
          <div class="cstats" data-r="cstats"></div>
          <div class="cbar"><i data-r="cfill"></i><span data-r="cmsg"></span></div>
        </div>
        <button class="first-card hidden" data-a="first-build" data-r="firstCard" aria-label="${t('tut.buildFirst')}"></button>
        <button class="btn gold cbuy hidden" data-a="buy" data-r="cbuy"><span data-r="cbuyTxt"></span><kbd>E</kbd></button>
        <button class="btn cdemo hidden" data-a="demolish" data-r="cdemo"><span data-r="cdemoTxt"></span><kbd>X</kbd></button>
      </div>
      <div class="hint hidden" data-r="hint" data-a="first-build"><i>${ICON.hand}</i><span data-r="hintTxt"></span></div>
      <button type="button" class="marker hidden" data-r="marker" data-a="guide" aria-label="${t('tut.go')}">${ICON.arrowDown}</button>
      <div class="tags" data-r="tags"></div>
      <div class="items hidden" data-r="items">${Array.from({ length: SHOP.slots }, (_, i) => `<button class="islot empty" data-a="item" data-i="${i}"><i></i><kbd>${i + 1}</kbd></button>`).join('')}</div>
      <div class="keys">${t('hud.keys')}</div>`;
    this.r = {};
    H.querySelectorAll('[data-r]').forEach((e) => { this.r[e.dataset.r] = e; });
    this.cache = {};
    this.tags = new Map();
  }
  // language changed: rebuild the HUD, and the open screen is redrawn by the caller
  relabel() {
    this.buildHud();
    if (this.sim) {
      this.setupLevel(this.sim);
      if (!this.hudEl.classList.contains('hidden')) this.hudShow(true);
    }
  }
  muteState(on) {
    for (const b of this.root.querySelectorAll('.btn.sq[data-a=mute]')) {
      b.innerHTML = on ? ICON.muted : ICON.sound;
      b.setAttribute('aria-label', on ? t('unmute') : t('mute'));
      b.classList.toggle('off', on);
    }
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
      b.setAttribute('aria-label', on ? t('fs.exit') : t('fs.enter'));
    }
  }

  setupLevel(sim) {
    this.sim = sim;
    this.hudEl.classList.toggle('has-shop', !!sim.shop);
    const tg = this.r.tags;
    tg.innerHTML = '';
    this.tags.clear();
    for (const p of sim.pads) {
      const el = h('div', 'tag');
      tg.append(el);
      this.tags.set(p.id, { el, key: '', x: -1, y: -1, vis: null });
    }
    // one price tag under each tower-choice circle
    this.cellTags = new Map();
    for (const p of sim.pads) if (p.cells.length > 1) this.cellTags.set(p.id, p.cells.map(() => { const el = h('div', 'tag cell-tag'); el.style.display = 'none'; tg.append(el); return { el, key: '', vis: false, x: -1, y: -1 }; }));
    this.shopEls = null;
    if (sim.shop) {
      const cells = sim.shop.cells.map(() => { const el = h('div', 'tag shop-tag'); tg.append(el); return { el, key: '', vis: null, x: -1, y: -1 }; });
      const title = h('div', 'tag shop-title', t('shop.title'));
      tg.append(title);
      this.shopEls = { cells, title: { el: title, vis: null, x: -1, y: -1 } };
    }
    this.r.items.classList.toggle('hidden', !sim.shop);
    this.cache._items = null;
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
    chip.className = `dchip d-${D.id} ${D.id === DEFAULT_DIFF ? 'hidden' : ''}`;
    if (sim.L.daily) chip.classList.remove('hidden');
    chip.textContent = sim.L.daily ? t('daily.title') : D.name || '';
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
    this.set('waveTxt', prep ? (sim.wave === 0 ? t('hud.prepPhase') : t('hud.nextWave', { n: nextN, t: sim.waves })) : t('hud.wave', { n: sim.wave, t: sim.waves }));
    this.set('cd', prep && Number.isFinite(sim.prepT) ? Math.ceil(sim.prepT) + 's' : '');
    const pk = `${nextN}`;
    if (this.cache._prev !== pk) {
      this.cache._prev = pk;
      const info = sim.waveInfo(nextN) || [];
      this.r.preview.innerHTML = info.map((g) => {
        const ax = g.affix && g.affix.length ? `<span class="axs">${g.affix.map((a) => `<i style="color:${AFFIXES[a].color}">${AFFIX_ICON[a]}</i>`).join('')}</span>` : '';
        return `<span class="pv ${g.elite ? 'elite' : ''} ${ENEMIES[g.e].boss || g.chief ? 'bossy' : ''}" title="${foeLabel(g.e)}">${this.img('enemy', foeKey(g.e), 'xs')}${ax}<b>${g.n}</b></span>`;
      }).join('');
    }
    this.buffBar(sim);
    const game = this.app.game;
    const guide = !!(prep && sim.L.tutorial && !sim.wave && !sim.stats.built);
    // The first and second suggested pads may be off camera on a phone.
    const target = guide ? sim.pads.find(p => p.id === 'a') :
      game?.tut?.step === 4 && this.focusTarget?.id === 'b' ? this.focusTarget : null;
    this.buildTarget = target?.open && !target.tower && sim.gold >= sim.padAction(target)?.cost ? target : null;
    const guided = !!this.buildTarget;
    if (this.cache._guide !== guided) {
      this.cache._guide = guided;
      this.hudEl.classList.toggle('guided', guided);
    }
    const menu = !!(game?.opening && !this.app.hadPlay);
    if (this.cache._firstMenu !== menu) {
      this.cache._firstMenu = menu;
      this.r.firstMenu.classList.toggle('hidden', !menu);
    }
    const first = guided && game.walk?.pad !== target && sim.builder.onPad !== target && !sim.builder.dwell;
    if (this.cache._first !== first) {
      this.cache._first = first;
      this.hudEl.classList.toggle('first-build', first);
      this.r.firstCard.classList.toggle('hidden', !first);
    }
    const callable = prep && sim.wave < sim.waves && !guide;
    if (this.cache._callVis !== callable) { this.cache._callVis = callable; this.hudEl.querySelector('.call').classList.toggle('hidden', !callable); }
    if (callable) this.set('callTxt', sim.wave === 0 ? t('hud.callFirst') : t('hud.callEarly', { g: Math.max(0, Math.floor(sim.prepT) * 2) }));
    // boss bar
    // boss bar: the real boss first, else the strongest chief alive
    const boss = sim.enemies.find((e) => e.alive && e.def.boss) || sim.enemies.filter((e) => e.alive && e.chief).sort((a, b) => b.maxHp - a.maxHp)[0];
    if (!!boss !== this.cache._boss) { this.cache._boss = !!boss; this.r.boss.classList.toggle('hidden', !boss); }
    if (boss) { this.set('bossName', foeName(boss)); this.r.bossFill.style.width = (100 * boss.hp / boss.maxHp).toFixed(1) + '%'; }
    this.padCard(s);
  }

  // standing in a shop circle: what it sells and the buy progress
  shopCard() {
    const sim = this.sim, b = sim.builder, c = b.shopCell, card = this.r.card;
    if (this.cache._card !== 2) { this.cache._card = 2; card.classList.remove('hidden'); }
    const act = sim.shopAction(c);
    const id = act.item || null;
    const key = 'shop:' + c.kind + ':' + (id || act.kind) + ':' + act.cost;
    if (this.cache._ckey !== key) {
      this.cache._ckey = key;
      this.r.cimg.innerHTML = `<i class="citem" style="--c:${id ? ITEMS[id].color : '#ffd23a'}">${id ? ITEM_ICON[id] : ICON.retry}</i>`;
      this.r.cname.textContent = c.kind === 'refresh' ? t('shop.refresh') : id ? ITEMS[id].name : t('shop.sold');
      this.r.clv.textContent = t('shop.title');
      this.r.ccost.innerHTML = act.cost != null ? `${ICON.coin}<b>${act.cost}</b>` : '';
      this.r.cstats.innerHTML = c.kind === 'refresh' ? t('shop.refreshDesc') : id ? ITEMS[id].desc : t('shop.soldDesc');
    }
    // standing never buys: the button (E) does
    let msg, fill = 0, cls = '';
    if (act.kind === 'sold') { msg = t('shop.soldMsg'); cls = 'lock'; }
    else if (act.kind === 'full') { msg = t('shop.full'); cls = 'deny'; }
    else if (sim.gold < act.cost) { msg = t('pad.poor', { n: act.cost - Math.floor(sim.gold) }); cls = 'deny'; }
    else msg = t(c.kind === 'refresh' ? 'shop.pressRefresh' : 'shop.press');
    this.set('cmsg', msg);
    const can = (act.kind === 'buy' || act.kind === 'refresh') && sim.gold >= act.cost;
    if (this.cache._cbuy !== can) { this.cache._cbuy = can; this.r.cbuy.classList.toggle('hidden', !can); }
    if (can) this.set('cbuyTxt', t(c.kind === 'refresh' ? 'shop.refreshBtn' : 'shop.buyBtn'));
    this.r.cfill.style.transform = `scaleX(${fill.toFixed(3)})`;
    if (this.cache._ccls !== cls) { this.cache._ccls = cls; card.dataset.s = cls; }
  }
  padCard(s) {
    const sim = this.sim, b = sim.builder;
    if (!b.shopCell && this.cache._cbuy) { this.cache._cbuy = false; this.r.cbuy.classList.add('hidden'); }
    // demolish button: standing by a tower (not in the tutorial); armed after the first press
    const dp = !b.shopCell && b.onPad && b.onPad.tower && !sim.L.tutorial ? b.onPad : null;
    const armed = !!(dp && s.demoArm && s.demoArm.pad === dp);
    const dkey = dp ? (armed ? 'A' : 'D') + Math.round(dp.tower.spent * DEMOLISH.refund) : '';
    if (this.cache._cdemo !== dkey) {
      this.cache._cdemo = dkey;
      this.r.cdemo.classList.toggle('hidden', !dp);
      this.r.cdemo.classList.toggle('armed', armed);
      if (dp) this.r.cdemoTxt.textContent = armed ? t('demo.confirm', { n: Math.round(dp.tower.spent * DEMOLISH.refund) }) : t('demo.btn');
    }
    if (b.shopCell) return this.shopCard();
    if (this.cache._card >= 2) { this.cache._card = null; this.cache._ckey = null; }
    const pad = this.cache._first ? this.buildTarget : b.onPad || s.nearPad;

    const card = this.r.card;
    if (!pad) { if (this.cache._card !== 0) { this.cache._card = 0; card.classList.add('hidden'); } return; }
    if (this.cache._card !== 1) { this.cache._card = 1; card.classList.remove('hidden'); }
    const def = pad.def, tw = pad.tower;
    const act = sim.padAction(pad);
    const broken = !!(tw && tw.broken);
    const key = `${pad.id}:${pad.t}:${tw ? tw.lv : -1}:${pad.open}:${broken}`;
    if (this.cache._ckey !== key) {
      this.cache._ckey = key;
      this.r.cimg.innerHTML = this.img('tower', pad.t);
      this.r.cname.textContent = def.name;
      this.r.clv.textContent = !pad.open ? t('pad.locked') : broken ? `Lv${tw.lv + 1} · ${t('pad.broken')}` : tw ? `Lv${tw.lv + 1}${act ? ' → ' + (act.lv + 1) : ' · ' + t('pad.max')}` : t('pad.build');
      this.r.ccost.innerHTML = broken ? `<b class="free">${t('pad.freeRepair')}</b>` : act && pad.open ? `${ICON.coin}<b>${act.cost}</b>` : '';
      this.r.cstats.innerHTML = statLine(pad.t, tw ? tw.lv : -1, act && !broken ? act.lv : null);
    }
    let msg, fill = 0, cls = '';
    if (broken) {
      if (b.onPad !== pad) { msg = t('pad.brokenGo'); cls = 'deny'; }
      else if (b.dwell > 0) { fill = b.dwell; msg = t('pad.repairing'); cls = 'fix'; }
      else { msg = t('pad.standRepair'); cls = 'deny'; }
    } else if (!pad.open) { msg = pad.u != null ? (typeof pad.u === 'number' ? t('pad.unlockWave', { n: pad.u }) : t('pad.unlockAfter', { t: sim.pads.find((q) => q.id === pad.u)?.def.name })) : t('pad.locked'); cls = 'lock'; }
    else if (!act) { msg = def.kind === 'mine' ? t('pad.maxMine', { a: tw.store, b: def.levels[tw.lv].store }) : t('pad.maxed'); cls = 'max'; }
    else if (sim.gold < act.cost && b.lock === pad) { msg = t('pad.poor', { n: act.cost - Math.floor(sim.gold) }); cls = 'deny'; }
    else if (b.onPad !== pad) { msg = tw ? t('pad.goUpgrade') : t('pad.goBuild'); }
    else if (b.lock === pad) { msg = t('pad.leave'); cls = 'lock'; }
    else if (b.blocked) { msg = t('pad.poor', { n: act.cost - Math.floor(sim.gold) }); cls = 'deny'; }
    else if (b.dwell > 0) { fill = b.dwell; msg = tw ? t('pad.upgrading') : t('pad.building'); cls = 'go'; }
    else { msg = Math.hypot(b.vx, b.vz) > 0.9 ? t('pad.still') : t('pad.ready'); }
    if (this.cache._first) {
      msg = t(pad.id === 'a' ? 'tut.buildFirst' : 'tut.buildSecond');
      if (this.cache._buildLabel !== msg) {
        this.cache._buildLabel = msg;
        this.r.firstCard.setAttribute('aria-label', msg);
      }
    }
    if (def.kind === 'mine' && tw && act && !broken) msg += t('pad.stored', { a: tw.store, b: def.levels[tw.lv].store });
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
      const p = it.pad, tw = p.tower;
      const act = sim.padAction(p);
      const split = p.cells.length > 1 && !tw && p.open;
      const near = Math.hypot(p.x - b.x, p.z - b.z) < 7;
      let key, html, cls = 'tag';
      if (tw && tw.broken) { key = 'R'; html = `${ICON.wrench}<b>${t('tag.repair')}</b>`; cls += ' broken'; }
      else if (!p.open) { key = 'L' + p.u; html = `${ICON.lock}<span>${typeof p.u === 'number' ? t('tag.wave', { n: p.u }) : t('tag.locked')}</span>`; cls += ' locked'; }
      else if (split) { key = 'none'; this.cellPrices(p, it.cells); } // the circles carry the prices
      else if (!tw) { const ok = sim.gold >= act.cost; key = 'B' + act.cost + ok; html = `${ICON.coin}<b>${act.cost}</b>`; cls += ok ? ' ok' : ' no'; }
      else if (act && near) { const ok = sim.gold >= act.cost; key = 'U' + act.cost + ok + tw.lv; html = `${ICON.up}<b>${act.cost}</b>`; cls += ' up' + (ok ? ' ok' : ' no'); }
      else if (p.def.kind === 'mine' && tw.store > 0) { key = 'M' + tw.store; html = `${ICON.coin}<b>${tw.store}</b>`; cls += ' mine'; }
      else key = 'none';
      if (!split && this.cellTags.has(p.id)) this.cellPrices(p, null);
      const vis = it.on && key !== 'none' && b.onPad !== p;
      if (vis !== T.vis) { T.vis = vis; T.el.style.display = vis ? '' : 'none'; }
      if (!vis) continue;
      if (key !== T.key) { T.key = key; T.el.className = cls; T.el.innerHTML = html; }
      if (Math.abs(it.x - T.x) > 0.5 || Math.abs(it.y - T.y) > 0.5) { T.x = it.x; T.y = it.y; T.el.style.transform = `translate3d(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px, 0)`; }
    }
  }

  // the price under each circle of a tower choice (red when short of gold, gold when standing in it)
  cellPrices(p, spots) {
    const tags = this.cellTags.get(p.id), sim = this.sim, b = sim.builder;
    tags.forEach((T, i) => {
      const sp = spots && spots[i], vis = !!(sp && sp.on);
      if (vis !== T.vis) { T.vis = vis; T.el.style.display = vis ? '' : 'none'; }
      if (!vis) return;
      const c = p.cells[i], cost = TOWERS[c.t].levels[0].cost, ok = sim.gold >= cost, here = b.cell === c;
      const key = cost + ':' + ok + here;
      if (key !== T.key) { T.key = key; T.el.className = 'tag cell-tag' + (ok ? ' ok' : ' no') + (here ? ' here' : ''); T.el.innerHTML = `${ICON.coin}<b>${cost}</b>`; }
      this.place(T, sp);
    });
  }
  place(T, sp) {
    if (Math.abs(sp.x - T.x) > 0.5 || Math.abs(sp.y - T.y) > 0.5) { T.x = sp.x; T.y = sp.y; T.el.style.transform = `translate3d(${sp.x.toFixed(1)}px, ${sp.y.toFixed(1)}px, 0)`; }
  }
  // shop: the price (or sold) under each circle, the refresh cost under its circle, the name over the stall
  shopTags(spots, top) {
    const E = this.shopEls, sim = this.sim, S = sim.shop, b = sim.builder;
    if (!E) return;
    S.cells.forEach((c, i) => {
      const T = E.cells[i], sp = spots[i], vis = sp.on;
      if (vis !== T.vis) { T.vis = vis; T.el.style.display = vis ? '' : 'none'; }
      if (!vis) return;
      const act = sim.shopAction(c), here = b.shopCell === c;
      let key, html, cls = 'tag shop-tag';
      if (act.kind === 'sold') { key = 'sold'; html = `<span>${t('shop.sold')}</span>`; cls += ' sold'; }
      else {
        const ok = sim.gold >= act.cost;
        key = act.kind + act.cost + ok + here;
        html = (c.kind === 'refresh' ? `<i class="ri">${ICON.retry}</i>` : '') + `${ICON.coin}<b>${act.cost}</b>`;
        cls += (ok ? ' ok' : ' no') + (here ? ' here' : '') + (c.kind === 'refresh' ? ' refresh' : '');
      }
      if (key !== T.key) { T.key = key; T.el.className = cls; T.el.innerHTML = html; }
      this.place(T, sp);
    });
    const T = E.title;
    if (top.on !== T.vis) { T.vis = top.on; T.el.style.display = top.on ? '' : 'none'; }
    if (top.on) this.place(T, top);
  }
  // item slots at the bottom left
  itemBar(sim) {
    const key = sim.items.map((id) => id || '-').join(',');
    if (this.cache._items === key) return;
    this.cache._items = key;
    this.r.items.querySelectorAll('.islot').forEach((el, i) => {
      const id = sim.items[i];
      el.classList.toggle('empty', !id);
      el.style.setProperty('--c', id ? ITEMS[id].color : '');
      el.querySelector('i').innerHTML = id ? ITEM_ICON[id] : '';
      el.setAttribute('aria-label', id ? ITEMS[id].name : t('shop.empty'));
      el.title = id ? `${ITEMS[id].name} · ${ITEMS[id].desc}` : t('shop.empty');
    });
  }

  hint(text) {
    const on = !!text;
    if (this.cache._hint !== text) { this.cache._hint = text; this.r.hint.classList.toggle('hidden', !on); if (on) this.r.hintTxt.innerHTML = text; }
  }
  // tutorial arrow above a spot; when the spot is off screen it sits on the screen edge, pointing at it
  marker(x, y, on, target = null) {
    this.focusTarget = on ? target : null;
    const m = this.r.marker;
    if (this.cache._mk !== on) { this.cache._mk = on; m.classList.toggle('hidden', !on); }
    if (!on) return;
    const W = innerWidth, H = innerHeight;
    // the arrow is drawn ~60px above the point; keep it clear of the top HUD and the hint bubble
    const x0 = 34, x1 = W - 34, y0 = Math.min(120, H * .37);
    const y1 = Math.max(y0 + 8, H - (W <= 560 ? 244 : H <= 480 ? 158 : 188));
    // A central spot on a short phone may project immediately below the Start
    // button. In that case put the clickable arrow beside the pad, pointing in.
    const beside = H <= 500 && Math.abs(x - W / 2) < 124 && y >= 68 && y < 153;
    const inside = !beside && x >= x0 && x <= x1 && y >= y0 && y <= y1;
    if (this.cache._mkEdge !== !inside) { this.cache._mkEdge = !inside; m.classList.toggle('edge', !inside); }
    if (beside) {
      const side = x < W / 2 ? 1 : -1;
      m.style.transform = `translate3d(${(x + side * 64).toFixed(1)}px, ${Math.max(118, y + 24).toFixed(1)}px, 0) rotate(${side * 90}deg)`;
      return;
    }
    if (inside) { m.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; return; }
    // from the screen centre toward the spot, stopped at the safe rectangle
    const cx = W / 2, cy = (y0 + y1) / 2, dx = x - cx, dy = y - cy;
    const k = Math.min(Math.abs(dx) > 1e-3 ? (dx > 0 ? x1 - cx : x0 - cx) / dx : Infinity, Math.abs(dy) > 1e-3 ? (dy > 0 ? y1 - cy : y0 - cy) / dy : Infinity);
    const ang = Math.atan2(dy, dx) * 180 / Math.PI - 90; // the icon points down
    m.style.transform = `translate3d(${(cx + dx * k).toFixed(1)}px, ${(cy + dy * k).toFixed(1)}px, 0) rotate(${ang.toFixed(0)}deg)`;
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
      c.fillStyle = e.big ? '#ff3af0' : e.flying ? '#d0a0ff' : '#ff4a3a';
      const r = e.big ? 3.2 : 1.6;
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
  if (d.kind === 'mine') return row(t('st.income'), (l) => l.income, t('st.gold')) + row(t('st.period'), (l) => l.period, t('st.sec')) + row(t('st.store'), (l) => l.store);
  if (d.kind === 'flame') return row(t('st.dps'), (l) => l.dps) + row(t('st.burn'), (l) => l.burn, t('st.perSec')) + row(t('st.range'), (l) => l.range);
  let s = row(t('st.dmg'), (l) => l.dmg) + row(t('st.rate'), (l) => l.rate, t('st.perSec')) + row(t('st.range'), (l) => l.range);
  if (type === 'cannon') s += row(t('st.splash'), (l) => l.splash);
  if (type === 'frost') s += row(t('st.slow'), (l) => Math.round(l.slow * 100), '%');
  if (type === 'tesla') s += row(t('st.chain'), (l) => l.chain);
  if (type === 'ballista') s += row(t('st.pierce'), (l) => Math.round(l.pierce * 100), '%');
  return s;
}
export { TOWER_ORDER };
