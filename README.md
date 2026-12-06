# 云海孤城 · Cloudhold

浮在云海上的 3D 塔防。你操控工匠「小匠」在岛上跑动，在建筑位上站定 3 秒就能建塔，再站一次就能升级，挡住一波波敌人，守住城堡。
游戏本身是一个 HTML 文件，不依赖外部资源，直接用浏览器打开就能玩，手机和电脑都行。在线版另有一个很小的云存档服务：输入用户名，换台设备再输入同一个名字就能接着玩。

**在线试玩：** https://td.101.201.237.149.sslip.io/

![主菜单](docs/images/menu.jpg)

![困难难度第 6 关：左上角的塔被爆破鬼炸坏了，小匠得跑过去修](docs/images/battle.jpg)

## 玩法

- 10 个主题关卡，从晨曦村口到暗影王座，逐关引入新塔和新敌人。每关后面的波次明显比前面多、更密、更硬，准备时间更短。
- 每关都有 Boss：中途有「头目」（放大的精英版小怪，中等和困难有两个），最后一波有「首领」（第 5 关石像巨人、第 10 关暗影巨龙，其余关卡是「XX之王」）。漏掉会扣 2~4 点城堡生命。
- 从第 2 关起，空建筑位上方围着几个站位圈，每圈一种塔（第 2~4 关 2 个，第 5 关起 3 个，只从已经出现过的塔里选）：站进哪个圈，建筑位上就建哪座。
- 每座塔旁边有一个红色拆除圈，站 1.5 秒拆掉，退还一半花费，然后可以重新选塔（第 1 关教学没有）。
- 从第 2 关起，城堡旁有道具商店：3 个道具圈加 1 个刷新圈，站进圈里 1 秒就买。道具有冰封、陨石、狂暴号角、城堡修补、炸药包，最多带 3 个；每波开始免费换货，手动刷新每次涨价。
- 7 种塔，每种可升到 3 级：箭塔、加农炮、霜冻塔、雷电塔、巨弩、烈焰塔、金矿。
- 13 种敌人，有高护甲的、魔抗高的、会飞的、会治疗的、死后分裂的，还有会炸塔的。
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
| 建造、升级、修理 | 站在建筑位上不动 | 同左 |
| 选塔（空建筑位） | 站进建筑位旁想要的那个圈 | 同左 |
| 拆塔 | 站进塔旁的红色拆除圈 | 同左 |
| 买道具 / 用道具 | 站进商店的圈 / 点左下角的道具 | 同左 / 1、2、3 |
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
| `npm run e2e:play` | Enter 开下一波、每关的头目和首领、建筑位旁的站位圈、拆塔、道具商店和道具栏（电脑和手机） |
| `npm run e2e:guide` | 第 1 关找建筑位的引导、游客登录提醒 |
| `node tools/pace.mjs --diff normal` | 每波的敌人血量、同时在场敌人数、开波时没花的金币和掉血，看关卡节奏 |
| `npm run e2e:hints` | 电脑快捷键（结算界面、关卡开场）和主菜单的难度邀请，含各种屏幕尺寸的布局 |
| `npm run test:cloud` | 存档合并规则，以及真实的云存档服务（并发、限流、超大请求、重启） |
| `npm run e2e:cloud` | 两个浏览器模拟两台设备，走一遍登录、同步、断网补传、退出 |
| `npm run e2e:poki` | Poki 版：SDK 事件顺序、广告时静音、直接进关卡、无外部请求、广告拦截时照常运行（先 `npm run build:poki`） |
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
