# 知忆 AI · ZHIYI AI

面向大学生的知识卡与复习工作台。当前是 React、TypeScript 和 Vite 浏览器本机版。桌面显示侧边栏，窄屏显示底部导航。

## 启动项目

需要 Node.js 22 LTS 和随 Node.js 安装的 npm。在项目根目录打开 PowerShell，运行：

```powershell
npm install
npm run dev
```

打开终端给出的本地地址，通常是 [http://localhost:5173/](http://localhost:5173/)。按 `Ctrl+C` 停止开发服务器。如果 PowerShell 拦截 `npm.ps1`，把命令中的 `npm` 换成 `npm.cmd` 即可。

## 本机 AI 服务配置

1. 打开「系统设置 → AI 模型设置」。选择 OpenAI 官方 API、OpenAI 兼容中转站或 DeepSeek，在对应密码框填写 API Key。
2. 选择模型后点击「测试连接」。测试会向该模型发送一条极短的 JSON 请求，显示响应结果和测试时间。模型能力标签来自官方文档。
3. 在「AI 知识生成」中粘贴教材文本并点击「AI 提取文字知识卡」，或选择支持视觉的模型上传照片。对照原图校对转写后，可以切换到任一已配置的模型提取文字。

选择 OpenAI 兼容中转站后，用户须在 Base URL 输入框确认并输入服务商实际提供的完整基础地址。新域名只显示为待确认提示，不预填路径。应用会在 Base URL 后分别追加 `/models`、`/responses` 或 `/chat/completions`，不会自动添加 `/v1`。可先通过模型列表读取当前账户可用模型；失败时可以手动输入模型 ID。Responses API 会发送严格 JSON Schema 请求；Chat Completions 使用 JSON Output，并由本机校验字段，不能据此声称服务商支持严格 Structured Outputs。中转模型的图片能力未知，须实际上传测试后再确认。

默认密钥仅保留在当前浏览器标签页的内存，刷新或关闭后清除。Windows 安全存储可用时，可以开启「本机保存配置」并点击「保存到本机」。服务通过 DPAPI 用当前 Windows 用户加密保存配置。两家服务商各自保存，均可在模型设置内删除。第四轮的 `.env.local` 配置方式已迁移到应用内。

| 服务商 | 模型 | 图片转写 | 知识提取 |
| --- | --- | --- | --- |
| OpenAI 官方 API | `gpt-4.1`（默认）、`gpt-4.1-mini`、`gpt-4.1-nano` | 支持 | Responses API 严格 JSON Schema |
| OpenAI 兼容中转站 | 从账户 `/models` 读取，或手动输入 | 未知，待实际验收 | 可选 Responses API 或 Chat Completions API |
| DeepSeek | `deepseek-flash`（默认） | 支持 | Chat Completions JSON Output，加本机结构校验 |
| DeepSeek | `deepseek-v4-pro` | 仅接受文字 | Chat Completions JSON Output，加本机结构校验 |

本机后端监听 `127.0.0.1:4174`，开发页面通过同源代理使用该服务。若未填写 Key，仍可用本地规则整理文字并复习已有卡片。发送图片和提取文字时，页面标明接收资料的服务商。

Node.js 内置服务测试：`npm run test:server`。

## 构建和预览

```powershell
npm run build
npm run preview
```

构建输出位于 `dist/`。预览地址以终端输出为准。

## 当前功能

- 知识卡、课程、标签和复习记录保存在浏览器 IndexedDB。知识卡支持新增、编辑、关键词搜索、课程和标签筛选、收藏、详情查看及软删除。软删除会保留复习历史。
- 可视化知识卡支持手账海报、分区图解、流程图和对比卡，提供结构化编辑、3:4/9:16/1:1 画幅、超长内容拆卡和 2 倍 PNG 导出。图卡与结构化复习正文一起保存到浏览器 IndexedDB。
- 文本可使用 AI 提取或用本地规则整理。图像由用户选定的视觉模型转写，人工校对后可选择另一模型提取知识卡。
- 复习支持提交答案、对照参考答案和解析、记录“已掌握”“模糊”或“未掌握”反馈，并保留历史和错题。
- 工作台与统计页根据本机知识卡和复习记录计算指标与最近七天趋势。
- AI 模型设置支持 OpenAI 和 DeepSeek，各自使用本机用户配置的 Key。PDF 解析、备份恢复、Windows/Android 原生应用和 SQLite 尚未接入。

IndexedDB 是浏览器阶段的本地存储实现，不是未来 Windows/Android 应用的最终数据库方案。清除浏览器网站数据会删除本机记录。

## 项目结构

| 路径 | 内容 |
| --- | --- |
| `src/pages/` | 六个功能页面 |
| `src/components/` | 通用组件、卡片编辑器、抱书云朵和趋势图 |
| `src/data/models.ts`、`src/data/analytics.ts` | 领域类型、校验和本机统计 |
| `src/data/repository.ts` | IndexedDB Repository，供页面通过统一接口读写 |
| `src/data/generator.ts` | 本地文本拆分生成器 |
| `src/data/extractionApi.ts` | 浏览器到本机 AI 后端的同源接口 |
| `server/server.mjs`、`server/providers/`、`server/schemas.mjs` | Node.js 本机 API、双服务商适配和结构校验 |
| `server/credentials.mjs` | Windows DPAPI 凭据保存与删除 |
| `src/App.tsx`、`src/navigation.ts` | 应用外壳、导航和共享数据刷新 |
| `src/styles.css` | 设计变量、组件样式和宽屏及窄屏布局 |
| `docs/` | 项目设计、环境检查和开发记录 |

第二轮记录见 [核心业务开发记录](docs/phase-4-core-business-progress.md)。
第五轮记录见 [AI 模型管理中心开发与验收记录](docs/phase-7-model-center-progress.md)。

## 云端账号配置

参阅 [docs/supabase-setup.md](docs/supabase-setup.md)。未配置 Supabase 时项目继续使用本机 IndexedDB。

## 账号模式

未配置 Supabase 时，首次打开需要先注册本机用户名和密码。密码经 PBKDF2 加盐哈希后保存于当前浏览器，本机账号不能跨设备登录，也没有邮箱密码恢复。配置 Supabase 后，注册和登录会改用 Supabase Auth，账号资料和业务数据由 RLS 按用户隔离。公开仓库只包含 `.env.example`，本机 `.env.local` 不应提交。

## GitHub 部署说明

可以把完整源码推送到 GitHub 作为项目仓库。当前 AI 服务依赖 Node.js 本机后端，数据默认保存在浏览器 IndexedDB，因此 GitHub Pages 不能直接运行完整应用。需要公开演示时，应另行部署支持 Node.js 的服务端并配置 Supabase；不要把 AI API Key 或 Supabase service_role key 放入前端或仓库。

本机 Git 初始化、三次迭代提交和远程仓库发布步骤见 [GitHub 发布说明](docs/github-publishing.md) 和 [三次修改记录](docs/github-iterations.md)。

## GitHub Pages 在线地址

仓库包含 GitHub Actions 部署工作流。推送到 `main` 后，在线地址为 [https://alan-xili.github.io/knowledge/](https://alan-xili.github.io/knowledge/)。

Pages 只托管静态前端。每位同学打开后需要在自己的浏览器注册本机账号，知识卡和复习记录保存在各自浏览器中。你电脑里的 IndexedDB 数据不会随网址公开，也不会自动出现在同学的浏览器中。AI 图片识别和本机 Node 服务需要部署后端后才能在公网使用。

如果 GitHub 页面显示模型但 API 测试不可用，是因为远程 Node 后端尚未连接。部署 Render 后端并在 GitHub Actions 变量中设置 `VITE_ZHIYI_API_URL`，再重新发布 Pages。详细步骤见 [GitHub Pages 与 AI 后端](docs/github-pages-ai-backend.md)。

在知识卡详情中点击「复制分享链接」，确认后可以把单张卡的公开链接发给同学。分享链接内含这张卡的结构化内容，任何获得链接的人都能查看。链接页面可以下载 PNG，链接不会包含账号或其他卡片。不要分享私人或敏感学习资料。
