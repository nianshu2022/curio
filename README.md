# Curio · 奇物志

一个轻量、极速、可跨设备同步并方便分享给朋友的宝藏网站收藏与检索站，基于 **React + Tailwind CSS + Hono + Cloudflare Workers + D1** 全栈构建，免费部署在 Cloudflare 平台。

## 功能特性

- **快速收录与自动解析**：输入网址后服务端自动抓取网页标题、简介与 Favicon 图标，无跨域限制。
- **个人备注**：可记录“为什么收藏它 / 使用场景”，日后按记忆关键词秒搜。
- **分类 + 标签 + 置顶**：支持自定义分类、多标签交叉筛选、高频网站置顶与访问次数统计。
- **全局即时检索**：支持 `Ctrl+K` / `/` 快捷键聚焦搜索框，模糊匹配标题、域名、简介、备注与标签。
- **视图与主题**：支持浅色 / 深色模式切换、网格 / 列表视图切换，桌面与移动端自适应。
- **数据备份与迁移**：支持导出完整 JSON 备份，支持导入本站点备份或 Chrome / Edge 导出的 HTML 书签。

## 本地开发（需要 Node.js >= 22.12）

```bash
# 1. 安装依赖
npm install

# 2. 初始化本地 D1 数据库表结构
npm run db:migrate:local -- -y

# 3. 启动本地开发服务器
npm run dev
```

本地默认管理员密码在 `.dev.vars` 中配置（默认 `admin123`）。

## 生产环境配置与部署

```bash
# 修改线上管理员密码（推荐首次部署后立刻修改）
npx wrangler secret put ADMIN_PASSWORD

# 设置签名密钥（可选，建议设置为随机长字符串）
npx wrangler secret put AUTH_SECRET

# 部署到 Cloudflare Workers
npm run deploy
```

### 切换私密模式

在 `wrangler.jsonc` 中将 `"PUBLIC_READ": "true"` 改为 `"false"` 后重新执行 `npm run deploy`，即可切换为“未登录不展示任何内容”的完全私密模式。
