# 云屿守望 · Cloudhold

在云海上的十座浮岛守卫城堡。点亮起的石台或金色箭头，小匠就会自己跑去建塔。也可以按方向键或拖动移动，站定 3 秒即可建造。

## 1.2.0 手机首局

- 手机和平板新玩家直接看到第一块建塔石台。点金色箭头、提示或建塔卡都能让小匠跑过去。首座箭塔消耗 60 金币，在石台上停留 0.9 秒建成，第一波随后自动开始。后续塔保留原造价和建造时间。按主菜单可以改难度、登录或选择其他玩法。
- 老玩家从主菜单续玩。平台脚本与加载页并行，英雄和怪物图标在第一次显示时生成并缓存。加载、读档、菜单、关卡、移动或建塔操作、首塔和首波分别在浏览器性能面板留下 game: 标记。标记只留在当前页面，静音、暂停和关卡介绍不计为开玩。
- 先运行 npm run build:all，再运行 npm run e2e:mobile，覆盖手机横竖屏、平板、暂停、旋转、回访及平台超时。npm run check:return 验证首座塔的费用和时间、寻路、波次存档及每日关卡。

## 1.1.0 续玩和每日守岛

- 主线和圣诞挑战分别保留一份本机进度。清完一波后保存塔、金币、生命、技能效果、宝箱、陷阱、商店等状态。重新进入时先等待玩家操作。通关后清除对应进度。
- 每日守岛按玩家的本地日期轮换 5 座岛和 4 种袭击，3 波一局，使用固定初始配置。一天内以剩余生命优先、用时次之。同一天刷新纪录只算一次。
- 守岛首胜获得 2 颗天赋星，之后再赢 6 个不同日期各得 1 颗，无需连续。当天新开的主线另加 20 金币。守岛成绩与主线星数独立。
- 延续旧存档键。自营站的关卡、星星、天赋、每日纪录可随账号合并。波次进度留在当前设备。网页平台沿用各自存储，Playgama 使用 Bridge。浏览器禁止写入时只在本页保存。

游戏本身是一个 HTML 文件，不依赖外部资源，直接用浏览器打开就能玩，手机和电脑都行。在线版另有一个很小的云存档服务：输入用户名，换台设备再输入同一个名字就能接着玩。

**在线试玩：** https://td.101.201.237.149.sslip.io/

![主菜单](docs/images/menu.jpg)

![困难难度第 6 关：左上角的塔被爆破鬼炸坏了，小匠得跑过去修](docs/images/battle.jpg)

## 玩法

