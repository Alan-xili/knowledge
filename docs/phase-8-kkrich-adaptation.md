# KKRICH / KKAI 中转站适配记录

日期：2026 年 12 月 10 日

## 实现范围

OpenAI 仍是两个 AI 服务商之一。其下新增官方 API 与兼容中转站两种连接方式；DeepSeek 保持独立。兼容模式提供用户编辑的 Base URL、Responses API（默认）和 Chat Completions API 两种协议、账户模型目录读取及手动模型 ID。

新域名提示为 `api.kkai.win`，但输入框不预填域名或路径。服务商确认完整 URL 后，用户可在本机当前会话输入。应用在该 URL 后追加 `/models`、`/responses` 或 `/chat/completions`，不会再添加 `/v1`；重复尾部 `/v1/v1` 会归一化为单个 `/v1`。旧主机名未作为应用的默认地址写入代码。

用户提供了 KKRICH 文档 URL 和旧 Base URL/接口信息。本次运行环境无法连接该文档站，独立 HTTP 文档抓取超时；因此旧域名资料按用户已核对内容处理，新域名的完整路径、账户模型和协议支持仍待在其控制台确认。

## 协议适配

| 连接方式 | 请求 | 返回读取 | 输出约束 |
| --- | --- | --- | --- |
| OpenAI 官方 | `POST https://api.openai.com/v1/responses` | Responses `output`、`status`、`usage` | 严格 JSON Schema |
| OpenAI 兼容 · Responses | 用户 Base URL 后缀 `/responses` | Responses `output`、`status`、`usage` | 请求严格 JSON Schema；须实测中转模型是否接受 |
| OpenAI 兼容 · Chat Completions | 用户 Base URL 后缀 `/chat/completions` | `choices[0]`、`finish_reason`、`usage` | JSON Output + 本机完整 Schema/来源校验；不宣称严格 Structured Outputs |
| DeepSeek | `POST https://api.deepseek.com/chat/completions` | Chat Completions 格式 | JSON Output + 本机结构校验 |

`GET /models` 使用同一 Base URL 和 Bearer Key，只返回去重后的模型 ID，不保存密钥。连接测试发起最小 JSON 请求，用 HTTP 状态、认证、模型访问和结果结构判断连接。账户模型列表或连接测试不能证明视觉输入和完整知识卡字段可用；图片和完整提取仍须单独验收。

## 安全

- API Key 默认仅在会话内存中。只通过同源本机 API 的 Authorization 头传递，不存入浏览器存储或日志。
- 可选 Windows 本机保存由现有 DPAPI 凭据系统加密；兼容模式额外保存 Base URL、协议和模型。返回前端的 profile 不含密钥。
- 服务只绑定回环地址。中转 Base URL 必须为 HTTPS，拒绝 URL 凭据、查询、片段、非默认端口、OpenAI/DeepSeek 官方地址、本机与私有网络 IP，以及解析到私有网络的主机。API 不跟随重定向。官方 OpenAI / DeepSeek 目标仍是固定常量。
- 上游错误保留 HTTP 状态码，错误正文仅提取受限长度 message，并脱敏 Bearer 与密钥形态字符串。

## 实际执行

| 检查 | 结果 |
| --- | --- |
| 前置快照 | 已创建 `D:\数智编程拍照知识点-backups\phase-7-kkrich-prechange-20261210`，81 个文件、约 1.94 MB，未复制 `.env*`。 |
| 后端测试 | `npm.cmd run test:server`：13/13 通过，含两种中转协议、模型列表、URL 归一化、私网和协议错误路径。响应由本机合成 transport 提供。 |
| 浏览器端到端 | Edge 实际运行兼容设置、模型获取、Responses 与 Chat 测试路径、Chat 提取三张卡、图片请求封装、保存、知识库与复习入口。浏览器脚本通过。模型响应为合成数据。 |
| 构建 | `npm.cmd run build` 成功；Vite 对约 531 KB 主 JS chunk 给出体积提示。 |
| 真实服务商/API | 待真实 API Key、已确认的新 Base URL 完整路径和允许处理的教材照片。未使用真实中转 Key、未调用 KKRICH / KKAI / OpenAI 上游。 |

浏览器回归截图：[中转站设置页](screenshots/phase-8/compat-settings.png)。回归脚本：[verify.mjs](screenshots/phase-8/verify.mjs)。

2026 年 12 月 10 日复核：再次执行 `npm.cmd run test:server`，13/13 项通过；再次执行 `npm.cmd run build`，TypeScript 检查与 Vite 构建通过。构建仍提示主 JavaScript chunk 约 531 KB，属于体积提示，不影响本次构建成功。

## 未完成验收

OpenAI 官方 API 真实连接、KKRICH Responses、KKRICH Chat Completions、真实模型目录内容、教材照片识别精度、图片能力、真实知识卡完整字段/Schema 接受情况均待在用户确认的 URL 和账户下验收。当前浏览器和接口脚本只证明本机请求构造、路径处理、状态显示和数据链行为，不代表真实上游服务已成功。
