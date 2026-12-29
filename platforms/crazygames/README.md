# CrazyGames 版本

游戏本体还是 `src/` 里那一份。CrazyGames 独有的东西放在这里，修一个 bug 不用改两遍。

```
platforms/crazygames/
  adapter.js        接 CrazyGames SDK v3：关云存档和全屏按钮、手机新玩家从第一块石台开始、
                    关卡之间请求 midgame 广告、跟随平台静音和语言
  head.html         构建时插入 <head> 的 SDK 脚本
  submission/       提交文案（listing.md）。封面和预览视频也放这里
  dist/             构建出的 index.html（自动生成，不进 git）
  release/          cloudhold-crazygames.zip（自动生成，不进 git；后台不收压缩包）
```

## 构建和测试

```sh
npm run build:crazygames       # platforms/crazygames/dist/index.html 和 release/cloudhold-crazygames.zip
npm run e2e:crazygames         # 用假的 SDK 检查加载、广告静音、平台静音、广告被关掉后能否继续
npm run build && npm run assets:crazygames   # 重新生成 submission/ 里的封面和预览视频
```

本地用真 SDK 预览时，用 `localhost` 打开 `dist/index.html`（或加上 `?useLocalSdk=true`）。广告只会显示一块演示遮罩。

## 和原版的区别（都在 adapter.js 里）

| 项目 | 原版（自建网站） | CrazyGames 版 | 依据 |
|---|---|---|---|
| 云存档 | 用户名登录 + 自己的服务器 | 关闭，只存本地 | Basic Launch 不允许外部登录 |
| 全屏按钮 | 有 | 隐藏 | 平台自带全屏，游戏里再做一个会冲突 |
| 首次打开 | 手机新玩家直达石台 | 新玩家用手机或平板进入建塔教学，桌面和回访玩家进入主菜单 | 静音、暂停和跳过介绍不计为开玩 |
| 调试参数 | 有 | 忽略 | 不要把开发工具带上线 |
| 语言 | 浏览器语言 | SDK 的 `locale`，没有就用英语 | 平台要求按系统语言 |
| 静音 | 游戏内按钮 | 平台的 `muteAudio` 优先，游戏内按钮关不掉 | Full Launch 硬性要求 |
| 广告 | 无 | 本次访问实际玩过后，在换关和重试时请求 midgame | 只在关卡之间；Basic Launch 会直接拒绝，游戏照常继续 |
| 切到后台 | 暂停并上报停止 | 不暂停、不上报 | 平台自己处理失焦 |
| 设备 | 靠触摸判断 | 用 SDK 的 desktop / mobile / tablet | 触摸屏笔记本不要显示手机提示 |

SDK 事件的时机（`src/main.js`）：

- `loadingStart()` / `loadingStop()`：SDK 初始化完成后、画面出来时。
- `gameplayStart()`：关卡里首次移动、指定建造目标或主动开波后才发。
- `gameplayStop()`：暂停、关卡结束、回主菜单时发。切到别的标签页不发。
- `requestAd('midgame')`：只有广告真的开始播（`adStarted`）才静音、暂停。没广告、冷却中、Basic Launch 关掉广告时走 `adError`，游戏立刻继续。

## 提交

1. 打开 [CrazyGames Developer Portal](https://developer.crazygames.com/games)，新建游戏。这个后台不收压缩包，上传 `dist/index.html`。
2. 文案用 `submission/listing.md`。封面三张、预览视频两条也在 `submission/`。
3. 用门户里的 Preview 跑一遍，确认能进第 1 关、静音按钮有效、没有登录框。
4. 按 Basic Launch 提交。这个阶段没有广告收入；数据达标后才会邀请做 Full Launch，到时这份构建里的 SDK 已经接好。

Basic Launch 至少上线 7 天，并且要凑满 500 次游玩（先到 500 次也要等满 7 天；21 天还没到 500 次就结束）。前 7 天里可以重启一次 Basic Launch，只有重启之后的数据算数。
