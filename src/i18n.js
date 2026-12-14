// UI language: Simplified Chinese (the original text) and English.
// t(key, vars) looks a string up for the current language; {name} placeholders are filled from vars.
// Game data (tower, enemy, level, difficulty, perk names) is written in Chinese in core/*.js, which the
// Node tools and the cloud server also use; localizeData() swaps those fields in place for English and
// restores them for Chinese.
import { TOWERS, ENEMIES, AFFIXES, BUFFS, ITEMS } from './core/defs.js';
import { LEVELS, SPECIALS } from './core/levels.js';
import { DIFFS } from './core/difficulty.js';
import { PERKS } from './core/progress.js';

export const LANGS = ['zh', 'en'];
export const LANG_NAMES = { zh: '中文', en: 'English' };
let cur = 'zh';
export const lang = () => cur;

// [Chinese, English]
const S = {
  title: ['云屿守望 · Cloudhold', 'Cloudhold'],
  'logo.1': ['云屿', 'Cloud'],
  'logo.2': ['守望', 'hold'],
  tagline: ['CLOUDHOLD · 站定三秒，高塔拔地而起', 'STAND STILL · RAISE A TOWER'],
  list: ['、', ', '],
  on: ['开', 'On'],
  off: ['关', 'Off'],

  // boot
  'boot.0': ['正在搭建脚手架…', 'Putting up the scaffolding…'],
  'boot.1': ['正在点亮画布…', 'Lighting the canvas…'],
  'boot.2': ['正在雕刻小匠和他的敌人…', 'Carving Tinker and his foes…'],
  'boot.3': ['正在搭建浮空岛…', 'Raising the floating islands…'],
  'boot.4': ['正在调制音效…', 'Mixing the sounds…'],
  'boot.5': ['准备就绪', 'Ready'],
  'boot.fail': ['启动失败：', 'Failed to start: '],
  'fs.unsupported': ['此浏览器不支持全屏。iPhone 请用 Safari「分享 → 添加到主屏幕」', 'This browser can\'t go fullscreen. On iPhone, use Safari "Share → Add to Home Screen"'],
  'fs.failed': ['无法进入全屏', 'Couldn\'t enter fullscreen'],
  'fs.enter': ['全屏', 'Fullscreen'],
  'fs.exit': ['退出全屏', 'Exit fullscreen'],
  mute: ['静音', 'Mute'],
  unmute: ['取消静音', 'Unmute'],

  // cloud save
  'sync.ok': ['已保存到云端', 'Saved to the cloud'],
  'sync.saving': ['正在保存…', 'Saving…'],
  'sync.offline': ['暂时连不上服务器，联网后会自动保存', 'Can\'t reach the server. Progress uploads once you\'re back online'],
  'net.offline': ['连不上服务器，请检查网络后再试', 'Can\'t reach the server. Check your connection and try again'],
  'net.busy': ['操作太频繁，请稍后再试', 'Too many requests. Please try again in a moment'],
  'net.error': ['服务器出错了（{s}），请稍后再试', 'Server error ({s}). Please try again later'],
  'name.short': ['用户名至少 {n} 个字', 'Usernames need at least {n} characters'],
  'name.long': ['用户名最多 {n} 个字', 'Usernames can have at most {n} characters'],
  'name.chars': ['只能用中文、字母、数字和 _ - ·', 'Use only letters, digits, Chinese and _ - ·'],
  'acct.title': ['云存档', 'Cloud save'],
  'acct.login': ['登录 · 保存进度', 'Log in · Save progress'],
  'acct.sameName': ['换了设备，输入同一个用户名就能接着玩。', 'On another device, enter the same username to keep playing.'],
  'acct.switch': ['换个用户名', 'Use another name'],
  'acct.logout': ['退出登录', 'Log out'],
  'acct.intro': ['输入一个用户名，进度就会保存到云端。换了设备，输入同一个用户名就能接着玩。不需要密码，所以取个别人想不到的名字。',
    'Enter a username and your progress is saved to the cloud. On another device, enter the same name to continue. There is no password, so pick a name nobody would guess.'],
  'acct.placeholder': ['用户名', 'Username'],
  'acct.enter': ['进入', 'Go'],
  'acct.connecting': ['连接中…', 'Connecting…'],
  'acct.carry': ['本机现有的进度会一起存进这个用户名。', 'Progress on this device is saved under this name too.'],
  'acct.rule': ['2~16 个字，可以用中文、字母、数字。', '2–16 characters: letters, digits or Chinese.'],
  'acct.loggedOut': ['已退出登录', 'Logged out'],
  'acct.loggedOutLocal': ['已退出，没上传的进度留在本机', 'Logged out. Progress that didn\'t upload stays on this device'],
  'acct.created': ['已创建存档「{name}」', 'Created the save "{name}"'],
  // login reminders for guests (menu card, result screen)
  'acct.firstTip': ['第一次来？起个用户名，进度自动存到云端，换手机、电脑都能接着玩', 'New here? Pick a username and your progress saves to the cloud, so you can continue on any device'],
  'acct.guestTip': ['进度只存在这台设备上，起个用户名保存到云端', 'Your progress is only on this device. Pick a username to save it to the cloud'],
  'acct.tipGo': ['起个名字', 'Pick a name'],
  'acct.later': ['先不了', 'Not now'],
  'res.saveTitle': ['进度还只存在这台设备上', 'This progress is only on this device'],
  'res.saveSub': ['起个用户名就能保存，换设备输入同一个名字接着玩，不用密码', 'Pick a username to save it. No password: enter the same name on another device to continue'],
  'res.saveBtn': ['保存', 'Save'],
  'res.saved': ['已保存到「{name}」，换设备输入这个名字就能接着玩', 'Saved as "{name}". Enter this name on another device to continue'],
  'acct.welcome': ['欢迎回来，{name}', 'Welcome back, {name}'],

  // main menu
  'menu.tip': ['移动：拖动屏幕 / WASD · 站在建筑位上 {s} 秒建造', 'Move: drag the screen / WASD · Stand on a build spot for {s} s to build'],
  'menu.continue': ['继续故事 · 第 {n} 关', 'Continue Story · Level {n}'],
  'menu.storyHint': ['主线故事 · 共 {m} 个关卡的完整冒险', 'Main story · a full {m}-level adventure'],
  'menu.storyHintCont': ['主线故事 · 已解锁 {n} / {m} 关，通关才是结局', 'Main story · {n} of {m} levels unlocked, finish them all for the ending'],
  'menu.start': ['开始故事模式', 'Start Story Mode'],
  'menu.levels': ['选择关卡 · 难度', 'Levels · Difficulty'],
  'menu.perks': ['工匠天赋', 'Builder Perks'],
  'menu.perksDot': ['可升级', 'New'],
  'menu.settings': ['设置', 'Settings'],
  'menu.help': ['玩法', 'How to play'],
  'invite.done': ['{d}难度已全部通关！', 'You cleared all of {d}! '],
  'invite.easy': ['{d}难度太轻松了？', 'Breezing through {d}? '],
  'invite.try': ['试试', 'Try '],
  'invite.close': ['不再提示', 'Don\'t show again'],
  'invite.toast': ['想挑战时，在「选择关卡」顶部切换难度', 'Switch difficulty at the top of Levels whenever you want a challenge'],

  // help
  'help.title': ['玩法说明', 'How to play'],
  'help.1': ['<strong>移动小匠</strong>：手机拖动屏幕任意位置（虚拟摇杆），电脑用 WASD / 方向键。滚轮或双指缩放视角。',
    '<strong>Move Tinker</strong>: on phones, drag anywhere on the screen (virtual joystick); on computers, use WASD / arrow keys. Scroll or pinch to zoom.'],
  'help.2': ['<strong>建造与升级</strong>：走到发光的建筑位上<em>站稳 {b} 秒</em>，金币足够就会建造防御塔。站上石台建的是这个位置的默认塔；从第 2 关起，石台旁边还有 2～3 个带塔头像的<em>站位圈</em>，想换别的塔就站进那个圈。建好后离开再回来站在塔旁，可以继续升级（最多 3 级）。想换塔：站在塔旁，点卡片上的<em>「拆除」</em>再点一次确认，退还一半花费。',
    '<strong>Build and upgrade</strong>: walk onto a glowing build spot and <em>stand still for {b} s</em>. If you have enough gold, a tower goes up. Standing on the spot builds its default tower; from level 2 there are also 2-3 <em>circles</em> with tower pictures beside it: stand in one to build that tower instead. Step off, then stand next to the tower again to upgrade it (up to level 3). To swap a tower, stand by it and press <em>Demolish</em> on the card twice: you get half its cost back.'],
  'help.3': ['<strong>赚金币</strong>：塔和小匠击败敌人会掉落金币，靠近自动吸取；每波结束时地上的金币会自动飞回。金矿会持续产出金币，存满就停工，记得常去收。',
    '<strong>Earn gold</strong>: defeated enemies drop gold; walk close to collect it. Gold left on the ground flies back to you when a wave ends. Gold Mines keep digging until they are full, so collect often.'],
  'help.4': ['<strong>克制关系</strong>：铁甲兵怕魔法（雷电塔）和巨弩，魔盾卫士怕物理（箭塔、炮塔、巨弩）；飞行单位只有箭塔、霜冻塔、雷电塔、巨弩打得到。',
    '<strong>Counters</strong>: Iron Knights are weak to magic (Lightning Tower) and Ballistas; Spell Wardens are weak to physical damage (Arrow Tower, Cannon, Ballista). Only Arrow, Frost and Lightning Towers and Ballistas can hit flying enemies.'],
  'help.5': ['<strong>解锁</strong>：灰色建筑位会在指定波次或建好某座塔后解锁。提前开战可以拿到额外金币（电脑按 Enter 或空格，越早奖励越多）。每关中途有<em>头目</em>，最后一波有<em>首领</em>，漏掉会扣好几点城堡生命。从第 2 关起，城堡旁有<em>道具商店</em>：站进圈里看清道具，点「购买」（电脑按 E）买下，最多带 3 个道具，点左下角的道具（电脑按 1 / 2 / 3）使用；商店每波免费换货，也可以花金币刷新。',
    '<strong>Unlocks</strong>: grey build spots open at a set wave or after you build a certain tower. Calling a wave early earns bonus gold (press Enter or Space: the sooner, the more). Every level has a <em>mini boss</em> midway and a <em>boss</em> in the last wave, and letting one through costs several castle lives. From level 2 an <em>item shop</em> stands by the castle: stand in a circle to see an item, press Buy (E) to get it, carry up to 3 items and use them from the bottom left (keys 1 / 2 / 3). The stock changes free every wave, or pay to refresh it.'],
  'help.6': ['<strong>难度</strong>：在「选择关卡」顶部切换<em>简单 / 中等 / 困难</em>，每个难度的星星分开计算，都能用来点天赋。中等和困难里：精英怪带<em>词缀</em>（疾风、坚盾、再生、霸体）；<em>爆破鬼</em>会把塔炸坏，坏掉的塔要站到旁边 {r} 秒免费修理；精英和首领会掉<em>宝箱</em>，捡到能触发战鼓、寒潮、金币雨、疾行或流星火雨。困难里首领还会摧毁防御塔。',
    '<strong>Difficulty</strong>: switch between <em>Easy / Normal / Hard</em> at the top of Levels. Stars count separately per difficulty, and all of them go toward perks. On Normal and Hard, elites have <em>traits</em> (Swift, Shielded, Regenerating, Unstoppable); <em>Bomb Imps</em> blow up towers, and standing next to a broken tower for {r} s repairs it for free; elites and bosses drop <em>chests</em> with War Drums, Cold Snap, Gold Rain, Haste or Meteor Shower. On Hard, bosses destroy towers too.'],

  // level select, perks, settings
  'levels.title': ['选择关卡', 'Levels'],
  'perks.title': ['工匠天赋', 'Builder Perks'],
  'perks.free': ['可用 {n}', '{n} to spend'],
  'perks.intro': ['通关获得的星星可以用来强化小匠。随时可以重置并退回全部星星。', 'Spend the stars you earn to power up Tinker. Reset anytime to get every star back.'],
  'perks.per': ['（每级）', ' (per rank)'],
  'perks.max': ['已满级', 'Maxed'],
  'perks.reset': ['重置天赋', 'Reset perks'],
  'set.title': ['设置', 'Settings'],
  'set.lang': ['语言', 'Language'],
  'set.quality': ['画质', 'Graphics'],
  'q.auto': ['自动', 'Auto'],
  'q.low': ['流畅', 'Low'],
  'q.medium': ['均衡', 'Medium'],
  'q.high': ['精美', 'High'],
  'set.music': ['音乐', 'Music'],
  'set.sfx': ['音效', 'Sound'],
  'set.shake': ['镜头震动', 'Screen shake'],
  'set.numbers': ['伤害数字', 'Damage numbers'],
  'set.full': ['全屏', 'Fullscreen'],
  'set.fullBtn': ['切换全屏', 'Toggle fullscreen'],
  'set.fsTip': ['此浏览器不支持网页全屏。iPhone 请用 Safari「分享 → 添加到主屏幕」，从桌面图标打开即全屏。',
    'This browser can\'t go fullscreen. On iPhone, use Safari "Share → Add to Home Screen" and open the game from the icon.'],
  'set.save': ['存档', 'Progress'],
  'set.loggedIn': ['已登录「{name}」，进度自动保存到云端，在主菜单左上角可以切换。', 'Logged in as "{name}". Progress saves to the cloud; switch accounts at the top left of the main menu.'],
  'set.wipe': ['清除进度', 'Clear progress'],
  'set.wipeSure': ['再点一次确认清除', 'Tap again to confirm'],
  'set.wiped': ['已清除', 'Cleared'],
  'set.current': ['当前画质：{q} · 分辨率 {r}', 'Current graphics: {q} · Resolution {r}'],
  'set.auto': ['自动 · ', 'Auto · '],

  // pause, results, level intro
  'pause.title': ['暂停', 'Paused'],
  'pause.resume': ['继续', 'Resume'],
  'pause.restart': ['重新开始', 'Restart'],
  'pause.quit': ['返回主菜单', 'Main menu'],
  'res.win': ['守城成功！', 'Castle defended!'],
  'res.lose': ['城堡失守', 'The castle fell'],
  'res.repairs': ['修理 {n} 次', '{n} repairs'],
  'res.chests': ['宝箱 {n} 个', '{n} chests'],
  'res.kills': ['击败敌人', 'Defeated'],
  'res.gold': ['获得金币', 'Gold earned'],
  'res.lives': ['城堡生命', 'Castle lives'],
  'res.time': ['用时', 'Time'],
  'res.newBest': ['新纪录！获得的星星可用于「工匠天赋」', 'New record! Spend your stars on Builder Perks'],
  'res.nudge': ['敢不敢试试「{d}」难度？在选择关卡顶部切换', 'Up for {d}? Switch at the top of Levels'],
  'res.next': ['下一关', 'Next level'],
  'res.xmasTitle': ['坎卜斯抢走了圣诞礼物！', 'Krampus stole the Christmas presents!'],
  'res.xmasSub': ['圣诞特别关已开启：杀进雪夜工坊，把礼物夺回来', 'The Christmas challenge is open: storm the snowy workshop and win them back'],
  'res.retry': ['再来一次', 'Try again'],
  'res.replay': ['重玩本关', 'Replay'],
  // story endings (gfx/ending.js, ui.cinema)
  'end.main.1': ['很久以前，云海上的每一座浮岛，都由城堡里的一颗晶石守护。', 'Long ago, every island floating on the sea of clouds was kept safe by a crystal in its castle.'],
  'end.main.2': ['暗影巨龙想夺走所有晶石，带着怪物从云海深处杀了出来。', 'The Shadow Dragon wanted every crystal, and came up from the depths of the clouds with its monsters.'],
  'end.main.3': ['小匠拿起扳手，从晨曦村口一路守到暗影王座，一座岛也没有丢。', 'Tinker picked up his wrench and held the line from Dawn Village to the Shadow Throne. Not one island fell.'],
  'end.main.4': ['巨龙坠入云海，黑雾散去。十座浮岛的晶石，又一次亮了起来。', 'The dragon fell into the clouds and the dark mist lifted. The crystals of all ten islands shine again.'],
  'end.main.fin': ['— 完 —', '— The End —'],
  'end.xmas.1': ['平安夜，坎卜斯闯进雪夜工坊，抢走了所有的圣诞礼物。', 'On Christmas Eve, Krampus broke into the Snowy Workshop and stole every last present.'],
  'end.xmas.2': ['小匠守住了工坊，把礼物一件一件夺了回来。', 'Tinker held the workshop and won the presents back, one by one.'],
  'end.xmas.3': ['午夜钟声响起，驯鹿拉着装满礼物的雪橇出发了。', 'At the stroke of midnight, the reindeer set off with a sleigh full of presents.'],
  'end.xmas.4': ['云海上的每一座浮岛，都亮起了圣诞的灯火。', 'Christmas lights came on across every island on the sea of clouds.'],
  'end.xmas.title': ['圣诞快乐', 'Merry Christmas'],
  'end.xmas.fin': ['云屿守望 · 圣诞特别篇', 'Cloudhold · Christmas Special'],
  'end.thanks': ['感谢游玩', 'Thanks for playing'],
  'end.skip': ['跳过', 'Skip'],
  'res.menu': ['主菜单', 'Menu'],
  'intro.diff': ['{d}难度', '{d} mode'],
  'intro.newTower': ['新防御塔', 'New tower'],
  'intro.newEnemy': ['新敌人', 'New enemy'],
  'intro.level': ['第 {n} 关', 'Level {n}'],
  'intro.skip1': ['点击任意处', 'Tap anywhere '],
  'intro.skipKb': ['或按 Enter ', 'or press Enter '],
  'intro.skip2': ['继续', 'to continue'],

  // HUD
  'hud.prep': ['准备', 'Get ready'],
  'hud.prepPhase': ['准备阶段', 'Get ready'],
  'hud.nextWave': ['下一波 {n}/{t}', 'Next wave {n}/{t}'],
  'hud.wave': ['第 {n}/{t} 波', 'Wave {n}/{t}'],
  'hud.call': ['开始进攻', 'Start wave'],
  'hud.callFirst': ['开始进攻 ▶', 'Start wave ▶'],
  'hud.callEarly': ['立即开战 +{g}', 'Call early +{g}'],
  'hud.speed': ['加速', 'Speed'],
  'hud.pause': ['暂停', 'Pause'],
  'hud.keys': ['WASD / 方向键 移动 · Enter / 空格 开战 · 1 2 3 道具 · F 加速 · P 暂停', 'WASD / arrows move · Enter / Space start wave · 1 2 3 items · F speed · P pause'],
  'shop.title': ['道具商店', 'Item Shop'],
  'intro.newFeat': ['新玩法', 'NEW'],
  'feat.choose': ['选择防御塔', 'Pick your tower'],
  'feat.choose.d': ['建筑位旁有几个带头像的圈，走进哪个圈就建哪种塔', 'Circles with tower pictures surround each spot: step into one to build that tower'],
  'feat.shop': ['道具商店', 'Item shop'],
  'feat.shop.d': ['城堡旁的小摊卖冰封、陨石等道具，买下后按 1/2/3 或点按钮使用', 'The stall by the castle sells items like Freeze and Meteor. Buy, then use them with 1/2/3 or their buttons'],
  'guide.chooseGo': ['<b>新玩法：选择防御塔！</b>跟着金色箭头，去那块带圆圈的建筑位看看', '<b>New: pick your tower!</b> Follow the gold arrow to the spot with circles around it'],
  'guide.shopGo': ['<b>道具商店开张了！</b>跟着金色箭头去城堡旁的小摊，看看有什么好东西', '<b>The item shop is open!</b> Follow the gold arrow to the stall by the castle and see what it sells'],
  'guide.choose': ['站上石台就建<b>{d}</b>；想换别的塔，<b>站进旁边带头像的圈</b>', 'Stand on the spot to build the <b>{d}</b>, or <b>stand in a circle</b> beside it for another tower'],
  'guide.chooseIn': ['选中了<b>{n}</b>，站稳 {s} 秒就建好；想换就走进别的圈', '<b>{n}</b> picked: stand still {s} s to build it, or step into another circle'],
  'guide.shop': ['这是<b>道具商店</b>：站进圈里看看卖什么', 'This is the <b>item shop</b>: stand in a circle to see what it sells'],
  'guide.shopIn': ['看清用处后点<b>「购买」</b>，站着不会扣钱', 'Read what it does, then press <b>Buy</b>. Standing costs nothing'],
  'menu.xmas': ['圣诞挑战', 'Christmas Challenge'],
  'menu.xmasHint': ['限时活动 · 独立的单个特别关卡，不是主线', 'Live event · one standalone special level, not the main story'],
  'menu.xmasBadge': ['限时活动', 'Live event'],
  'demo.btn': ['拆除', 'Demolish'],
  'demo.confirm': ['确认拆除 +{n}', 'Confirm +{n}'],
  'g.demolished': ['已拆除 +{n}', 'Demolished +{n}'],
  'shop.sold': ['已售', 'Sold'],
  'shop.soldDesc': ['下一波开始时自动补货，也可以站进刷新圈花金币换一批。', 'Restocks when the next wave starts, or pay at the refresh circle.'],
  'shop.soldMsg': ['已售出，等补货', 'Sold out, wait for restock'],
  'shop.full': ['道具栏满了，先用掉一个', 'Item slots full: use one first'],
  'shop.again': ['离开再站回来可以继续', 'Step out and back in to go again'],
  'shop.buying': ['购买中…', 'Buying…'],
  'shop.press': ['点「购买」才会买下', 'Press Buy to get it'],
  'shop.pressRefresh': ['点「刷新」换一批', 'Press Refresh for new items'],
  'shop.buyBtn': ['购买', 'Buy'],
  'shop.refreshBtn': ['刷新', 'Refresh'],
  'shop.refresh': ['刷新商店', 'Refresh stock'],
  'shop.refreshDesc': ['换一批新道具。每波开始时免费换货；手动刷新每次涨价。', 'Swap in new items. Free at every wave; each paid refresh costs more.'],
  'shop.refreshing': ['刷新中…', 'Refreshing…'],
  'shop.got': ['获得 {n}', 'Got {n}'],
  'shop.empty': ['空道具栏', 'Empty slot'],
  'shop.useTouch': ['道具放进了左下角，点一下就能使用', 'Your item is at the bottom left: tap it to use it'],
  'shop.useKeys': ['道具放进了左下角，按 1 / 2 / 3 或点击使用', 'Your item is at the bottom left: press 1 / 2 / 3 or click it'],

  'item.no.noFoe': ['现在没有敌人，留着等下用', 'No enemies right now, save it'],
  'item.no.fullLife': ['城堡生命是满的', 'The castle is at full life'],
  'item.no.farRoad': ['站到路边才能放炸药包', 'Stand by the road to drop dynamite'],
  'item.no.traps': ['路上的炸药包够多了', 'Enough dynamite on the road already'],
  'pad.locked': ['未解锁', 'Locked'],
  'pad.broken': ['已损坏', 'broken'],
  'pad.max': ['满级', 'max'],
  'pad.build': ['建造', 'Build'],
  'pad.freeRepair': ['免费修理', 'Free repair'],
  'pad.brokenGo': ['被炸坏了！站到塔旁边修理', 'Blown up! Stand next to it to repair'],
  'pad.repairing': ['修理中…', 'Repairing…'],
  'pad.standRepair': ['站稳不动即可修理', 'Stand still to repair'],
  'pad.unlockWave': ['第 {n} 波开始时解锁', 'Unlocks when wave {n} starts'],
  'pad.unlockAfter': ['建成「{t}」后解锁', 'Unlocks after you build the {t}'],
  'pad.maxMine': ['已满级 · 矿口存放 {a}/{b}', 'Max level · Stored {a}/{b}'],
  'pad.maxed': ['已满级', 'Max level'],
  'pad.goUpgrade': ['站到塔旁边升级', 'Stand next to the tower to upgrade'],
  'pad.goBuild': ['站到建筑位上建造', 'Stand on the spot to build'],
  'pad.leave': ['离开后再站上来，可以继续升级', 'Step off and back on to upgrade again'],
  'pad.poor': ['金币不足，还差 {n}', 'Not enough gold: {n} more'],
  'pad.upgrading': ['升级中…', 'Upgrading…'],
  'pad.building': ['建造中…', 'Building…'],
  'pad.still': ['站稳不动即可开工', 'Stand still to start'],
  'pad.ready': ['准备开工…', 'Getting ready…'],
  'pad.stored': [' · 存放 {a}/{b}', ' · Stored {a}/{b}'],
  'tag.repair': ['修理', 'Fix'],
  'tag.wave': ['第{n}波', 'W{n}'],
  'tag.locked': ['待解锁', 'Locked'],
  'st.income': ['产量', 'Yield'],
  'st.gold': ['金', 'g'],
  'st.period': ['间隔', 'Every'],
  'st.sec': ['秒', 's'],
  'st.store': ['存放', 'Storage'],
  'st.dps': ['秒伤', 'DPS'],
  'st.burn': ['灼烧', 'Burn'],
  'st.perSec': ['/秒', '/s'],
  'st.range': ['射程', 'Range'],
  'st.dmg': ['伤害', 'Damage'],
  'st.rate': ['射速', 'Rate'],
  'st.splash': ['爆炸', 'Splash'],
  'st.slow': ['减速', 'Slow'],
  'st.chain': ['连锁', 'Chain'],
  'st.pierce': ['穿甲', 'Pierce'],

  // in-level messages (game.js)
  'g.firstToast': ['站在建筑位上 3 秒即可建造，准备好后点击「开始进攻」', 'Stand on a build spot for 3 s to build. Tap "Start wave" when you\'re ready'],
  'chief.mini': ['{name}头目', '{name} Captain'],
  'chief.king': ['{name}之王', '{name} King'],
  'g.chiefIn': ['头目来袭', 'Mini boss incoming'],
  'g.rally': ['{n}让周围的敌人加速了！', '{n} spurs the enemies around it on!'],
  'g.struck': ['停火！', 'Jammed!'],
  'g.strikeTip': ['{n}会让附近的塔停火一会儿', '{n} jams nearby towers for a while'],
  'g.revive': ['又爬起来了！', 'Back up!'],
  'g.enrage': ['狂暴！', 'Berserk!'],
  'g.dodge': ['闪避', 'Dodge'],
  'g.stole': ['被偷 {n} 金币', '{n} gold stolen'],
  'g.chiefDown': ['击败头目！', 'Mini boss defeated!'],
  'g.chooseTip': ['建筑位旁有几个站位圈，每个圈一种塔：站进哪个圈就建哪座', 'Each circle by the spot is one tower: stand in the circle of the tower you want'],
  'g.bossIn': ['首领来袭', 'Boss incoming'],
  'g.newEnemy': ['新敌人：{n} — {d}', 'New enemy: {n} — {d}'],
  'g.affixes': ['精英词缀 {list}', 'Elite traits: {list}'],
  'g.affix': ['「{n}」{d}', '{n} ({d})'],
  'g.affixSep': ['；', '; '],
  'g.broken': ['炸坏了！', 'Blown up!'],
  'g.brokenToast': ['{t}被炸坏了！站到塔旁边 {s} 秒就能免费修好', 'The {t} got blown up! Stand next to it for {s} s to repair it for free'],
  'g.fixed': ['修好了！', 'Repaired!'],
  'g.chest': ['精英掉落了宝箱！20 秒内跑过去捡起来', 'An elite dropped a chest! Grab it within 20 s'],
  'g.bossDown': ['击败首领！', 'Boss defeated!'],
  'g.crit': ['暴击 {n}', 'Crit {n}'],
  'g.built': ['{t} 建成！', '{t} built!'],
  'g.padOpen': ['新的建筑位已解锁', 'A new build spot is open'],
  'g.newTower': ['新防御塔解锁：<b>{t}</b>（{r}）', 'New tower unlocked: <b>{t}</b> ({r})'],
  'g.wave': ['第 {n} 波', 'Wave {n}'],
  'g.newEnemies': ['新敌人：{list}', 'New: {list}'],
  'g.lastWave': ['最后一波！', 'Final wave!'],
  'g.clear': ['波次完成', 'Wave cleared'],
  'g.bonus': ['奖励 +{n} 金币', 'Bonus +{n} gold'],
  'g.early': ['提前开战奖励 +{n} 金币', 'Early call bonus +{n} gold'],
  'g.stompBreak': ['{boss}踩碎了{list}！快去修', 'The {boss} smashed the {list}! Go fix it'],
  'g.stompStun': ['{boss}震晕了 {n} 座塔！', 'The {boss} stunned {n} towers!'],
  'tip.knight': ['铁甲兵挡住六成物理伤害，多用雷电塔和巨弩对付它们。', 'Iron Knights block 60% of physical damage. Use Lightning Towers and Ballistas.'],
  'tip.warden': ['魔盾卫士几乎不怕魔法，用箭塔、加农炮和巨弩。', 'Spell Wardens shrug off magic. Use Arrow Towers, Cannons and Ballistas.'],
  'tip.wolf': ['野狼跑得很快，在长直道旁建霜冻塔让它们减速。', 'Wolves are fast. Build Frost Towers along long straight roads to slow them.'],
  'tip.bat': ['蝙蝠会直线飞向城堡，地面上的紫色箭头标出了飞行路线，沿途要有箭塔、雷电塔或巨弩。', 'Bats fly straight at the castle; purple arrows on the ground mark their route. Line it with Arrow Towers, Lightning Towers or Ballistas.'],
  'tip.beetle': ['甲虫成群结队，加农炮和雷电塔的范围伤害最有效。', 'Beetles come in swarms. Splash damage from Cannons and Lightning Towers works best.'],
  'tip.ogre': ['巨魔血很厚，提前把巨弩和雷电塔升级。', 'Ogres are very tough. Upgrade Ballistas and Lightning Towers early.'],
  'tip.golem': ['石像巨人会震晕附近的塔，把巨弩建在远处输出。', 'The Stone Golem stuns nearby towers. Build Ballistas far from its path.'],
  'tip.dragon': ['暗影巨龙会飞，集中升级对空的巨弩和雷电塔。', 'The Shadow Dragon flies. Upgrade Ballistas and Lightning Towers, which hit air.'],
  'tip.shaman': ['萨满会治疗同伴，优先用单体高伤害的塔击杀。', 'Shamans heal their allies. Take them out first with strong single-target towers.'],
  'tip.splitter': ['分裂泥怪死后会分裂，烈焰塔和加农炮很克制它。', 'Splitting Oozes split when they die. Flame Towers and Cannons counter them.'],
  'tip.bomber': ['爆破鬼会炸坏防御塔：用射程远的巨弩和箭塔在它靠近前击杀，塔一坏马上去修。', 'Bomb Imps blow up towers. Kill them early with long-range Ballistas and Arrow Towers, and repair right away.'],
  'tip.default': ['多去捡金币，优先建造和升级靠近道路拐角的塔；金矿越早建，收益越高。', 'Pick up more gold, and build and upgrade towers near bends in the road first. The earlier you build a Gold Mine, the more it pays.'],
  'tip.repair': ['好几座塔被炸坏后没修好：塔一冒烟就跑过去站 1 秒，修理是免费的。', 'Several towers stayed broken. When a tower starts smoking, run over and stand next to it for 1 s. Repairs are free.'],
  'skin.slime': ['最普通的小怪：被坎卜斯施了魔法的饼干。', 'The most basic foe: a cookie bewitched by Krampus.'],
  'skin.goblin': ['比姜饼人结实，跑得也快一点。', 'Tougher than gingerbread men, and a bit faster.'],
  'skin.slimeQueen': ['头目。一边走一边召来小姜饼人。', 'Mini boss. Calls up little gingerbread men as it goes.'],
  'skin.goblinChief': ['圣诞夜的黑影！血量掉到一半时吹响号角，周围的敌人跑得更快。', 'The shadow of Christmas night! At half health it sounds a horn and the foes around it speed up.'],
  'xmas1.name': ['雪夜村口', 'Snowy Village'],
  'xmas1.sub': ['第一章 · 圣诞夜学建造', 'Chapter 1 · Christmas Eve Builder'],
  'tut.foes': ['史莱姆', 'Slimes'],
  'tut.foesX': ['姜饼人', 'Gingerbread men'],
  'tut.moveTouch': ['{f}要来了！拖动屏幕移动小匠，<b>跟着金色箭头</b>跑到建筑位', '{f} are coming! Drag to move Tinker and <b>follow the gold arrow</b> to the build spot'],
  'tut.moveKeys': ['{f}要来了！用 WASD / 方向键（或按住鼠标拖动）移动小匠，<b>跟着金色箭头</b>跑到建筑位', '{f} are coming! Move Tinker with WASD / arrow keys (or hold and drag the mouse) and <b>follow the gold arrow</b> to the build spot'],
  'tut.castle': ['这是你要守护的城堡。建筑位是地上的<b>六边形石台</b>，跟着金色箭头走', 'This is the castle you defend. Build spots are the <b>hexagon pads</b> on the ground: follow the gold arrow'],
  'tut.poor': ['金币不够了', 'Not enough gold'],
  'tut.building': ['站着别动…建造中！', 'Stay still… building!'],
  'tut.build': ['站上箭头指着的<b>六边形石台</b>，<b>站稳 3 秒</b>，箭塔拔地而起！', 'Step onto the <b>hexagon pad</b> under the arrow and <b>stand still for 3 s</b>. An Arrow Tower rises!'],
  'tut.call': ['点击上方的「开始进攻」迎战第一波敌人（电脑按 Enter）。每波打完越早开战，奖励的金币越多', 'Tap "Start wave" at the top to face the first wave (or press Enter). The sooner you start the next wave, the more bonus gold'],
  'tut.coins': ['敌人掉落了金币！靠近就能捡起来，用来建造更多防御塔', 'Enemies dropped gold! Walk close to pick it up, then build more towers'],
  'tut.auto': ['箭塔会自动攻击，小匠也会扔扳手帮忙', 'Towers attack on their own, and Tinker throws wrenches to help'],
  'tut.second': ['金币够了，去另一个建筑位再建一座箭塔', 'You have enough gold. Build a second Arrow Tower on the other spot'],
  'tut.upgrade': ['站在已建好的塔旁边 3 秒可以升级（离开后再回来可以继续升级）', 'Stand next to a tower for 3 s to upgrade it (step off and back on to upgrade again)'],
  'tut.mine': ['金矿解锁了！建好后它会不断产出金币，存满会停工，记得常回来收', 'The Gold Mine is open! It keeps making gold until it\'s full, so come back often to collect'],
};

