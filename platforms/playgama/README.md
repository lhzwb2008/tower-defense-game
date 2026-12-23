# Playgama 版本

游戏本体还是 `src/` 里那一份。这里接的是 Playgama Bridge，由它在 Playgama 以及它代发的站点上调用对应的平台 SDK。

```
platforms/playgama/
  adapter.js                         初始化 Bridge、语言、静音、插屏，并把存档转到 Bridge Storage
  head.html                          Bridge 脚本，放在游戏代码之前
  files/playgama-bridge-config.json  插屏配置。构建时会放到 index.html 旁边
  submission/                        横版、竖版和方形封面
  dist/                              index.html 和那份配置
  release/                           cloudhold-playgama.zip，两份文件都在压缩包根目录
```

## 构建和测试

```sh
npm run build:playgama
npm run e2e:playgama:storage  # 用公开 SDK 和独立页面复查 ZIP 中的存档，需联网
npm run e2e:playgama
```

## 和原版的区别

| 项目 | Playgama 版 | 依据 |
|---|---|---|
| 存档 | 启动时 `storage.get`，变更后 `storage.set`。只在编译游戏代码时注入存档接口，保留浏览器原生存储供 SDK 使用 | 审核要求不要把进度只存在 localStorage |
| 云登录 | 关闭 | 不使用自己的账号服务器 |
| 全屏按钮 | 隐藏 | 页面自带全屏 |
| 首次打开 | 主菜单首先提供主线续玩、每日守岛，另有圣诞挑战 | 先看开机和选关，再发 `game_ready` |
| 语言 | `platform.language` | 按平台语言 |
| 设备 | `device.type` | 桌面不要因为触摸屏就改成手机提示 |
| 静音 | 启动时看 `isAudioEnabled`，之后跟 `AUDIO_STATE_CHANGED` | 平台静音不能被游戏里的按钮打开 |
| 暂停 | 跟 `PAUSE_STATE_CHANGED`，切到别的标签页不再自己暂停 | 平台会通知失焦和广告 |
| 广告 | 本次访问实际玩过后，在下一关或重试时调用 `showInterstitial('level_completed')` | 间隔由 Bridge 控制，太密的调用会被跳过 |

Bridge 没加载，或者这次广告被跳过（`failed`）时，游戏直接继续。

## 提交

上传 `release/cloudhold-playgama.zip`。压缩包根目录必须同时有 `index.html` 和 `playgama-bridge-config.json`，Bridge 会按这个相对路径读配置。说明见 [Playgama Bridge](https://wiki.playgama.com/playgama/bridge-sdk/setup)。
