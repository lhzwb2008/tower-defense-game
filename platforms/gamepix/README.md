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
```

## 和原版的区别

| 项目 | GamePix 版 | 依据 |
|---|---|---|
| 云存档 | 关闭。进度仍写 localStorage，由 SDK 跟 GamePix 玩家同步 | 平台要求用 localStorage，不要自己的服务器 |
| 全屏按钮 | 隐藏 | 页面自带全屏 |
| 首次打开 | 主菜单首先提供主线续玩、每日守岛，另有圣诞挑战 | 先看开机和选关，玩家自己点进去 |
| 语言 | `GamePix.lang()`，没有就用英语 | 按播放器选择的语言 |
| 加载 | `loading` / `loaded` / `gameStart` | 手动生命周期，统计才准 |
| 暂停 | `pause` 强制静音并暂停，`resume` 恢复 | 广告和播放器界面都会发这两个事件 |
| 广告 | 本次访问实际玩过后，在下一关或重试时调用 `ads.interstitial()` | 暂停后继续不插广告 |

SDK 没加载或这次没有广告时，游戏直接继续。

## 提交

上传 `release/cloudhold-gamepix.zip`。后台如果不收压缩包，就上传 `dist/index.html`。说明见 [GamePix SDK](https://partners.gamepix.com/sdk/doc/javascript)。
