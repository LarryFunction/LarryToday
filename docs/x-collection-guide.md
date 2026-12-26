# LarryToday 的 X 采集启用指南

适用于 GitHub Actions 自动出版。**默认关闭。** 暂时不用 X 时，无需注册、付费或改动配置，晨读仍会根据新闻内容、独立来源和近期报道选出三则。

## 启用前先看这三点

- **范围**　系统读取[观察名单](../config/social.json)中已核验账号的公开帖子。名单有 20 个账号，编写本指南时只有 `@karpathy` 和 `@lexfridman` 已核验。它们主要反映科技圈讨论，无法代表全网热搜。
- **费用**　X API 和新闻编辑 AI 分开计费。X 按返回的资源计费，查询账号也可能收费。先在控制台检查余额、单价和支出上限，再开采集。建议从已核验的两个账号开始。[X 计费说明](https://docs.x.com/x-api/getting-started/pricing)
- **数据**　GitHub 自动出版只在内存中将帖子与新闻标题匹配。报道只记录匹配的账号数，运行状态会记录账号名、账号 ID、条数和错误状态。帖子正文不写入公开日报，也不会作为晨读候选材料发送给模型。[X 开发者政策](https://docs.x.com/developer-terms/policy)

## 第一步　获取应用令牌

1. 登录 [X 开发者控制台](https://console.x.com/)，按提示完成开发者注册。
2. 选择 **New App**，填写应用名称和实际用途，例如“读取少量公开账号的发言，统计与每日新闻议题有关的账号数量”。
3. 在应用的 **Keys and tokens** 中获取 **Bearer Token**。把它存入密码管理器，后面只在 GitHub 的密钥输入框中使用。

这里要用的是 X 应用的 Bearer Token。GitHub 设备登录码、X 账号密码和新闻编辑 API 密钥都不能替代它。不要在聊天、截图、普通变量或代码仓库里粘贴令牌。

参考 [X 应用注册与凭证说明](https://docs.x.com/x-api/getting-started/getting-access) 和 [Bearer Token 官方指南](https://docs.x.com/fundamentals/authentication/oauth-2-0/bearer-tokens)。

## 第二步　先保存密钥，再打开开关

打开 LarryToday 仓库的 **Settings → Secrets and variables → Actions**。两个值保存在不同标签页，名称需与下表一致。

| 顺序 | 位置和操作 | Name | Value |
| --- | --- | --- | --- |
| 1 | [Secrets](https://github.com/LarryFunction/LarryToday/settings/secrets/actions) → New repository secret | `X_BEARER_TOKEN` | 令牌原文，不加引号、空格或 `Bearer ` 前缀 |
| 2 | [Variables](https://github.com/LarryFunction/LarryToday/settings/variables/actions) → New repository variable | `X_COLLECTION_ENABLED` | `true` |

只想先存好密钥时，完成第一行即可。变量缺失或设为 `false` 时，每日任务不会向采集程序传入令牌。GitHub 的开关优先于 `config/social.json` 的顶层 `enabled`，无需修改这项文件配置。

参考 GitHub 官方文档中的 [Actions 密钥](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets) 和 [Actions 变量](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables)。

## 第三步　等下一次新刊采集并检查

1. 打开 [Daily newspaper 任务记录](https://github.com/LarryFunction/LarryToday/actions/workflows/daily.yml)。计划在北京时间 07:00 运行，08:47 补试，实际启动可能延迟。采集窗口固定为前一天 07:00 至当天 07:00，截止时刻不计入本期。
2. 等待新刊采集和 Pages 部署完成。已出版的刊期会跳过，从现有草稿续译时也不会重新采集。为避免重复花费，不必反复手动运行任务。
3. 打开[线上采集状态](https://larryfunction.github.io/LarryToday/api/social-status.json)，先核对 `checked_at` 是否已更新，再看 `enabled`、`configured` 和 `aggregate_only` 是否都为 `true`。最后检查 `account_statuses` 中两个已核验账号各自的 `state` 和 `count`。若站点还未更新，可对照[仓库中的状态文件](../data/social-status.json)。

顶层 `partial` 表示部分账号无法采集。其余 18 个账号尚未核验时，即使两个已核验账号成功，也可能出现这一状态。检查单个账号最可靠。

| 账号状态 | 含义与处理 |
| --- | --- |
| `available` / `empty` | 请求成功，有帖子或没有新帖。没有新帖也属于正常结果。 |
| `disabled` | 检查总开关和该账号的 `enabled`。 |
| `identity_required` / `identity_mismatch` | 尚未核实身份或账号 ID 不一致。核实前保持跳过。 |
| `credentials_required` / `unauthorized` | 检查密钥名称、令牌是否完整有效，以及是否误加了前缀。 |
| `billing_required` / `forbidden` | 检查开发者控制台余额、应用权限和接口访问资格。 |
| `rate_limited` / `coverage_limited` | 分别表示接口限流或达到项目分页上限。先核对用量，再决定是否调整。 |
| `not_found` / `unavailable` | 核对用户名，再检查任务日志中的错误类型和 HTTP 状态。 |

### 为什么采集成功却没显示讨论数量

每个账号每期最多读取三页，每页上限 100 条。系统排除回复和转发，匹配时也跳过引用帖。只有与报道标题足够相似的原创内容才参与统计。同一账号对同一标题只算一次，相近报道取本期和前两天的账号数峰值，不逐日累加。跨语言或措辞差异可能造成漏计。

选题时，讨论数只是多个因素之一。页面优先显示多来源关注信息，因此采集成功不保证出现账号数标签。可通过[晨读索引](https://larryfunction.github.io/LarryToday/api/bootstrap.json)中的 `briefing[].selection.social_heat` 查看信号。`unavailable` 表示没有可用匹配，不能据此推断没人讨论。

## 暂停、撤销与扩充名单

- **暂停**　在 [Variables](https://github.com/LarryFunction/LarryToday/settings/variables/actions) 把 `X_COLLECTION_ENABLED` 改成 `false`。下一次新刊采集后复查状态。已开始的任务可能仍使用启动时的设置。
- **彻底停用**　先关闭开关，再从 [Secrets](https://github.com/LarryFunction/LarryToday/settings/secrets/actions) 删除 `X_BEARER_TOKEN`，并在 X 控制台撤销令牌。若令牌泄露，请立即在 X 控制台撤销或重新生成。
- **扩充名单**　在 [config/social.json](../config/social.json) 逐个核对账号，可用本人官网或所属机构的官方链接交叉验证。将 `identity_status` 设为 `official_site_linked` 或经人工核实后的 `manually_verified`，记录 `identity_evidence` 和 `identity_checked_at`。确认过数字账号 ID 后可填 `user_id`，防止用户名被其他人接手。单个账号可设 `"enabled": false` 停用。

本指南对应 [每日工作流](../.github/workflows/daily.yml)、[采集入口](../scripts/collect.py)、[X 时间线读取](../scripts/social.py) 和 [晨读选题逻辑](../scripts/newsroom.py)。本地仅修改旧配置文件开关的采集路径可能保存帖子正文。若需本地试验，请使用上述同名环境变量启用统计模式，并在提交文件前核对内容。