- 10 个主题关卡，从晨曦村口到暗影王座，逐关引入新塔和新敌人。每关后面的波次明显比前面多、更密、更硬，准备时间更短。
- 每关都有自己的头目（中途，中等和困难有两个）和首领（最后一波），按关卡故事设计，各有本事：史莱姆女王 / 哥布林酋长、甲虫母后 / 稻草人王、头狼 / 冰霜巨人、关隘守将 / 攻城槌、沙暴术士 / 石像巨人、鹰身女妖 / 雷霆巨鹰、双头巨魔 / 峡谷双子、沼泽巨蛙 / 九头蛇、熔岩巨人 / 熔岩魔王、暗影骑士 / 暗影巨龙。漏掉会扣 2~6 点城堡生命。
- 每关还有 1~2 种只在本关出现的敌人：跳跳兔、田鼠、雪怪幼崽、枫叶精、木乃伊、风暴鹰、滚石怪、雾影和毒蛙、火元素、暗影刺客（会冲刺、钻地、闪避、复活、隐身、闪现、怕冰不怕火……）。
- **圣诞挑战**：主菜单的独立关卡（不在十关里，随时能玩，星星单独记录、不解锁关卡）。雪夜工坊地图、圣诞树和礼物堆、圣诞版《铃儿响叮当》背景音乐；专属敌人姜饼人、捣蛋精灵（溜进城堡会偷金币）、雪人兵（碎成滚雪球）、失控驯鹿、礼物怪（拆开跳出精灵），头目胡桃夹子将军，首领坎卜斯。
- **结局动画**：打通第 10 关或圣诞挑战后有一段十几秒的结局：镜头从城堡拉远，晶石光柱冲天，远处的浮岛一座座亮起，烟花齐放，字幕把故事讲完（正传天空由暗转为黎明，圣诞版有驯鹿雪橇飞过）。可以跳过。
- 基础玩法只有一个动作：站上石台 3 秒建这个位置的默认塔，站在塔旁升级。不选塔、不买道具也能通关。
- 进阶：从第 3 关起，小匠走近的空石台旁会出现 2~3 个带塔头像的圈（只从已经出现过的塔里选），想换别的塔就站进那个圈。第一次遇到会有引导。
- 想换塔：站在塔旁，点卡片上的「拆除」，再点一次「确认拆除 +N」才拆（3 秒内不确认自动取消），退还一半花费（第 1 关教学没有）。
- 从第 4 关起，城堡旁有道具商店：3 个道具圈加 1 个刷新圈，站进圈里看清道具，点「购买」才买下，站着不扣钱。道具有冰封、陨石、狂暴号角、城堡修补、炸药包，最多带 3 个；每波开始免费换货，手动刷新每次涨价。
- 7 种塔，每种可升到 3 级：箭塔、加农炮、霜冻塔、雷电塔、巨弩、烈焰塔、金矿。
- 50 多种敌人（含头目和首领），有高护甲的、魔抗高的、会飞的、会治疗的、死后分裂的，还有会炸塔的。
- 击杀敌人掉金币，小匠跑近就能吸走。通关按剩余生命给 1~3 星，星星用来升级「工匠天赋」。
- 三档难度，在「选择关卡 · 难度」页顶部切换，星星按难度分别记录：
  - **简单**：原版战役。
  - **中等**：敌人更强更密；精英带词缀（疾风、坚盾、再生、霸体）；爆破鬼会炸坏防御塔，小匠站在旁边 1 秒就能免费修好；
    精英和 Boss 会掉宝箱，打开随机得到狂暴、冰封、金币雨、疾行、陨石中的一种。
  - **困难**：精英带两个词缀，第 2 波起每波都有爆破鬼，Boss 会摧毁防御塔，准备时间更短。
- 在一个难度里有 3 关拿到 3 星（或者全部通关）后，主菜单底部会邀请你试试下一个难度，点一下就切过去，也可以关掉不再提示。

![选择关卡和难度](docs/images/levels.jpg)

## 操作

| | 手机 | 电脑 |
|---|---|---|
| 移动 | 拖动屏幕（虚拟摇杆） | WASD / 方向键，或按住鼠标拖动 |
| 建造、升级、修理 | 点箭头、石台或塔，或走到目标处站定 | 点击目标或走到目标处 |
| 选塔（空建筑位） | 点或走进石台旁带塔头像的圈 | 同左 |
| 拆塔 | 站在塔旁，点卡片上的「拆除」两次 | X 按两次 |
| 买道具 / 用道具 | 站进商店的圈再点「购买」 / 点左下角的道具 | E / 1、2、3 |
| 开始进攻 / 加速 / 暂停 | 屏幕上方的按钮 | Enter 或空格 / F / P 或 Esc（每波打完马上按 Enter，提前开战的金币奖励最多） |
| 静音 | 主菜单或右上角的喇叭按钮 | M |
| 跳过关卡开场 | 点一下屏幕 | Enter |
| 结算界面 | 点按钮 | Enter 下一关（失败时是再来一次）、R 重玩、Esc 回主菜单 |
| 全屏 | 右上角按钮；iPhone 用 Safari「分享 → 添加到主屏幕」 | 右上角按钮 |

## 云存档

