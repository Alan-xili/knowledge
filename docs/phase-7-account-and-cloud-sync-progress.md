# 账号系统与云同步进度

## 本轮实际实现

- 增加了可以直接使用的本机账号系统，不依赖 Supabase 即可工作。
- 本机模式支持用户名注册、账号密码登录、退出登录和修改密码。密码使用浏览器 Web Crypto PBKDF2 加盐哈希保存，不写入明文密码。
- 未登录时不能进入学习工作台、知识库、复习和设置页面。登录状态存储为本机会话标识。
- 每个本机账号使用独立的 IndexedDB 数据库名称，切换账号不会读取上一个账号的卡片和复习记录。
- 增加旧版 `zhiyi-ai-local` 数据库的首次登录迁移：原有知识卡、复习记录、课程、标签、PNG 和生成记录会复制到当前账号数据库，旧数据保留不删除，并使用迁移标记避免重复导入。
- Supabase 配置存在时，认证层自动切换到邮箱注册、邮箱登录、邮箱找回密码和云端会话。原有 Supabase SQL 与云端同步层保留。
- 云端模式下知识卡和复习记录写入前端 RLS 保护的表。同步失败时本地保存完成并提示，不清理本地数据。

## 如何使用本机账号

1. 启动 `npm.cmd run dev`。
2. 打开 `http://localhost:5173/`。
3. 点击「注册新账号」。
4. 输入用户名和至少 8 位密码，再确认密码。
5. 返回登录，输入账号和密码。
6. 进入个人中心可以修改密码或退出登录。

本机账号只存在当前浏览器和当前网址。登录状态使用本地持久存储，刷新或重新打开同一网址会保留；无痕窗口、清除网站数据、换浏览器或换域名后不会共享。要在 Windows 和 Android 之间同步，需要按 `docs/supabase-setup.md` 配置 Supabase。

## 云端文件

- `src/data/auth.tsx` 本机和 Supabase 双模式认证。
- `src/pages/Auth.tsx` 登录与注册页面。
- `src/pages/Account.tsx` 个人中心。
- `src/data/cloudSync.ts` 云端读写层。
- `src/data/repository.ts` 账号分区 IndexedDB 与云端合并入口。
- `supabase/migrations/20261216_account_sync.sql` profiles、知识卡、复习记录、课程、标签和 RLS。
- `.env.example`、`docs/supabase-setup.md` 配置说明。

## 实际验证

- `npm.cmd run build` 通过。
- `npm.cmd run test:server` 15/15 通过。
- Edge 浏览器实际完成本机账号注册、登录并进入学习工作台。单独浏览器上下文完成账号 A/B 注册、登录、退出；A 写入 1 条本地卡片后，B 数据库计数为 0，重新登录 A 后该条仍在。页面错误数为 0。
- 真实 Supabase 用户 A/B RLS 隔离仍需配置 Supabase 后测试，不能伪造通过。

## 当前限制

本机模式没有跨设备同步和邮箱找回密码。云端 Storage 图片同步还未接入，当前云端同步覆盖知识卡、复习记录、课程和标签。Supabase 未配置时个人中心显示“当前为本机模式”。

## GitHub 三次实际迭代

三次迭代和提交号见 [docs/github-iterations.md](github-iterations.md)。`npm.cmd run build` 通过，服务端测试 15/15。GitHub 远程仓库尚未创建，推送步骤见 [docs/github-publishing.md](github-publishing.md)。