export function t(key, vars) {
  const e = S[key];
  let s = e ? e[cur === 'en' ? 1 : 0] : key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}
export const joinList = (items) => items.join(t('list'));
// The level being played may draw some enemies as others (gfx EnemyLayer skin; the December tutorial's
// gingerbread men are slimes underneath): what the player reads follows the look.
let skin = null;
export const setSkin = (s) => { skin = s || null; };
export const foeKey = (type) => skin?.[type] || type;
export const foeLabel = (type) => ENEMIES[foeKey(type)].name;
export const foeDesc = (type) => (skin?.[type] ? t('skin.' + type) : ENEMIES[type].desc);
// an enemy on screen: chiefs (grown ordinary enemies acting as bosses) get a title
export const foeName = (e) => (e.chief && !ENEMIES[e.type].rank ? t('chief.' + e.chief, { name: foeLabel(e.type) }) : foeLabel(e.type));

// English versions of the game data, keyed like the objects in core/*.js
const EN = {
  towers: {
    arrow: { name: 'Arrow Tower', role: 'Fast single target · Hits air', desc: 'Quick-firing archers that can hit a bit of everything. Fires two arrows at once at level 3.' },
    cannon: { name: 'Cannon', role: 'Splash damage · Ground only', desc: 'Shells explode on impact, great against crowds. Can\'t hit flying enemies. Level 3 shells stun.' },
    frost: { name: 'Frost Tower', role: 'Area slow · Hits air', desc: 'Frost shots slow a group of enemies. At level 3, every fourth shot freezes them solid.' },
    tesla: { name: 'Lightning Tower', role: 'Chain lightning · Magic', desc: 'Lightning jumps between enemies. Magic damage ignores armor and beats Iron Knights.' },
    ballista: { name: 'Ballista', role: 'Long-range pierce · Bonus vs air', desc: 'A heavy crossbow with huge range that ignores most armor. Built for the toughest enemies. Crits at level 3.' },
    flame: { name: 'Flame Tower', role: 'Short-range fire · Ground only', desc: 'Sprays fire ahead, burning a wide area over time. Short range, can\'t hit flying enemies.' },
    mine: { name: 'Gold Mine', role: 'Makes gold · Economy', desc: 'Digs up gold every few seconds and piles it at the entrance. Stops when full, so come back often to collect.' },
  },
  enemies: {
    slime: { name: 'Slime', desc: 'The most basic enemy.' },
    goblin: { name: 'Goblin', desc: 'Tougher than a slime and a bit faster.' },
    beetle: { name: 'Beetle', desc: 'Small, fast and comes in swarms. Splash damage is the answer.' },
    wolf: { name: 'Wolf', desc: 'Very fast. Slow it down with Frost Towers.' },
    knight: { name: 'Iron Knight', desc: 'Heavy armor blocks 60% of physical damage. Use Lightning Towers or Ballistas.' },
    bat: { name: 'Bat', desc: 'Flies straight at the castle. Cannons and Flame Towers can\'t hit it.' },
    shaman: { name: 'Shaman', desc: 'Keeps healing nearby allies. Kill it first!' },
    warden: { name: 'Spell Warden', desc: 'A magic shield blocks 75% of magic damage. Use Arrow Towers, Cannons or Ballistas.' },
    splitter: { name: 'Splitting Ooze', desc: 'Splits into three slimes when it dies.' },
    ogre: { name: 'Ogre', desc: 'A big, tough brute. Costs 3 castle lives if it gets through.' },
    golem: { name: 'Stone Golem', desc: 'Boss. Stomps the ground now and then, stunning nearby towers.' },
    dragon: { name: 'Shadow Dragon', desc: 'Final boss. It flies and summons swarms of bats.' },
    hopper: { name: 'Hop Rabbit', desc: 'Hops along, and every now and then shoots ahead in a burst.' },
    mole: { name: 'Field Mole', desc: 'Dives underground now and then. Nothing can hit it down there.' },
    crow: { name: 'Crow', desc: 'Let loose by the Scarecrow King. It flies.' },
    yeti: { name: 'Yeti Cub', desc: 'Thick fur: immune to slow, freeze and stun.' },
    sprite: { name: 'Maple Sprite', desc: 'Light as a leaf: dodges a third of arrows and bolts, but not shells or lightning.' },
    mummy: { name: 'Mummy', desc: 'Gets back up once with half its life.' },
    hawk: { name: 'Storm Hawk', desc: 'Flies, and dives ahead in bursts.' },
    boulder: { name: 'Rock Roller', desc: 'Curls into a boulder now and then: faster and much tougher while rolling.' },
    wraith: { name: 'Fog Wraith', desc: 'Hides in the mist: only towers close by can target it.' },
    toad: { name: 'Poison Toad', desc: 'Leaps a long way down the road now and then.' },
    snake: { name: 'Hydra Spawn', desc: 'A new head grown by the Hydra. It crawls on by itself.' },
    imp: { name: 'Fire Elemental', desc: 'Flame Towers cannot burn it; Frost Towers deal double damage.' },
    assassin: { name: 'Shadow Assassin', desc: 'Blinks ahead every few seconds.' },
    skeleton: { name: 'Skeleton', desc: 'Raised from the dead by the Death Knight.' },
    slimeQueen: { name: 'Slime Queen', desc: 'Mini boss. Spawns little slimes as she goes.' },
    goblinChief: { name: 'Goblin Chieftain', desc: 'Boss. At half life he blows his horn and the enemies around him speed up.' },
    beetleQueen: { name: 'Beetle Matriarch', desc: 'Mini boss. A hard shell, and a steady stream of beetles.' },
    scarecrow: { name: 'Scarecrow King', desc: 'Boss. Sends out flocks of crows.' },
    alphaWolf: { name: 'Alpha Wolf', desc: 'Mini boss. Howls, and the pack around it speeds up.' },
    frostGiant: { name: 'Frost Giant', desc: 'Boss. Freezes a nearby tower every so often.' },
    general: { name: 'Pass Warlord', desc: 'Mini boss. Enemies near him get extra armor. Take him down first.' },
    ram: { name: 'Battering Ram', desc: 'Boss. Iron plating stops most physical damage; immune to stun and freeze. Costs 6 lives if it gets through. Use Lightning Towers.' },
    sorcerer: { name: 'Sandstorm Sorcerer', desc: 'Mini boss. Wraps the enemies around him in sand shields.' },
    harpy: { name: 'Harpy', desc: 'Mini boss. Flies and summons bats along the way.' },
    eagle: { name: 'Thunder Roc', desc: 'Boss. Flies, and calls down lightning that jams a tower.' },
    twoHead: { name: 'Two-headed Troll', desc: 'Mini boss. Keeps healing, except while burning.' },
    twin: { name: 'Canyon Twins', desc: 'Boss. Two brothers charge down both roads at once; when one falls the other goes berserk.' },
    bigToad: { name: 'Bog Toad', desc: 'Mini boss. Each leap covers a long stretch of road.' },
    hydra: { name: 'Hydra', desc: 'Boss. Heals fast unless it is burning, and grows new heads (Hydra Spawn).' },
    lavaGiant: { name: 'Lava Giant', desc: 'Mini boss. Erupts now and then, stunning nearby towers.' },
    lavaLord: { name: 'Lava Lord', desc: 'Boss. Immune to fire; hurls lava that jams a tower for 3 s.' },
    deathKnight: { name: 'Death Knight', desc: 'Mini boss. Raises the dead as he walks: skeletons follow him.' },
    gingerbread: { name: 'Gingerbread Man', desc: '"You can\'t catch me!" Breaks into a sprint now and then.' },
    elf: { name: 'Naughty Elf', desc: 'Carries a sack for your gold: if it reaches the castle it also steals 25 gold.' },
    snowfoe: { name: 'Snow Trooper', desc: 'Immune to freeze and slow; shatters into three snowballs.' },
    snowball: { name: 'Snowball', desc: 'What is left of a Snow Trooper. It rolls fast.' },
    reindeer: { name: 'Runaway Reindeer', desc: 'Flies, and charges ahead in bursts.' },
    gift: { name: 'Gift Mimic', desc: 'Unwrap it and two Naughty Elves jump out.' },
    nutcracker: { name: 'Nutcracker General', desc: 'Mini boss. Gives the enemies around him armor and drums them into a charge.' },
    krampus: { name: 'Krampus', desc: 'The shadow of Christmas night. He stole the presents, throws Gift Mimics, freezes towers and goes berserk at half life.' },
    bomber: { name: 'Bomb Imp', desc: 'Carries two bombs and targets the most expensive tower nearby. Tinker repairs a broken tower by standing next to it.' },
  },
  affixes: {
    swift: { name: 'Swift', desc: 'moves 45% faster, hold it back with Frost Towers' },
    shield: { name: 'Shielded', desc: 'a shield worth half its life soaks up damage first' },
    regen: { name: 'Regenerating', desc: 'heals 4% of its life per second, but not while burning' },
    unstop: { name: 'Unstoppable', desc: 'immune to slow, freeze and stun' },
  },
  items: {
    freeze: { name: 'Deep Freeze', desc: 'Freezes every enemy for 4 s (mini bosses and bosses 2 s)' },
    meteor: { name: 'Meteor', desc: 'Strikes the enemy closest to the castle: enemies around it lose 50% of their max life (bosses 12%)' },
    rage: { name: 'War Horn', desc: 'All towers attack 60% faster for 12 s' },
    repair: { name: 'Castle Repair', desc: 'Castle lives +3' },
    dynamite: { name: 'Dynamite', desc: "Dropped at Tinker's feet; blows up when an enemy steps on it: enemies around lose 70% of their max life (bosses 15%)" },
  },
  buffs: {
    rage: { name: 'War Drums', desc: 'All towers attack 60% faster for 12 s' },
    freeze: { name: 'Cold Snap', desc: 'Freezes every enemy for 3 s' },
    gold: { name: 'Gold Rain', desc: 'A shower of gold coins' },
    haste: { name: 'Haste', desc: 'Tinker moves 40% faster and builds and repairs twice as fast for 15 s' },
    meteor: { name: 'Meteor Shower', desc: 'Meteors hit every enemy for 25% of its max life' },
  },
  levels: {
    1: { name: 'Dawn Village', sub: 'Chapter 1 · Learn to Build' },
    2: { name: 'Golden Fields', sub: 'Chapter 2 · Every Tower' },
    3: { name: 'Snowy Pines', sub: 'Chapter 3 · Ice and Wolves' },
    4: { name: 'Maple Pass', sub: 'Chapter 4 · Thunder Breaks Armor' },
    5: { name: 'Desert Ruins', sub: 'Chapter 5 · The Golem Wakes' },
    6: { name: 'Storm Cliffs', sub: 'Chapter 6 · Attack from the Sky' },
    7: { name: 'Red Rock Gorges', sub: 'Chapter 7 · Two Fronts' },
    8: { name: 'Misty Marsh', sub: 'Chapter 8 · Cleansing Fire' },
    9: { name: 'Heart of Lava', sub: 'Chapter 9 · Siege from Three Sides' },
    10: { name: 'Shadow Throne', sub: 'Finale · The Dragon Descends' },
    11: { name: 'Christmas Challenge · Snowy Workshop', sub: 'Special level · Win back the presents' },
  },
  diffs: {
    easy: { name: 'Easy', desc: 'The original campaign. Good for learning the game.', tags: [] },
    normal: {
      name: 'Normal', desc: 'Tougher, denser waves; elites have 1 trait; Bomb Imps blow up towers; elites drop chests.',
      tags: ['Elite traits', 'Bomb Imps', 'Chests'], invite: 'New enemy: Bomb Imp · Elite traits · Repairs and chests',
    },
    hard: {
      name: 'Hard', desc: 'Tougher enemies and more elites with 2 traits; Bomb Imps every wave; bosses destroy towers; shorter prep time.',
      tags: ['Double-trait elites', 'Bomb Imps', 'Bosses break towers', 'Chests'], invite: 'Bosses break towers · Double-trait elites · Bomb Imps every wave',
    },
  },
  perks: {
    speed: { name: 'Swift Boots', desc: 'Move speed +8%' },
    dwell: { name: 'Quick Hands', desc: 'Build / upgrade stand time -0.35 s' },
    magnet: { name: 'Coin Magnet', desc: 'Gold pickup range +25%' },
    gold: { name: 'Starting Funds', desc: '+40 starting gold per level' },
    lives: { name: 'Thick Walls', desc: 'Castle lives +2' },
    wrench: { name: 'Master Thrower', desc: 'Wrench damage +40%' },
  },
};

