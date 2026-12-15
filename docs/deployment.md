# 部署 Curio

## 准备配置

需要 Node.js 22.12 或以上、npm，以及可使用 Workers、D1 和 Workers AI 的 Cloudflare 账号。

```bash
npm ci
cp wrangler.example.jsonc wrangler.jsonc
npx wrangler login
npx wrangler d1 create curio-db
```

在 `wrangler.jsonc` 中填写刚创建的数据库信息。`database_id` 必须替换为命令返回的实际值，`database_name` 必须与创建的数据库一致。可修改 Worker 的 `name`，保留数据库绑定名 `DB` 和 AI 绑定名 `AI`。

模板未绑定自定义域名，首次部署可使用 Cloudflare 提供的 `workers.dev` 地址。需要自定义域名时，再通过 Cloudflare 控制台配置，或在自己的配置中添加 `routes`。

## 配置密钥

```bash
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put AUTH_SECRET
```

分别按提示输入管理员密码和独立的随机签名密钥。可用以下命令生成随机字符串。

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

项目没有默认管理员密码。缺少 `ADMIN_PASSWORD` 时，登录和快捷收录接口返回 503。`AUTH_SECRET` 未设置时，会使用 `ADMIN_PASSWORD` 签名会话。

`.dev.vars` 只用于本地开发，生产环境需要单独配置密钥。密码和签名密钥不要写入 `wrangler.jsonc` 或提交到仓库。

## 迁移与部署

```bash
npm run db:migrate:remote
npm run check
npm run deploy
```

迁移命令使用 `DB` 绑定查找目标数据库，可在部署前确认终端显示的数据库名称与 ID。发布不会自动执行数据库迁移，每次更新涉及 `migrations/` 时先应用新增迁移。

部署后检查首页是否加载、登录是否成功，新增一条测试收藏，确认分类、标签与关键词搜索正常。使用账号允许的 Workers AI 服务验证 AI 整理和语义搜索。

## 公开与私密

`wrangler.jsonc` 中的 `PUBLIC_READ` 控制未登录用户的数据读取权限。

| 值 | 访问方式 |
| --- | --- |
| `"true"` | 访客可浏览公开收藏，私密收藏仅管理员可见 |
| `"false"` | 登录后才能读取收藏数据 |

修改后重新部署。该设置保护 API 中的收藏数据，静态页面、图标和其他 `public/` 文件仍可公开访问。

## 备份与恢复

页面内的 JSON 导出适合迁移书签内容。导入每次最多处理 500 条，重复网址会跳过，不会覆盖已有收藏，也不会完整恢复访问统计、分类配置和原始时间。

更新数据库结构前，可导出完整远程 D1 数据库。

```bash
npx wrangler d1 export DB --remote --output=../curio-d1-backup.sql
```

导出文件可能包含私密收藏和访问记录，请存放在仓库之外。需要恢复时，先创建新的空 D1 数据库，再将 SQL 导入新库。

```bash
npx wrangler d1 execute YOUR_NEW_DATABASE_NAME --remote --file=../curio-d1-backup.sql
```

将 `YOUR_NEW_DATABASE_NAME` 替换为新库名称。导入完成后，将 `wrangler.jsonc` 的数据库名称和 ID 改为新库并重新部署。完整 SQL 已包含数据库结构与迁移记录，无需提前向新库重复应用迁移。

## 常见问题

### 登录提示服务器未配置管理员密码

本地检查 `.dev.vars` 的 `ADMIN_PASSWORD` 是否已填写，修改后重启开发服务器。线上通过 `wrangler secret put ADMIN_PASSWORD` 配置，确认操作的是同一个 Worker。

### 提示 no such table 或 no such column

执行对应环境的数据库迁移。本地使用 `npm run db:migrate:local -- -y`，线上使用 `npm run db:migrate:remote`。本地与线上数据库相互独立。

### AI 调用失败

检查 Cloudflare 登录状态、Workers AI 绑定、账号权限与配额。AI 搜索使用 `@cf/baai/bge-m3`，AI 整理依次尝试 `@cf/meta/llama-3.3-70b-instruct-fp8-fast` 和 `@cf/meta/llama-3.1-8b-instruct-fp8`，模型名称见 `worker/ai.ts`。本地运行也需要访问 Cloudflare 的 AI 服务。

### 构建提示 Invalid URL protocol

检查终端的 `HTTP_PROXY`、`HTTPS_PROXY`、`ALL_PROXY` 及其小写变量。当前依赖的代理配置需要 HTTP 或 HTTPS URL，其他协议可能导致 Cloudflare 插件初始化失败。可在新终端中修正或临时移除这些变量后重试。
