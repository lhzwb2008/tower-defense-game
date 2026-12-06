# 云海孤城 · Cloudhold

浮在云海上的 3D 塔防。你操控工匠「小匠」在岛上跑动，在建筑位上站定 3 秒就能建塔，再站一次就能升级，挡住一波波敌人，守住城堡。
整个游戏打包成一个 HTML 文件，不依赖服务器和外部资源，手机和电脑都能玩。

**在线试玩：** https://td.101.201.237.149.sslip.io/

![主菜单](docs/images/menu.jpg)

![困难难度第 6 关：左上角的塔被爆破鬼炸坏了，小匠得跑过去修](docs/images/battle.jpg)

## 玩法

- 10 个主题关卡，从晨曦村口到暗影王座，逐关引入新塔和新敌人，第 5 关和第 10 关有 Boss。
- 7 种塔，每种可升到 3 级：箭塔、加农炮、霜冻塔、雷电塔、巨弩、烈焰塔、金矿。
- 13 种敌人，有高护甲的、魔抗高的、会飞的、会治疗的、死后分裂的，还有会炸塔的。
- 击杀敌人掉金币，小匠跑近就能吸走。通关按剩余生命给 1~3 星，星星用来升级「工匠天赋」。
- 三档难度，在「选择关卡 · 难度」页顶部切换，星星按难度分别记录：
  - **简单**：原版战役。
  - **中等**：敌人更强更密；精英带词缀（疾风、坚盾、再生、霸体）；爆破鬼会炸坏防御塔，小匠站在旁边 1 秒就能免费修好；
    精英和 Boss 会掉宝箱，打开随机得到狂暴、冰封、金币雨、疾行、陨石中的一种。
  - **困难**：精英带两个词缀，第 2 波起每波都有爆破鬼，Boss 会摧毁防御塔，准备时间更短。

![选择关卡和难度](docs/images/levels.jpg)

## 操作

| | 手机 | 电脑 |
|---|---|---|
| 移动 | 拖动屏幕（虚拟摇杆） | WASD / 方向键，或按住鼠标拖动 |
| 建造、升级、修理 | 站在建筑位上不动 | 同左 |
| 开始进攻 / 加速 / 暂停 | 屏幕上方的按钮 | 空格 / F / P 或 Esc |
| 全屏 | 右上角按钮；iPhone 用 Safari「分享 → 添加到主屏幕」 | 右上角按钮 |

## 本地运行

需要 Node.js 18 或更新的版本。

```sh
npm install
npm run build   # 生成 dist/index.html，直接用浏览器打开就能玩
npm run dev     # 同上，但不压缩，方便调试
```

调试用的 URL 参数：

| 参数 | 作用 |
|---|---|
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
| `node tools/interact.mjs` | 第 1 关的基础操作检查 |
| `node tools/soak.mjs 10 hard` | 在浏览器里让机器人高速打到结算，检查报错和帧数 |
| `node tools/shot.mjs`、`seq.mjs`、`gallery.mjs` | 截图，输出到 `shots/` |
| `node tools/level-check.mjs` | 检查关卡几何；再用 `tools/level-preview.py` 画俯视图 |

浏览器相关的脚本用 puppeteer-core 驱动本机的 Google Chrome（macOS 默认安装路径）。

## 部署

```sh
npm run deploy
```

构建后上传到服务器的 `/srv/tower-defense/`（默认主机 101.201.237.149，可以用环境变量 `DEPLOY_HOST` 换），
上一版保留在 `/srv/tower-defense.prev/`，方便回滚。

## 目录

```
src/
  core/     游戏逻辑：模拟、关卡、难度、机器人（不依赖 three.js 和 DOM，可以在 Node 里跑）
  gfx/      渲染：地形、模型、特效、后处理、相机
  ui/       菜单和 HUD
  audio/    音效和音乐合成（Web Worker）
  main.js   启动和流程
tools/      测试、调参、截图脚本
scripts/    部署脚本
docs/       设计笔记 DESIGN.md 和截图
build.mjs   用 esbuild 打包成单个 HTML
```

设计细节和平衡数据见 [docs/DESIGN.md](docs/DESIGN.md)。
