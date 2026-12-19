# 知忆 AI 第四轮开发记录：AI 知识提取引擎

日期：2026 年 12 月 10 日

## 当前结论

本轮已实现本机 Node.js API、Responses API 请求封装、图片输入界面、人工校对、结构化提取接口、AI 草稿数据结构以及来源、PNG 和复习数据链。没有把本地规则或测试夹具描述成 AI 结果。

**真实 OpenAI 调用尚未完成验收。** 本机进程环境没有 `OPENAI_API_KEY`，项目中也未提供真实大学教材照片。真实照片上传实际走到本机后端，后端按预期返回未配置密钥错误；因此本轮没有真实转写、模型知识点、模型公式识别或真实 AI 答案可报告。第四轮真实性验收需在本机配置密钥并选择允许处理的教材照片后继续。

## 备份

开工前完成源码和项目文档快照：

`D:\数智编程拍照知识点-backups\phase-5-pre-ai-20261210`

备份包括 `src`、`docs`、第三轮截图、README、依赖清单和项目配置。只排除了可重建的 `node_modules` 和 `dist`，并未复制任何 `.env*` 文件。

## 新后端架构

```text
浏览器 React 页面
  └─ Vite 同源 /api 代理
       └─ Node.js 22 本机服务器（默认 127.0.0.1:4174）
            └─ HTTPS OpenAI Responses API
```

- `POST /api/extraction/transcribe` 接收 multipart 图片并调用视觉输入，返回 `segments[]` 和 `warnings[]`。
- 用户校对转写文字与公式后，`POST /api/extraction/cards` 以 JSON Schema Structured Outputs 返回多个结构化知识卡。
- `GET /api/health` 只返回服务状态、模型名和 Key 是否已配置的布尔值，不返回密钥。
- Node 服务使用内置 `fetch`，不把密钥放入 React、`VITE_*`、请求返回、IndexedDB、日志或构建文件。服务默认只绑定回环地址。
- 图片支持 JPEG、PNG、WebP，限制 12 MB，并核对文件类型与字节头。请求来源限本机地址，后端限制两路并发和 90 秒超时。用户取消时前端中止连接，后端会中止对应上游请求。
- API 只返回整理后的错误和请求 ID，不透传 OpenAI 错误响应。网络错误最多自动重试一次；服务端用 `retryable` 区分可重试的限流、暂时故障和不可重试的认证/格式问题。
- `.env.local` 被 Git 忽略。仓库内只有不含秘密的 `backend.env.example`。
- 默认模型名为 `gpt-4.1-mini`。模型对账户的可用性及其图片输入和 Structured Outputs 响应能力，需在本机凭据配置后真实验证。

## 实现和数据库变化

- 图片页面提供相册/文件选择、手机后置相机入口、原图预览和用户确认。上传前会明确说明图像将发送到 OpenAI。
- 转写片段可编辑，公式/文字/图表标签分型，低置信内容须人工修正后才能提取。失败、取消时保留所选图像、已识别文字和原工作区。
- 提取 Schema 覆盖标题、核心知识、解释、总结、术语、公式及符号、例子、易错点、原文证据、复习问题、标准答案和四种模板建议。后端检查字段、引用片段 ID 及来源摘录是否逐字出现在校对文本中。
- 修复 `syncVisualCard`：同步版式与正文时保留每个结构化模块的复习问题和标准答案；对无模块问答的旧卡保留原问题/答案。公式、例子、易错点、原文引用及问答在可视化模块中编辑并参与 SVG 排版。
- 知识卡若无法放入画幅，会沿用分页逻辑拆分，同时保留对应的结构化问题/答案。
- IndexedDB 从 v2 增量升至 v3，只新增 `generations` 和 `sources` 仓库；不删除旧库。卡片增加可选 `sourceId`。确认保存时在一个事务中写卡片、PNG、来源文字片段和 generation receipt。相同 `generation_id` 的重复确认不会重复写卡片。
- 重新编辑图卡时读取来源文字以校验引用；修改已保存草稿会创建新的 generation ID，并更新既有卡 ID 对应的内容与 PNG。
- 设置页显示本机后端状态与模型名称；浏览器端密钥输入保持禁用。

## 真实执行与测试结果

