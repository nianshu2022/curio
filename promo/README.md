# Curio · 奇物志

横屏 1920 × 1080，60 fps，45 秒。成片为 Curio.mp4，封面为 cover.png。

## 重新制作

在 Windows 的本目录中运行。需要 Node.js 22.12 或以上、Chrome、微软雅黑、Python 3（numpy 和 scipy）、FFmpeg 及 ffprobe。

~~~powershell
npm.cmd ci
npm.cmd run build
~~~

仅预览指定秒数可运行 `node render.cjs 3 12 26 36 42`。修改画面用 film.jsx，修改音乐或音效用 score.py。render.cjs 内可调整 Chrome 路径和并发数。

## 素材

assets 中已有渲染所需的全部图片。首页及 AI 搜索由本地构建的 Curio 前端搭配 2026 年 12 月 12 日公开数据渲染。AI 查询为“免费的开源图标”。片中对浏览器窗口、粘贴解析和搜索过程做了动画化处理。角色及品牌图形来自项目 public 目录。音轨由程序合成。

如需重新截取页面，可在原仓库保留 dist/client 构建产物并安装 Python Playwright，再运行 capture.py。该脚本读取本地 JSON 快照和图标，不连接生产后台。若修改网页布局，请同步检查 film.jsx 中的卡片截取位置。

## 许可证

本目录原创程序代码与文档采用根目录的 [MIT 许可证](../LICENSE)。Remotion 工具链、第三方截图和图标遵循各自条款，详见 [第三方说明](../THIRD_PARTY_NOTICES.md)。

