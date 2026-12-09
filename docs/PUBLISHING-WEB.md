# 云屿守望：海外网页游戏平台发布调研

调研时间：2026 年 12 月。目标是以中国大陆个人身份、尽量零成本，把游戏发到海外网页游戏平台，用真实玩家数据判断值不值得继续投入。平台条款变化很快，签约和填收款信息前请以各平台官方页面为准。

## 1. 结论

1. **大陆个人身份可以发。** 下面列的主流平台都不限制开发者国籍。CrazyGames 的 FAQ 写明接受所有国家的投稿；Poki、GamePix、GameDistribution、Playgama、itch.io 也没有地区限制。收款用国内银行的美元账户收电汇，或者用 PayPal、Payoneer，都能走通。
2. **发布本身全部免费。** 唯一的成本是时间：主要是英文化、去掉自建云存档、做封面图。
3. **先用 Poki 免费测试，再决定独占还是多平台。** Poki 的试玩测试和数据测试都免费、可以反复做，几天内就能知道玩家平均玩几分钟。Poki 的好合同是网页独占（Steam 和手机商店不受影响）。游戏如果已经在其他网页平台上线，Poki 只会给一次性买断费，所以要先测 Poki，再去别的平台。
4. **Poki 不要的话，走「一个 SDK 发多家」。** CrazyGames 的 Basic Launch 不需要接 SDK，可以直接拿数据。之后用 Playgama Bridge 接一次 SDK，同时覆盖 CrazyGames、GameDistribution、Y8、YouTube Playables、MSN 等 20 多个平台。
5. **国内渠道（微信、抖音小游戏）以后再说。** 它们需要软著。软著个人自己申请不收费，大约 1 到 2 个月下证，可以现在就顺手申请，给以后留条路。

## 2. 平台对比

| 平台 | 类型 | 独占 | 开发者分成 | 收款 | 需要接 SDK | 说明 |
|---|---|---|---|---|---|---|
| **Poki** | 精选门户，月活约 1 亿 | 默认网页独占 5 年；非独占只给一次性买断费 | Poki 带来的玩家五五分；玩家直接访问你的游戏，收入 100% 归你 | 上线后在后台设置，方式未公开 | 测试阶段不用；签约后要接 Poki SDK | 测试免费、可以反复做，最适合零成本验证 |
| **CrazyGames** | 门户，月活 5000 万以上 | 不要求，独占另有奖励 | 未公开 | Tipalti 月结，满 €100 支付：电汇 / PayPal 等 | Basic Launch 不用；Full Launch 必须接 | 两阶段上线，先给小流量测数据 |
| **GameDistribution** | 分发网络，自称覆盖 4000 多个站点 | 非独占，但各平台的版本必须保持一致 | 净收入的 33% | 满 €100，月报后 60 天内付 | 必须接 | 一次上传，分发到大量小站 |
| **GamePix** | 门户 + 分发网络（Xsolla 旗下） | 非独占 | 净收入的 50% | Tipalti，月底后约 60 天，满 €100 | 要接 | 审核约两周 |
| **Playgama** | 门户 + 分发网络 + Bridge SDK | 非独占 | playgama.com 站内 50%；合作平台 70% / 80% / 90% 阶梯 | 满 $100：PayPal / 银行 / Wise / 加密货币 | 要接 Bridge | 用自己的主账号代发 YouTube Playables、MSN 等平台，不用你逐个注册 |
| **itch.io** | 独立游戏商店和社区 | 无 | 平台抽成可以自己设，默认 10% | PayPal / Payoneer | 不用 | 不能放广告；适合免费试玩、收打赏、参加 Game Jam |
| GameMonetize | 分发网络 | 非独占 | 未细查 | PayPal 满 $30，所有国家都可以 | 要接 | 流量质量一般，可以放在最后 |