- 主菜单左上角「登录 · 保存进度」，输入用户名就行，没有密码。名字不分大小写和全角半角，2~16 个字。
- 登录前在这台设备上的进度会一起存进这个名字。之后每次过关、买天赋都会自动上传；断网时照常玩，联网后补传。
- 服务器把每次上传和已有的存档合并：关卡和星星只增不减，天赋和难度选择保留较新的修改（各带一个修改计数，取计数大的那份，不看设备时钟）。
  所以知道你名字的人能往里加进度，但删不掉你的进度。名字取得独特一点就好。
- 从本地文件（file://）打开时没有云存档，进度只存在这台设备的浏览器里。

## 本地运行

需要 Node.js 18 或更新的版本。

```sh
npm install
npm run build:all  # 自营站和各平台构建
npm run build   # 生成 dist/index.html（游戏）和 dist/server.mjs（云存档服务）
npm run dev     # 同上，但游戏不压缩，方便调试
npm run serve   # 在 http://127.0.0.1:8791/ 同时提供游戏和云存档，数据存在 ./data
```

只想玩的话，构建后直接用浏览器打开 `dist/index.html`。

调试用的 URL 参数：

| 参数 | 作用 |
|---|---|
| `lang=en` / `lang=zh` | 指定界面语言（默认跟随浏览器语言，设置里也能切换） |
| `level=5&diff=hard&skipIntro=1` | 直接进入困难难度第 5 关，跳过开场 |
| `bot=1` / `bot=casual` | 机器人代打（熟练 / 随意打法） |
| `speed=3` | 游戏速度 |
| `q=low` / `medium` / `high` | 指定画质 |
| `view=models` | 查看所有模型 |

## 测试和平衡工具

| 命令 | 作用 |
|---|---|
| `npm run sim -- --diff all` | 在 Node 里无头运行，两种机器人打完每一关，输出胜负和剩余生命 |
| `node tools/tune.mjs <目标> --diff normal` | 按难度搜索每关的敌人血量系数 |
| `npm run e2e` | 用真实点击和拖动检查难度、修塔、宝箱、全屏等功能 |
| `npm run check:return` | 寻路、315 个波次恢复点、366 天轮换、每日关卡模拟、损坏存档和受限存储 |
| `npm run e2e:return` | 在 6 种屏幕下实测首波、重开页面、失败重试、天赋购买、跨日和重复领奖 |
| `npm run e2e:play` | Enter 开下一波、每关专属的头目、首领和敌人、圣诞挑战、两个结局动画（字幕、跳过）、石台建默认塔和站位圈换塔、拆塔两次确认、商店点按钮才买和道具栏（电脑和手机） |
| `npm run e2e:guide` | 第 1 关找建筑位的引导、游客登录提醒 |
| `node tools/pace.mjs --diff normal` | 每波的敌人血量、同时在场敌人数、开波时没花的金币和掉血，看关卡节奏 |
| `npm run e2e:hints` | 电脑快捷键（结算界面、关卡开场）和主菜单的难度邀请，含各种屏幕尺寸的布局 |
| `npm run test:cloud` | 存档合并规则，以及真实的云存档服务（并发、限流、超大请求、重启） |
| `npm run e2e:cloud` | 两个浏览器模拟两台设备，走一遍登录、同步、断网补传、退出 |
| `npm run e2e:poki` | Poki 版：SDK 事件顺序、广告时静音、直接进关卡、无外部请求、广告拦截时照常运行（先 `npm run build:poki`） |
| `npm run e2e:crazygames` | CrazyGames 版（先 `npm run build:crazygames`） |
| `npm run e2e:gamepix` | GamePix 版（先 `npm run build:gamepix`） |
| `npm run e2e:playgama` | Playgama 版（先 `npm run build:playgama`） |
| `node tools/interact.mjs` | 第 1 关的基础操作检查 |
| `node tools/soak.mjs 10 hard` | 在浏览器里让机器人高速打到结算，检查报错和帧数 |
| `node tools/shot.mjs`、`seq.mjs`、`gallery.mjs` | 截图，输出到 `shots/` |
| `node tools/level-check.mjs` | 检查关卡几何；再用 `tools/level-preview.py` 画俯视图 |

