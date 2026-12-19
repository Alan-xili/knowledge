# GitHub 源码仓库发布

本项目已经在本机初始化 Git，并建立 `main` 分支。提交历史包含一个源码起点和三次有实际修改的迭代。仓库不包含 `node_modules`、`dist` 或 `.env.local`。公开配置模板 `.env.example` 只含空值。

## 在 GitHub 创建远程仓库

1. 登录 GitHub，点击右上角 `+` → `New repository`。
2. 仓库名填写 `zhiyi-ai`。
3. 如果课程教师需要直接访问，创建 `Public` 仓库；如果先自行检查密钥和资料，先选 `Private`，之后可在 Settings → Danger Zone 更改。
4. 不要勾选 Add a README、.gitignore 或 License，因为本机项目已包含这些文件。
5. 创建仓库后复制 GitHub 提供的 HTTPS 仓库地址，在本机项目目录运行：

```powershell
git remote add origin https://github.com/你的用户名/zhiyi-ai.git
git push -u origin main
```

Git 第一次推送时按 Git Credential Manager 打开的浏览器流程授权。不要把 Personal Access Token 写进命令、聊天或文件。

## 发布后的运行方式

GitHub Repository 用于托管源码和提交历史。当前系统包括 `127.0.0.1:4174` Node AI 服务，所以 GitHub Pages 不能承载完整应用。仓库克隆后运行 `npm install` 和 `npm run dev` 可在本机运行。

如需公网在线演示，需要部署支持 Node.js 的托管服务。公开 Supabase Project URL 和 anon key 可配置在托管平台环境变量中。AI 用户 Key 和 Supabase service_role key 不得放入前端构建参数或仓库。云端 Storage 尚未实现，现阶段私人图片仍保存在浏览器本机。

## GitHub Pages

仓库中的 `.github/workflows/deploy-pages.yml` 会在每次推送 `main` 后执行 `npm ci`、`npm run build`，再把 `dist/` 发布到 GitHub Pages。首次使用时打开仓库 Settings → Pages，在 Build and deployment 的 Source 中选择 **GitHub Actions**。部署完成后访问：

`https://alan-xili.github.io/knowledge/`

这个页面可以向同学分享前端界面。它不会读取你电脑的 IndexedDB，也不会显示你本机已经生成的卡片。要让同学看到同一张卡片，需要下一阶段增加云端卡片分享链接或 Supabase 数据同步，并设置访问权限。

当前版本已经在知识卡详情中提供单卡分享链接。链接把当前卡片数据放入 URL 查询参数，任何获得链接的人都能查看该卡并下载 PNG，不需要账号或云端数据库。分享前应用会提示这是公开链接。卡片内容长度超过限制时需导出 PNG 后发送。
