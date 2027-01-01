# Curio · 奇物志

收藏值得留下的网站与软件，用分类、标签和自然语言找回它们。

基于 React、TypeScript、Ant Design 和 Hono，运行在 Cloudflare Workers，使用 D1 存储数据、Workers AI 提供语义检索与内容整理。

![Curio 浅色主题界面](promo/assets/light.png)

## 功能

- 网站与软件分区管理，切换后分别浏览、统计与筛选。
- 输入网址获取标题、简介、图标和封面，支持 AI 整理标题、简介、分类与标签。
- 网格卡片支持 16:9 预览封面，内置精选本地 WebP 图片并按需加载；列表模式保留图标，不展示封面。
- 按分类、标签、置顶筛选，支持关键词搜索和 AI 语义搜索。
- 记录个人备注，切换网格或列表、浅色或深色主题。
- 单管理员维护，访客可浏览公开收藏，也可将整个站点设为私密。
- 支持 JSON 书签备份、Chrome / Edge HTML 书签导入，以及访问统计。
- 使用 `Ctrl+K`、`⌘K` 或 `/` 聚焦搜索框，适配桌面与移动端。

## 预览图

公开收藏优先使用 [本地网址映射](src/previews.ts) 中的图片，其次使用收藏记录的远程封面；加载失败时依次回退，均不可用则不显示封面。私密收藏不使用公开的本地预览映射。

内置图片位于 [public/previews/](public/previews/)，统一为 640×360 WebP。新增或替换图片时，在该目录放入素材并更新网址映射，同时在 [第三方说明](THIRD_PARTY_NOTICES.md) 中登记来源。链接匹配兼容协议、www、末尾斜杠和常见跟踪参数差异，保留功能性查询参数和路由片段。

本地预览是人工维护的静态素材，不会自动为新网址生成截图。没有匹配素材时仍可使用网页元数据获取的封面；请勿将私密截图放入公开静态资源目录。

## 本地运行

需要 Node.js 22.12 或以上和 npm，仓库提供的 `.nvmrc` 使用 Node.js 22。

```bash
git clone https://github.com/nianshu2022/curio.git
cd curio
npm ci
cp .dev.vars.example .dev.vars
```

编辑 `.dev.vars`，填写自己的 `ADMIN_PASSWORD`，并为 `AUTH_SECRET` 设置独立的随机字符串。项目没有默认管理员密码。

首次使用自己的 Cloudflare 账号时，将 `wrangler.example.jsonc` 复制为 `wrangler.jsonc`。模板不包含作者的数据库和自定义域名，本地数据库迁移可在尚未创建远程数据库时执行。

```bash
cp wrangler.example.jsonc wrangler.jsonc
npm run db:migrate:local -- -y
npm run dev
```

打开终端显示的本地地址。普通收藏、分类、标签和关键词检索使用本地 D1。AI 功能调用 Cloudflare 的服务，需要登录有相应权限的账号。

Windows PowerShell 同样支持上面的 `cp` 命令。如果 PowerShell 阻止运行 `npm.ps1`，可使用 `npm.cmd` 和 `npx.cmd`。

## 部署

按照 [部署说明](docs/deployment.md) 创建自己的 D1 数据库、配置生产密钥、执行迁移后部署。仓库现有的 `wrangler.jsonc` 对应作者站点，首次部署请使用配置模板。

| 配置 | 用途 |
| --- | --- |
| `ADMIN_PASSWORD` | 管理员登录与快捷收录的密码，必须配置 |
| `AUTH_SECRET` | 会话签名密钥，建议独立设置，未设置时使用管理员密码 |
| `PUBLIC_READ` | `true` 允许访客浏览公开收藏，`false` 要求登录后读取 |
| `DB` | D1 数据库绑定 |
| `AI` | Workers AI 绑定 |

生产密钥通过 `wrangler secret put` 配置。`.dev.vars` 仅用于本地开发，不会随源码上传。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动前端与 Worker 开发环境 |
| `npm run typecheck` | 检查前后端 TypeScript 类型 |
| `npm run build` | 构建前端与 Worker |
| `npm run check` | 依次执行类型检查与构建 |
| `npm run preview` | 预览构建结果 |
| `npm run db:migrate:local -- -y` | 执行本地数据库迁移 |
| `npm run db:migrate:remote` | 执行远程数据库迁移 |
| `npm run deploy` | 构建并部署到 Cloudflare |
| `npm run cf-typegen` | 根据配置生成 Worker 类型 |

## 目录

```text
src/                      React 界面、组件和 API 调用
src/previews.ts            精选预览图的网址映射与匹配逻辑
worker/                   Hono API、认证、网页元数据和 AI
migrations/               D1 数据库迁移
public/                   图标、角色图片和静态资源
public/previews/           精选收藏的本地 WebP 预览图
docs/                     部署说明
promo/                    宣传视频源码与素材，独立安装依赖
.github/                  自动检查和问题反馈模板
.dev.vars.example         本地密钥示例
wrangler.example.jsonc    自部署配置模板
```

宣传视频的制作方式见 [promo/README.md](promo/README.md)。

## 数据与使用范围

当前使用单管理员模式。公开模式下，标记为私密的收藏仅管理员可见。静态前端与 `public/` 资源可公开访问，私密内容应保存在数据库中。

JSON 导出用于备份书签内容，包含网站／软件类型。旧 JSON 未指定类型时及 HTML 书签导入均默认为网站。当前导入每次最多处理 500 条，按网址跳过重复项，不恢复访问历史、原始时间或完整数据库状态。需要完整迁移时，使用部署说明中的 D1 导出方式。

AI 语义搜索当前最多从 300 条候选收藏中计算结果，每次最多补全 30 条缺失向量，最多返回 16 条结果。调用会将查询和相关书签文本发送至 Cloudflare Workers AI，使用量取决于账号配额与计费设置。

## 参与与反馈

问题和功能建议可提交至仓库 Issues，代码贡献方式见 [CONTRIBUTING.md](CONTRIBUTING.md)。GitHub Actions 会执行类型检查、构建和本地数据库迁移检查。

## 许可证

本项目原创程序代码与文档采用 [MIT 许可证](LICENSE)，允许商用、修改和再分发，需保留版权声明与许可证文本。

第三方依赖、生成的上游类型和图片素材的适用范围见 [第三方说明](THIRD_PARTY_NOTICES.md)。MIT 许可证不包含商标授权。