`e2e` 开头的命令要先 `npm run build`。浏览器相关的脚本用 puppeteer-core 驱动本机的 Google Chrome（macOS 默认安装路径）。

## 部署

```sh
npm run deploy
```

默认主机 101.201.237.149，可以用环境变量 `DEPLOY_HOST` 换。脚本做这几件事：

1. 构建，把云存档服务传到 `/opt/cloudhold-api/server.mjs`，安装 systemd 服务 `cloudhold-api`（监听 127.0.0.1:8791）并重启，确认健康检查通过；
2. 把游戏传到 `/srv/tower-defense/index.html`。

上一版分别留在 `/opt/cloudhold-api/server.prev.mjs` 和 `/srv/tower-defense.prev/`，方便回滚。
玩家存档在 `/var/lib/cloudhold/users/`（systemd 的 DynamicUser 实际放在 `/var/lib/private/cloudhold/`），部署不会动它们。

Caddy 需要一次性配置：静态文件由 Caddy 直接提供，游戏页面所在路径下的 `/api/*` 转给云存档服务。

```caddy
td.101.201.237.149.sslip.io {
  encode zstd gzip
  handle /api/* {
    reverse_proxy 127.0.0.1:8791
  }
  handle {
    header Cache-Control "no-cache"
    root * /srv/tower-defense
    file_server
  }
}
```

`http(s)://101.201.237.149/td/` 的 `handle_path /td/*` 块里也是同样的两个 `handle`。

## 网页游戏平台版本

每个平台在 `platforms/<平台名>/` 下有自己的文件夹：`adapter.js` 是这个平台的定制逻辑（接 SDK、关掉不允许的功能），`submission/` 是提交材料。游戏本体只有 `src/` 一份，`node build.mjs --platform <平台名>` 会把 `src/platform.js` 换成该平台的 `adapter.js`，输出到 `platforms/<平台名>/dist/` 和 `release/`。

| 平台 | 构建 | 说明 |
|---|---|---|
| Poki | `npm run build:poki` | [platforms/poki/README.md](platforms/poki/README.md) |
| CrazyGames | `npm run build:crazygames` | [platforms/crazygames/README.md](platforms/crazygames/README.md) |
| GamePix | `npm run build:gamepix` | [platforms/gamepix/README.md](platforms/gamepix/README.md) |
| Playgama | `npm run build:playgama` | [platforms/playgama/README.md](platforms/playgama/README.md) |

发布渠道的调研见 [docs/PUBLISHING-WEB.md](docs/PUBLISHING-WEB.md)。

## 目录

```
src/
  core/       游戏逻辑：模拟、关卡、难度、机器人、存档规则（不依赖 three.js 和 DOM，可以在 Node 里跑）
  gfx/        渲染：地形、模型、特效、后处理、相机
  ui/         菜单和 HUD
  audio/      音效和音乐合成（Web Worker）
  i18n.js     界面语言（中文 / English）和游戏数据的英文版
  platform.js 平台接口的默认实现（自建网站版，什么都不做）
  save.js     本机存档（localStorage）
  cloud.js    云存档同步
  main.js     启动和流程
server/       云存档服务（api.mjs，无第三方依赖）和 systemd 配置
platforms/    各网页游戏平台的定制版本，每个平台一个文件夹（见下文）
tools/        测试、调参、截图脚本
scripts/      部署脚本
docs/         设计笔记 DESIGN.md 和截图
build.mjs     用 esbuild 打包成单个 HTML，以及服务端的单个 JS 文件
```

设计细节和平衡数据见 [docs/DESIGN.md](docs/DESIGN.md)。

design by wenbo

## 版权

© 2026 wenbo，保留所有权利。源代码公开仅供阅读，未经书面许可不得复制、修改、托管或分发，详见 [LICENSE](LICENSE)。游戏内置的 three.js 使用 MIT 许可。
