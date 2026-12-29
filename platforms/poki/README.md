# Poki 版本

这个文件夹放 Poki 专用的定制逻辑和提交材料。游戏本体还是 `src/` 里那一份：多语言、静音这类通用改动直接改 `src/`，Poki 版重新构建就会带上。只有 Poki 独有的东西放在这里，这样修一个 bug 不用改两遍。

```
platforms/poki/
  adapter.js        Poki 定制逻辑：接 Poki SDK、关掉云存档和全屏按钮、手机新玩家从第一块石台开始、关掉调试参数
  head.html         构建时插入 <head> 的 Poki SDK 脚本
  submission/       提交材料：缩略图、截图、表单和商店页文案（listing.md）
  dist/             构建出的 index.html（自动生成，不进 git）
  release/          要上传的 cloudhold-poki.zip（自动生成，不进 git）
```

## 构建和测试

```sh
npm run build:poki            # 生成 platforms/poki/dist/index.html 和 release/cloudhold-poki.zip
npm run e2e:poki              # 用假的 PokiSDK 检查事件顺序、广告静音、去广告拦截后能否运行等
npm run build && node tools/poki-assets.mjs   # 重新生成 submission/ 里的缩略图和截图
```

## 和原版的区别（都在 adapter.js 里）

| 项目 | 原版（自建网站） | Poki 版 | 依据 |
|---|---|---|---|
| 云存档 | 用户名登录 + 自己的服务器 | 关闭，只存本地 | Poki 禁止外部请求 |
| 全屏按钮 | 有 | 隐藏 | Poki 页面自带全屏 |
| 首次打开 | 手机新玩家直达石台 | 新玩家用手机或平板进入建塔教学，桌面和回访玩家进入主菜单 | 静音、暂停和跳过介绍不计为开玩 |
| 调试参数 `?level=` `?bot=` `?view=models` | 有 | 忽略 | Poki 要求去掉开发工具 |
| 广告 | 无 | 继续游戏前调用 `commercialBreak()`，播放时静音、禁用输入 | Poki SDK 要求 |
| 鼠标滚轮 | 缩放镜头 | 缩放镜头，并且不让外层 Poki 页面滚动 | Poki 要求不影响外层页面 |

SDK 事件的时机（`src/main.js` 的 `trackPlay` / `adBreak`）：

- `gameplayStart()`：关卡里首次移动、指定建造目标或主动开波后才发，不在加载时发。
- `gameplayStop()`：暂停、关卡结束、回主菜单、切到后台时发。两种事件不会连续重复。
- `commercialBreak()`：本次进入实际玩过之后，从暂停回到游戏、点「下一关 / 再来一次 / 重新开始」、从菜单开始关卡时发。回主菜单不发。
- 广告拦截器屏蔽了 SDK 时，所有调用自动跳过，游戏照常能玩。

## 提交步骤

1. 打开 [Poki for Developers](https://developers.poki.com/)，按「Share your game」表单申请，答案见 `submission/listing.md`，截图用 `submission/screenshot-1~3.png`。
2. 拿到后台权限后，上传 `release/cloudhold-poki.zip`，先用 [Poki Inspector](https://inspector.poki.dev/) 检查。
3. 请求试玩测试（Playtest），每次返回 10 段玩家录屏，看玩家在哪里卡住，改完重新构建再上传。
4. 看完 10 段录屏后，上传缩略图 `submission/thumbnail.png`，跑玩家匹配测试（Player fit test）。合格线：平均游玩 3 分钟以上，25% 以上的玩家玩超过 3 分钟。
5. 达标后跑真实页面测试（Web fit test，约 7 天），目标转化率 65% 以上、平均游玩 5 分钟以上，然后申请终审。

Cloudhold 已在自有网站、CrazyGames、GamePix 和 Playgama 发布。申请时如实填写既有发行记录。若收到独占或买断提议，交由开发者确认条款。

## 还需要你处理的

- [ ] **缩略图**：现在的 `thumbnail.png` 是游戏画面截图，能用来开始测试。Poki 说缩略图是影响点击率的头号因素，建议之后换成主角特写、带动作、背景简洁的图，至少 628×628，不要文字和边框，避开 Poki 背景色 `#83FFE7`。
- [ ] **动态缩略图**：进入软发布（Soft Release）阶段后需要一段几秒的预览视频，到时再做。
- [ ] **英文文案**：游戏内英文是 AI 翻译的，建议找母语者扫一遍，重点是 `src/i18n.js` 里的教学提示和塔、敌人描述。
- [ ] **Poki 条款**：上传前读一遍 [Terms & Conditions](https://app.poki.dev/2024.03.13_Terms_and_Conditions_Poki_for_Developers.pdf)。
