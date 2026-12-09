# GameDistribution 版本

游戏本体还是 `src/` 里那一份。这个目录只放 GameDistribution 要的 SDK 接法。

```
platforms/gamedistribution/
  adapter.js    关云存档和全屏、关掉调试参数。点「开始 / 下一关 / 重试」时调用 gdsdk.showAd()
  head.html     GD_OPTIONS 和 SDK 脚本。gameId 先是占位符，上传前要换成控制台里的 id
  dist/         构建出的 index.html
  release/      cloudhold-gamedistribution.zip，根目录就是 index.html
```

## 构建和测试

```sh
npm run build:gamedistribution
npm run e2e:gamedistribution
```

## 和原版的区别

| 项目 | GameDistribution 版 | 依据 |
|---|---|---|
| 云存档 | 关闭，只存本地 | 平台不允许把玩家带到自己的服务器 |
| 全屏按钮 | 隐藏 | 页面自带全屏 |
| 首次打开 | 主菜单 | 前贴片广告必须由「开始游戏」这次点击触发 |
| 调试参数 | 忽略 | 不把开发工具带上线 |
| 广告 | `gdsdk.showAd()` | 只在开始、下一关、重试。暂停后继续不插广告 |
| 静音 | `SDK_GAME_PAUSE` 期间强制静音 | 广告时不能出游戏声音 |

SDK 没加载、被拦截，或者这次没有广告时，游戏直接继续。

## 提交前

1. 在 [GameDistribution](https://gamedistribution.com/developers) 建好游戏，复制控制台里的 game id。
2. 把 `head.html` 里的 `YOUR_GD_GAME_ID` 换成那个 id，重新构建。
3. 上传 `release/cloudhold-gamedistribution.zip`。如果后台不收压缩包，就上传 `dist/index.html`。
