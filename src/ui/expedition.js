import { expedition, localDay } from '../core/daily.js';
import { ENEMIES, TOWERS } from '../core/defs.js';
import { DAILY_DAYS } from '../core/progress.js';
import { t } from '../i18n.js';
import { ICON } from './icons.js';

function prize(save) {
  const n = save.d.daily.length;
  return t(n === 0 ? 'daily.first' : n < DAILY_DAYS ? 'daily.reward' : 'daily.bonus');
}
function personalBest(best) {
  const time = Math.floor(best.seconds / 60) + ':' + String(best.seconds % 60).padStart(2, '0');
  return t('daily.best', { l: best.lives, time });
}
export const tomorrow = day => t('daily.next', { boss: ENEMIES[expedition(day + 1).boss].name });

export function dailyButton(ui, save, day) {
  const D = expedition(day), won = save.dailyBest(day);
  return `<button class="btn daily-lead${won ? ' cleared' : ''}" data-a="daily">
    ${ui.img('enemy', D.boss, D.boss === 'eagle' ? 'roc' : '')}
    <span><b>${t(won ? 'daily.done' : 'daily.title')}</b>
    <small>${won ? tomorrow(day) : t('daily.3', { boss: ENEMIES[D.boss].name })}</small></span>
    <em>${won ? '✓' : save.d.daily.length >= DAILY_DAYS ? '+20' + ICON.coin : (save.d.daily.length ? '+1' : '+2') + ICON.star}</em>
  </button>`;
}

export function dailyPanel(ui, save, back = () => ui.menu(save)) {
  const el = document.createElement('div');
  el.className = 'scr panel-scr dim expedition';
  const D = expedition(), current = save.dailyBest(D.day), n = Math.min(DAILY_DAYS, save.d.daily.length);
  el.day = D.day;
  el.refreshDay = () => dailyPanel(ui, save, back);
  const go = () => {
    if (localDay() !== D.day) { el.refreshDay(); ui.toast(t('daily.reset')); return; }
    ui.app.playDaily(D);
  };
  el.innerHTML = `<div class="panel">
    <div class="ph-head"><button class="btn sq ghost" data-a="back" aria-label="${t('res.menu')}">${ICON.back}</button>
      <h2>${t('daily.title')}</h2></div>
    <div class="raid-map th-${D.theme}">
      <div><small>${t('daily.now', { name: D.name })}</small><b>${ENEMIES[D.boss].name}</b>
        <small>${t('daily.rule')}</small></div>${ui.img('enemy', D.boss, D.boss === 'eagle' ? 'roc' : '')}</div>
    <div class="raid-tip">${ui.img('tower', D.tower)}<span><b>${TOWERS[D.tower].name}</b>${t('daily.tip.' + D.id)}</span></div>
    <div class="raid-reward"><b>${current ? personalBest(current) : prize(save)}</b>
      <div class="stamps">${Array.from({ length: DAILY_DAYS }, (_, i) => `<i class="${i < n ? 'lit' : i === n && !current ? 'upcoming' : ''}">${ICON.star}</i>`).join('')}</div>
      <small>${t(n === DAILY_DAYS ? 'daily.track' : 'daily.count', { n })}</small></div>
    <button class="btn gold big raid-go" data-a="start-daily">${ICON.play} ${t(current ? 'daily.again' : 'daily.play')}</button>
    <div class="tomorrow">${tomorrow(D.day)}</div></div>`;
  el.querySelector('[data-a=back]').onclick = back;
  el.querySelector('[data-a=start-daily]').onclick = go;
  el.keys = { Enter: go, Escape: back };
  ui.show(el);
}

export function dailySummary(award, day) {
  const title = award.added ? t(award.added === 1 ? 'daily.star' : 'daily.stars', { n: award.added }) :
    award.improved ? t('daily.record') : award.best ? personalBest(award.best) : t('daily.done');
  return `<div class="raid-summary"><b>${ICON.star} ${title}</b>
    ${day === localDay() ? `<small>${t('daily.gold')}</small>` : ''}<small>${tomorrow(localDay())}</small></div>`;
}
