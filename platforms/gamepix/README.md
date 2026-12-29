# GamePix 版本

游戏本体还是 `src/` 里那一份。GamePix 的生命周期、暂停和插屏广告接在这里。

```
platforms/gamepix/
  adapter.js    手动上报加载和开玩、暂停时静音、关卡之间播插屏
  head.html     打开 manual lifecycle，并在游戏读存档之前加载 SDK
  submission/   图标 icon.jpg 和封面 cover.jpg
  dist/         构建出的 index.html
  release/      cloudhold-gamepix.zip，根目录就是 index.html
```

## 构建和测试

```sh
npm run build:gamepix
npm run e2e:gamepix
npm run e2e:gamepix:archive -- /path/to/downloaded-build.zip  # 可选，使用官方 SDK 实测每日守岛开局
```

## 和原版的区别

| 项目 | GamePix 版 | 依据 |
|---|---|---|
| 云存档 | 关闭。进度仍写 localStorage，由 SDK 跟 GamePix 玩家同步 | 平台要求用 localStorage，不要自己的服务器 |
| 全屏按钮 | 隐藏 | 页面自带全屏 |
| 首次打开 | 新玩家用手机或平板进入建塔教学，桌面和回访玩家进入主菜单 | 静音、暂停和跳过介绍不计为开玩 |
| 语言 | `GamePix.lang()`，没有就用英语 | 按播放器选择的语言 |
| 加载 | `loading` / `loaded` / `gameStart` | 手动生命周期，统计才准 |
| 声音和暂停 | `pause` 和 `soundOff` 各自保持静音。收到恢复通知后仍遵守玩家设置 | 广告、播放器暂停和独立声音开关都可用 |
| 广告 | 本次访问实际玩过后，在下一关或重试时调用 `ads.interstitial()` | 暂停后继续不插广告 |

SDK 没加载或这次没有广告时，游戏直接继续。

## 提交

1. 上传 `release/cloudhold-gamepix.zip`，确认 Build ready 生成了新的构建号。
2. 通过 Download build 下载这一版 ZIP，运行 `npm run check:gamepix -- /path/to/downloaded-build.zip`。检查根目录入口、版本和 SDK，再逐字节比对本次构建。
3. 在待发布版本预览里确认 LOADED 先于 GAME_START，测试暂停恢复、声音开关以及模拟广告。确认审核后版本已显示 live。
4. 事件约定见 [GamePix SDK](https://partners.gamepix.com/sdk/doc/javascript)。
