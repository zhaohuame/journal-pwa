# 日记 Journal PWA

Apple Journal 风格的个人日记、足迹与多标签回忆应用，采用 **Google Drive 云端主库 + 本地 IndexedDB 极速缓存** 架构。纯静态文件、零构建步骤，可流畅检索和滚动 9,773+ 条历史事件与日记。

## 包含文件

- `index.html` — 应用壳与完整视图结构
- `styles.css` — 浅色 / OLED 深色主题、Apple Journal 卡片与响应式移动视口样式
- `app.js` — IndexedDB (`journal_db`) 缓存引擎、分页无限滚动、层级标签 (`大类/具体场景`) 筛选、编辑/收藏/统计回顾、本地 JSON 导入导出、可选 Google Drive OAuth 同步
- `manifest.json` — PWA 独立窗口清单配置
- `sw.js` — Service Worker 离线应用壳缓存
- `icons/icon-192.png`、`icons/icon-512.png` — 应用图标

## 1. 免费部署（推荐 Cloudflare Pages 或 GitHub Pages）

PWA 安装与 Service Worker 离线缓存需要 **HTTPS** 环境，以下任意一种方式均可免费部署：

- **Cloudflare Pages**：登录 Cloudflare → Workers & Pages → Create → Upload assets，直接拖入解压后的整个 `journal-pwa` 文件夹即可获得 `https://xxx.pages.dev` 链接。
- **GitHub Pages**：新建仓库并上传本文件夹内全部文件 → Settings → Pages → Source 选择 `Deploy from a branch`（`main` / `/`），几分钟后即可访问。
- **Vercel / Netlify**：拖入文件夹或连接 Git 仓库，无需填写构建命令，直接发布。

## 2. 在三星手机（Chrome）添加到主屏幕

1. 用 **Samsung Chrome** 打开你部署好的 `https://...` 地址。
2. 点击右上角 `⋮` 菜单 → 选择 **添加到主屏幕 / 安装应用**。
3. 从桌面图标启动，即以无浏览器地址栏的独立 App 模式运行（离线也可查看缓存内容）。

## 3. 导入历史数据（立即可用，免配置）

1. 打开 App，点击右上角 **☁ 数据与同步** 按钮。
2. 点击 **一键导入 JSON**，选中 Google Drive 根目录下的 `calendar_events_tagged_2026-12-24.json`（也可同时选中 `calendar_tagging_state.json`）。
3. 应用会批量写入本地 IndexedDB (`journal_db`)，并**自动保留**你已创建的日记、收藏和手动修改过的标签。

> 日常备份：在「数据与同步」中点击 **导出我的修改 (`journal_user_edits.json`)**，可随时把手动新增日记、收藏、标签修改导出为独立补丁文件，永不被定时日历扫描覆盖。

## 4. 可选：配置 Google Drive 一键云同步

1. 打开 [Google Cloud Console](https://console.cloud.google.com/)，新建或选择一个项目。
2. 在 **API 和服务 → 库** 中启用 **Google Drive API**。
3. 配置 **OAuth 同意屏幕**（选择 External，将自己的 Gmail 添加为 Test User）。
4. 在 **凭据 → 创建凭据 → OAuth 客户端 ID** 选择 **Web 应用**：
   - **已获授权的 JavaScript 来源** 填入你的部署域名（如 `https://your-app.pages.dev`）。
5. 复制生成的 `Client ID`（`xxx.apps.googleusercontent.com`），粘贴到 App 内的 **数据与同步 → Google Drive 同步** 中保存。
6. 点击 **从 Drive 拉取** 读取最新的 `calendar_events_tagged_*.json`、`calendar_tagging_state.json` 与 `journal_user_edits.json`；点击 **推送我的修改到 Drive** 将手动编辑单独写回 `journal_user_edits.json`。

## 数据安全与设计说明

- 云端扫描输出文件（`calendar_events_tagged_*.json`）为只读来源；你的新建日记、收藏、心情、备注、手动标签修改与删除标记全部独立存储在 `journal_user_edits.json` 补丁层中。
- 本地 JSON 文件不会上传到任何第三方服务器；Google Drive 同步直接从你的浏览器调用官方 Google Drive API。
- 如事件数据中包含 `drive_file_id`、`media_url`、`htmlLink` 或 `attachments`，详情页会自动渲染缩略预览/直达链接，不在 JSON 中嵌入原始图片字节。
