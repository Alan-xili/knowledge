# GitHub Pages 与 AI 后端

GitHub Pages 只能运行 Vite 编译后的静态前端。AI 模型目录、API Key 测试、图片转写和知识提取都由 `server/server.mjs` 提供，不能在 Pages 上直接执行。

## 部署远程后端

1. 在 Render 创建 Web Service，连接 `Alan-xili/knowledge` 仓库。
2. Render 会读取根目录的 `render.yaml`。构建命令是 `npm ci`，启动命令是 `node server/server.mjs`。
3. 部署完成后得到类似 `https://zhiyi-ai-api.onrender.com` 的地址。
4. 在 GitHub 仓库打开 Settings → Secrets and variables → Actions → Variables → New repository variable。
5. 变量名填写 `VITE_ZHIYI_API_URL`，值填写 Render 地址，不要在结尾加 `/api`。
6. 重新运行 Actions 的 `Deploy Zhiyi AI to GitHub Pages`。构建会把这个地址写入前端。

Render 运行在 Linux，不能使用 Windows DPAPI，所以“保存到本机”会被禁用。用户仍可在当前页面会话输入自己的 API Key，密钥只通过 HTTPS 请求发送到该后端，不会写入仓库。Render 免费服务可能休眠，第一次请求会较慢。

后端的 `CORS_ORIGINS` 只允许 `https://alan-xili.github.io`。如绑定自定义域名，需要同时修改 Render 环境变量和仓库配置。不要把 `service_role` 密钥或任何个人 API Key 放入 Render 环境变量或 GitHub。

## 当前未连接远程后端时

GitHub 页面仍会显示 OpenAI 和 DeepSeek 的目录模型，可以选择模型，但测试连接、模型列表、图片识别和 AI 提取会提示“AI 后端未连接”。本机开发仍使用 `npm.cmd run dev` 和 Vite 代理。
