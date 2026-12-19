# 知忆 AI 第五轮开发与验收记录

日期 2026 年 12 月 10 日

本轮已实现 AI 模型设置、双服务商适配、Windows 安全存储和知识卡数据链整合。真实 OpenAI 与 DeepSeek 验收等待两家的本机凭据和允许用于测试的教材照片。

## 备份与架构

修改前已将第四轮源码、项目配置、文档和已有测试材料复制至 `D:\数智编程拍照知识点-backups\phase-6-pre-model-center-20261210`。快照排除了依赖、构建产物和环境变量文件。

```mermaid
flowchart LR
    S["模型设置与生成页"] --> V["同源 /api"]
    V --> N["本机 Node.js 服务"]
    N --> P{"服务商适配层"}
    P --> O["OpenAI Responses API"]
    P --> D["DeepSeek Chat Completions"]
    O --> C["共同 Schema 与来源校验"]
    D --> C
    C --> E["人工校对、草稿编辑与确认"]
    E --> K["SVG、PNG、IndexedDB 与复习"]
    N -. "启用本机保存时" .-> W["Windows DPAPI"]
```

| 服务商 | 支持模型 | 图片输入 | 结构化提取 |
| --- | --- | --- | --- |
| OpenAI | `gpt-4.1` 默认，另有 `gpt-4.1-mini` 和 `gpt-4.1-nano` | 支持 | Responses API 严格 JSON Schema，再校验来源和字段 |
| DeepSeek | `deepseek-flash` 默认 | 支持 | Chat Completions JSON Output，再校验完整 Schema、来源和字段 |
| DeepSeek | `deepseek-v4-pro` | 仅接受文字 | Chat Completions JSON Output，再校验完整 Schema、来源和字段 |