// [object, key in EN, translated fields]
const TABLES = [
  [TOWERS, 'towers', ['name', 'role', 'desc']],
  [ENEMIES, 'enemies', ['name', 'desc']],
  [AFFIXES, 'affixes', ['name', 'desc']],
  [BUFFS, 'buffs', ['name', 'desc']],
  [ITEMS, 'items', ['name', 'desc']],
  [DIFFS, 'diffs', ['name', 'desc', 'tags', 'invite']],
];
const ZH = new Map(); // object -> its original Chinese fields
function swap(obj, en, fields) {
  if (!ZH.has(obj)) ZH.set(obj, Object.fromEntries(fields.filter((f) => f in obj).map((f) => [f, obj[f]])));
  const src = cur === 'en' && en ? en : ZH.get(obj);
  for (const f of fields) if (f in src) obj[f] = src[f];
}
export function localizeData() {
  for (const [table, k, fields] of TABLES) for (const id of Object.keys(table)) swap(table[id], EN[k][id], fields);
  for (const L of [...LEVELS, ...SPECIALS]) swap(L, EN.levels[L.id], ['name', 'sub']);
  for (const p of PERKS) swap(p, EN.perks[p.id], ['name', 'desc']);
}

// URL ?lang= > the player's own choice > what the platform says > browser languages
// (Chinese if the first one listed is Chinese, otherwise English)
export function pickLang({ url, saved, platform } = {}) {
  for (const l of [url, saved, platform]) {
    const s = String(l || '').toLowerCase().slice(0, 2);
    if (LANGS.includes(s)) return s;
  }
  const list = (typeof navigator !== 'undefined' && (navigator.languages?.length ? navigator.languages : [navigator.language])) || [];
  for (const l of list) {
    const s = String(l || '').toLowerCase();
    if (s.startsWith('zh')) return 'zh';
    if (s) return 'en';
  }
  return 'en';
}
export function setLang(l) {
  cur = LANGS.includes(l) ? l : 'en';
  localizeData();
  if (typeof document !== 'undefined') {
    document.documentElement.lang = cur === 'zh' ? 'zh-CN' : 'en';
    document.title = t('title');
  }
}