| 检查 | 实际结果 |
| --- | --- |
| 备份 | 项目快照已创建，约 0.75 MB，排除 `node_modules` 和 `dist`。 |
| `npm.cmd run build` | 退出码 0，TypeScript 与 Vite 构建通过。Vite 提示主 JavaScript chunk 超过 500 KB；这是包大小提示，不影响构建。 |
| `npm.cmd run test:server` | 9/9 通过，覆盖转写/结构校验、引用校验、恶意来源拒绝、坏图片拒绝、健康状态不泄密、缺少密钥时安全失败。 |
| 最终复测：`npm.cmd run test:server` | 2026-12-10 再次运行，9/9 通过。 |
| 最终复测：`npm.cmd run build` | 2026-12-10 再次运行，TypeScript 与 Vite 构建通过，退出码 0；仍有约 514 KB 主 JS chunk 的体积提示。 |
| 图片上传与失败保留 | 浏览器上传有效格式的 1×1 PNG 接口样本并勾选授权；本机后端实际返回缺少 Key 错误，图片预览保留且重试按钮可用。该文件不是教材照片，没有产生转写。 |
| AI 数据契约夹具 | 浏览器用明确标注的本地合成夹具验证 3 张结构化卡，字段包括定义、公式、案例、易错点、原文证据及问答。不是 OpenAI 输出。 |
| 字段一致性 | 夹具经 `syncVisualCard` 模板切换后，问题与答案保持一致。 |
| PNG 与 IndexedDB | 夹具生成的三张 PNG 写入 IndexedDB 并回读为 PNG Blob（307,768、337,862、505,852 bytes）；卡片关联来源 ID，generation receipt 为 saved。 |
| 幂等确认 | 相同 generation 重复保存不会新增或覆盖已保存卡片。 |
| 复习回归 | 刷新页面后复习页读取夹具中的问题和标准答案。截图标注为 fixture review，不能作为 AI 成果。 |
| 最终浏览器数据链复测 | `node docs/screenshots/phase-6/data-chain-fixture.mjs` 通过：IndexedDB v2 升级到 v3，旧卡与旧复习记录保留；三张结构夹具 PNG 写入并回读；模板切换后问答一致；重复确认幂等；刷新后复习读取到对应答案。数据均为明确标注的合成夹具。 |
| 最终浏览器安全失败复测 | `node docs/screenshots/phase-6/smoke.mjs` 通过：健康接口报告未配置 Key，照片上传保留图片且安全失败，本地文本生成可用，浏览器页面异常数为 0。未触发真实 AI。 |
| 第三轮回归 | 四种图卡模板、手动模板/画幅切换、PNG 下载与回读、本地文本生成、知识库和复习流程通过；390×844 手机视口无横向溢出；未捕获页面异常。 |

测试夹具的三个结构示例为边际效用定义卡、公式卡 `MU = ΔTU / ΔQ` 和边际效用递减卡。它们只用于验证数据模型、渲染、事务和复习通道，**不代表真实照片识别或模型生成结果**。

## 截图与脚本

- `docs/screenshots/phase-6/missing-key-safe-failure.png`：有效格式接口样本在无 Key 环境中的安全错误和草稿保留。
- `docs/screenshots/phase-6/legacy-knowledge-library.png`：上一版知识库回归。
- `docs/screenshots/phase-6/fixture-review-flow.png`：合成夹具的刷新后复习。
- `docs/screenshots/phase-6/smoke.mjs`：浏览器无密钥失败与本地文本生成检查。
- `docs/screenshots/phase-6/data-chain-fixture.mjs`：合成数据契约、SVG 导出、IndexedDB 幂等及复习回归。脚本会标注“非 AI 输出”。
- 数据链回归脚本等待空 `#root` 节点时曾因等待“可见”而超时；已改为等待节点挂载，脚本随后完整通过。该修复仅影响测试脚本。
- 单元与本机 HTTP 接口检查：`server/schemas.test.mjs`、`server/server.integration.test.mjs`。

## 修改文件

- 后端新增：`server/server.mjs`、`server/schemas.mjs`、两份 Node 内置测试。
- 前端新增：`src/data/extractionApi.ts`。
- 前端修改：`src/pages/Generate.tsx`、`src/pages/Settings.tsx`、`src/data/generator.ts`、`src/data/visualTypes.ts`、`src/data/visualLayout.ts`、`src/components/VisualFields.tsx`、`src/data/repository.ts`、`src/data/models.ts`、`src/App.tsx`。
- 配置和说明修改：`package.json`、`package-lock.json`、`vite.config.ts`、`.gitignore`、`README.md`。
- 回归脚本适配：`docs/screenshots/phase-5/verify.mjs`，使用 Vite 实际默认的 localhost 地址和新版按钮文案。

## 未完成和已知限制

- 没有可用的 `OPENAI_API_KEY`。没有发生真实 OpenAI API 调用；真实模型输出的转写、知识点、公式、案例和答案质量均未验收。
- 用户尚未提供可用于本次处理的大学教材照片；目前没有真实照片识别对照或原图截图。
- 尚未验证所选模型对 Structured Outputs Schema 的实际接受情况、真实 429/超时重试及视觉模型识别精度。
- 手机工作流仅覆盖 390×844 浏览器视口模拟，不是 Android 真机或真实相机测试。相机能力还受浏览器安全上下文影响。
- PDF 提取、专用 OCR、Windows/Android/Tauri/SQLite、AI 简答判分和薄弱点分析不在本轮已完成项内。
- 原文片段保存于 IndexedDB，照片本身不持久化；清除站点数据会删除卡片、来源和复习数据。该个人本机服务不是多人分发的软件密钥方案。
- Vite 提示主 JS 包较大（约 514 KB minified）；构建成功，本轮未处理拆包优化。

## 继续完成真实验收

1. 在项目根目录复制 `backend.env.example` 为 `.env.local`，仅在本机将自己的 Key 写入 `OPENAI_API_KEY`；确认可用模型支持图片输入、Responses API 与 Structured Outputs。
2. 准备一张允许发送给 OpenAI 处理的大学教材页照片，包含三个以上知识点、一个公式和足够上下文。
3. 运行 `npm.cmd run dev`。确认设置页显示后端已配置，上传并校对照片，再执行提取、编辑、导出、保存、刷新后重开和复习。
4. 将人工核对后的来源摘录、模型原始结构结果、编辑修订、PNG 及真实截图补入本记录；不能用现有夹具截图替代。
