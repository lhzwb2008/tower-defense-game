// Seasonal dressing. In December the tutorial (level 1) is played on a snowy Christmas night: the Christmas
// theme, music and decorations, and its enemies drawn as the Christmas ones (gingerbread men, elves, the
// nutcracker, Krampus as its boss). Only the look changes: the waves, numbers and tutorial steps stay as tuned.
// Clearing it invites the player straight into the Christmas challenge (ui.js result).
import { t } from './i18n.js';

export const XMAS_SKIN = { slime: 'gingerbread', goblin: 'elf', slimeQueen: 'nutcracker', goblinChief: 'krampus' };
const XMAS_PROPS = [
  { t: 'xtree', x: 13.5, z: 7.6 }, { t: 'gift', x: 14.9, z: 9.2, r: 0.4 }, { t: 'gift', x: 12.2, z: 6.4, r: -0.5 },
  { t: 'xtree', x: 30.4, z: 9.2 }, { t: 'gift', x: 30.6, z: 16.4, r: 0.7 }, { t: 'gift', x: 28.8, z: 16.6, r: -0.2 },
  { t: 'snowman', x: 4, z: 12.8, r: 0.3 },
  { t: 'cane', x: 9.7, z: 3.4 }, { t: 'cane', x: 6.3, z: 3.4 }, { t: 'cane', x: 17.7, z: 5.3 }, { t: 'cane', x: 22.3, z: 5.3 },
  { t: 'lamp', x: 9.8, z: 13.2 }, { t: 'lamp', x: 25.8, z: 11.2 },
];

// 'xmas' or null; over = a forced season ('xmas' | 'none') from a developer switch
export function season(over, now = new Date()) {
  if (over === 'xmas' || over === 'none') return over === 'xmas' ? 'xmas' : null;
  return now.getMonth() === 11 ? 'xmas' : null;
}

// the level as it is played this season (a copy; other levels come back unchanged)
export function dress(L, s) {
  if (s !== 'xmas' || !L || !L.tutorial) return L;
  return { ...L, theme: 'xmas', name: t('xmas1.name'), sub: t('xmas1.sub'), skin: XMAS_SKIN, music: 'xmas', props: [...(L.props || []), ...XMAS_PROPS] };
}