来源：
- [Poki 合作方式](https://developers.poki.com/guide/revenue-deal-types)、[Poki 分成说明](https://developers.poki.com/guide/working-with-poki)
- [CrazyGames 文档](https://docs.crazygames.com/)、[收款说明](https://docs.crazygames.com/payouts/)、[FAQ](https://docs.crazygames.com/faq/)
- [GamePix 开发者说明](https://partners.gamepix.com/llms.txt)
- [Playgama Bridge](https://github.com/playgama/bridge)
- [itch.io 收款文档](https://itch.io/docs/creators/payments)
- GameDistribution 的 33% 和 Playgama 的阶梯分成，转引自 [Playgama 的对比文章](https://playgama.com/blog/business-faqs/poki-vs-crazygames-vs-gamedistribution-revenue-share/)。这篇文章是 Playgama 写的，会推荐它自己的平台。

### Poki 的测试流程

参考：[How testing works](https://developers.poki.com/guide/how-testing-works)

1. **上传版本。** 原型也可以，先过内容审核。
2. **试玩测试（Playtest）。** 每次返回 10 段真实玩家的录屏，附带按键记录和控制台输出，通常几分钟到几小时就有结果，可以反复做。
3. **玩家匹配测试（Player fit test）。** 500 个玩家来玩，只统计游玩时长。合格线是平均 3 分钟以上，并且 25% 以上的玩家玩超过 3 分钟。这一步需要游戏缩略图，每次约 5 小时，每天最多 2 次。
4. **真实页面测试（Web fit test）。** 游戏出现在真实的分类页上，统计点击率、停留时间和点击后真正开始玩的比例（转化率），约 7 天。
5. **人工终审。** 1 到 2 周出结果。通过后，从签约到全球上线大约还要 2 到 3 个月。

Poki 建议的目标是：转化率 65% 以上，平均游玩 5 分钟以上（经营、模拟类 10 分钟以上）。站内平均水平约为 70% 转化率、6 分钟以上游玩时长。

### CrazyGames 的两阶段上线

参考：[文档首页](https://docs.crazygames.com/)、[要求](https://docs.crazygames.com/requirements/intro/)

- **Basic Launch：** 不用接 SDK，没有广告收入。小范围上线，持续 7 到 21 天，需要至少 7 天并且达到 500 次游玩。按平均游玩时长、留存、转化率和点击率，和站内其他游戏比较。
- **Full Launch：** 数据达标后受邀进入。要求接 SDK，广告只能通过 SDK 投放，不能有外部登录，进度要绑定 CrazyGames 账号，打开后要直接进入游戏。开通广告分成。
- **体积限制：** 首次下载不超过 50MB。云屿守望只有 832KB，远低于各平台限制（Poki 建议首次加载 5MB 以内）。

## 3. 推荐路线

### 第 0 步：准备（1 到 2 周，零成本）

| 事项 | 原因 |
|---|---|
| **加英文**，以后再加其他语言 | 这些平台的玩家主要在欧美，源码里现在有约 250 处中文字符串，还没有多语言支持 |
| **去掉用户名云存档和 `/api` 请求**，只用 localStorage | 平台不允许外部登录，自己的服务器也会被当成外部请求。以后改用各平台 SDK 自带的存档 |
| **缩短上手时间**：打开后几秒内就能开始第一关 | Poki 和 CrazyGames 都把"点开后有没有真正开始玩"当成核心指标 |
| **加静音按钮** | CrazyGames Full Launch 的硬性要求，Poki 也会检查 |
| **去掉外链和自己的广告** | 各平台都禁止 |
| **做缩略图和封面**（可以用游戏截图加标题） | Poki 的玩家匹配测试需要缩略图，CrazyGames 要求封面图 |
| **版权自查**：已确认没有直接复制参考游戏的代码（只有 3 行通用写法相同），参考文件已移出仓库；构建产物保留了 three.js 的 MIT 许可声明 | 各平台都要求你拥有发行权 |

### 第 1 步：Poki 免费测试（2 到 4 周）

- 注册 [Poki for Developers](https://developers.poki.com/)，上传构建，先跑几轮试玩测试，看录屏改上手流程和难度。
- 跑玩家匹配测试，目标是平均游玩 3 分钟以上。
- 达标后跑真实页面测试，再申请终审。
- **这段时间不要把游戏发到其他网页平台**，否则会失去拿独占合同的机会。你自己服务器上的在线版可以保留，但最好别再大范围推广。

### 第 2 步：根据 Poki 的结果分两条路

- **Poki 愿意签独占：** 一般值得签。Poki 负责推广，你仍然可以发 Steam 和手机商店，只是不能再发其他网页平台。
- **Poki 不签，或者数据达不到：**
  1. **CrazyGames Basic Launch**：不用接 SDK，直接上传，用第二个平台的数据交叉验证。
  2. **三家的发行包已经接好 SDK。** `npm run build:gamedistribution`、`build:gamepix`、`build:playgama` 各自产出 zip。GameDistribution 和 GamePix 用它们自己的 SDK；Playgama 用 Bridge，上传时 zip 里要有 `playgama-bridge-config.json`。GameDistribution 上传前要把 `head.html` 里的 `YOUR_GD_GAME_ID` 换成控制台里的 id 再重新构建。Playgama 还可以代发 YouTube Playables、MSN 等平台。
  3. 在 itch.io 放一个免费版，用来收反馈、写开发日志、参加 Game Jam。

Playgama 提供 MCP 服务，可以让 AI 编程工具直接接入 Bridge、上传构建（[README](https://github.com/playgama/bridge)），适合用 AI 来做这一步。

### 第 3 步：数据好了再扩渠道

- **Steam：** 花 100 美元开「即将推出」页攒愿望单，同时做手柄支持和更多内容。网页版可以当免费试玩版。
- **国内小游戏：** 软著下来后再评估。微信小游戏的运行环境不支持 DOM，界面要重写。

## 4. 收款和税务

- **Tipalti（CrazyGames、GamePix）：** 可以选电汇到本人名下能收美元的国内银行账户。CrazyGames 的 FAQ 说，如果你所在国家看不到 PayPal 选项，可以把收款国家设为美国，再选 PayPal 和美元。可以先选「暂缓付款」攒几个月再一次性提，减少手续费。
- **PayPal：** 国内个人账户可以收款，提现到国内银行卡每笔有固定手续费（以 PayPal 当前费率为准），适合攒到一定金额再提。
- **Payoneer：** 支持中国大陆个人，itch.io 可以用。
- **不建议用 USDT 等加密货币收款**，国内有合规风险。
- **税务：** 平台会让你在线填税务信息。美国平台（如 itch.io）要填 W-8BEN 表，中美有税收协定，预扣税率会降低。CrazyGames（比利时）、Poki（荷兰）、GamePix（意大利）是欧洲公司，按它们的向导填。境外收入在国内也需要按个税规定申报。
- **结汇：** 个人每年有 5 万美元的结汇额度，前期收入一般用不完。

## 5. 待确认事项

- Poki 签约后的收款方式和具体分成以合同为准。
- CrazyGames 和 GamePix 是通过 Tipalti 付款的，你的国内银行能不能收到，要在填收款信息时实际验证。
- GameDistribution 要求所有平台上的版本保持一致，同时发多家时用同一份构建，避免被拒。