DeepSeek 官方模型表与视觉指南确认 Flash 支持图片。Pro 在应用中仅启用文字，仍可以接收另一个视觉模型的校对结果。官方参考包括 [DeepSeek 模型与定价](https://api-docs.deepseek.com/quick_start/pricing/)、[视觉输入](https://api-docs.deepseek.com/guides/vision/) 和 [JSON Output](https://api-docs.deepseek.com/guides/json_mode/)。OpenAI 参考 [GPT‑4.1](https://platform.openai.com/docs/models/gpt-4.1) 和 [Structured Outputs](https://platform.openai.com/docs/guides/structured-outputs)。

两家统一产生定义、解释、公式和符号、案例、易错点、引用、标准问答和版式建议。提取仍需人工确认后保存。转写与提取可选不同模型，任务记录分别保存服务商、模型、开始时间、状态、提取知识点数量、API 提供的用量和安全提示。沿用 IndexedDB v3 的可选字段，原有库可继续读取。重排、续页、导出和重新编辑仍使用同一份结构化内容。

## 密钥与连接测试

- 默认密钥保留在标签页 React 会话内存，刷新后清除。按服务商分别保存于内存，只有处理当前模型的请求会以 Authorization 请求头临时传给 Node.js。第四轮的 dotenv 配置入口已迁移到设置页面。
- Windows 本机保存需要开启开关并点击保存。服务探测当前用户的 DPAPI 加密和解密能力，再把加密结果存于 `%LOCALAPPDATA%\ZhiyiAI\credentials`。再次加载只向浏览器返回配置状态和模型，密钥仅在后端按需解密用于请求。安全存储不可用时禁用开关。
- Node.js 绑定 `127.0.0.1`。校验 Host、Origin 和应用请求头，限制一分钟 24 次、并发 2 路、单图 12 MB 和 JPEG、PNG、WebP 文件头，应用设置请求超时。服务商目标为固定 HTTPS 地址，禁止重定向。上游错误转为固定的中文提示，认证信息不进入任务记录、源码、环境文件、浏览器持久化存储或日志。
- 连接测试只向所选模型发送简单 JSON 请求并验证确认字段。状态区分缺少密钥、密钥无效、账户余额或额度不足、模型不存在或无权限、网络失败、超时和模型不支持任务。连接成功仅验证文字请求和结构化结果，图片能力标签依据模型表。

## 已执行的验收

| 项目 | 实测结果 |
| --- | --- |
| TypeScript 与 Vite | `npm.cmd run build` 成功。主 JS 包约 524 KB，Vite 显示体积提示。 |
| 双服务商和错误路径 | `npm.cmd run test:server` 通过 11/11。覆盖固定目标、认证隔离、两家请求格式、结构校验、用量、视觉门控和错误分类。适配器联调使用本地合成响应。 |
| Windows DPAPI | 本机 Windows 使用测试凭据实际加密写入临时目录，新实例解密读取，两家独立删除，二进制文件中无测试凭据明文。测试后清理临时目录。 |
| 浏览器模型设置 | Windows Edge 验证服务商切换、密码显示和隐藏、错误提示、刷新清除会话密钥、本机加密保存后刷新使用、删除以及 390×844 手机视口。服务商响应为本地合成数据。 |
| 双服务商文字与图片链路 | 同样的合成教材内容从两家适配器所在的完整本机流程各产出 3 张结构卡。OpenAI 图片输入封装经过测试，使用 1×1 PNG 测试文件；浏览器校对后切到 DeepSeek Pro 提取文字。DeepSeek Flash 图片请求格式通过本机接口测试。 |
| PNG、知识库与复习 | Edge 完成 1440×1920 PNG 下载，9 张合成卡和 PNG 入库，读取来源、服务商、模型、Token 用量和任务状态，刷新后重开、再次导出、编辑、保存和复习。 |
| 第三、四轮回归 | 四种模板、长内容拆成 3 张卡、PNG 回读、旧版卡与复习历史、老数据库迁移和保存幂等均通过。桌面与窄屏布局测试通过，前端回归无控制台错误。 |

合成样本涵盖边际效用的定义、公式与递减规律。对应证据见 [模型设置移动视口](screenshots/phase-7/model-settings-mobile.png)、[合成响应导出的 PNG](screenshots/phase-7/fixture-poster.png) 和 [模板回归截图目录](screenshots/phase-7/regression/)。

## 待真实联调

| 验收项目 | 状态 |
| --- | --- |
| OpenAI 连接、文字提取与三张真实结构卡 | 待开发者在本机输入可用 API Key。 |
| DeepSeek 连接、文字提取与三张真实结构卡 | 待开发者在本机输入可用 API Key。 |
| 大学教材照片识别和语义核对 | 待选择允许用于测试的原始教材照片，并使用真实视觉模型逐项核对转写、公式与问答。 |
| 手机真实相机和安装环境 | 当前覆盖 Edge 手机尺寸模拟。设备安装与手机相机未验收。 |

本机设置入口为 [AI 模型设置](http://localhost:5173/#/ai-settings)。填写两家的密钥后分别测试连接。为教材原文保留核对记录，检查每家至少三张卡的引用、公式与问答，再完成保存和复习。

## 变更文件

| 类型 | 文件 |
| --- | --- |
| 新增后端 | `server/providers/capabilities.mjs`、`server/providers/openai.mjs`、`server/providers/deepseek.mjs`、`server/providers/index.mjs`、`server/credentials.mjs` |
| 修改后端 | `server/server.mjs`、`server/schemas.mjs` |
| 新增前端 | `src/pages/AiSettings.tsx`、`src/components/AiModelPicker.tsx`、`src/data/aiSession.tsx`、`src/data/aiClient.ts` |
| 修改前端 | `src/App.tsx`、`src/navigation.ts`、`src/pages/Settings.tsx`、`src/pages/Generate.tsx`、`src/data/extractionApi.ts`、`src/data/repository.ts`、`src/data/generator.ts`、`src/styles.css` |
| 运行配置与说明 | `package.json`、`vite.config.ts`、`backend.env.example`、`README.md`、本记录 |
| 验收 | `server/server.integration.test.mjs`、`server/test-fixture.mjs`、`docs/screenshots/phase-5/verify.mjs`（增加指定截图目录选项）、`docs/screenshots/phase-7/` |
