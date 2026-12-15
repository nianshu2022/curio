# 参与贡献

功能建议和可公开的问题可直接提交到 Issues。报告问题时请说明操作步骤、预期结果、实际结果和运行环境，截图或日志中请隐藏密码、Cookie 和私密收藏。

本地启动步骤见 [README.md](README.md)。使用 `npm ci` 安装锁定的依赖，提交代码前运行以下检查。

```bash
npm run check
```

如果修改数据库结构，在 `migrations/` 添加新的顺序编号 SQL 文件，保留已发布的迁移文件，并确认空数据库可以完整执行迁移。

```bash
npm run db:migrate:local -- -y
```

Pull Request 请说明改动目的和验证结果。涉及页面交互时，可附上对应截图。避免提交 `.dev.vars`、数据库备份、构建结果和宣传视频生成文件。
