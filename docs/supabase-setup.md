# 知忆 AI 云端账号配置

1. 在 Supabase 创建免费项目。
2. 打开 Project Settings → API，复制 Project URL 和 anon/publishable key。
3. 将它们写入项目根目录 `.env.local`：

```env
VITE_SUPABASE_URL=https://你的项目.supabase.co
VITE_SUPABASE_ANON_KEY=你的公开anon密钥
```

4. 在 Supabase SQL Editor 执行 `supabase/migrations/20261216_account_sync.sql`。
5. 在 Authentication → Providers 中启用 Email，按需设置邮箱确认。
6. 重启 `npm.cmd run dev`。

只能使用公开 anon/publishable key。不要填写 service_role key，不要把数据库密码或服务端 Secret 发到聊天或提交到 GitHub。未配置环境变量时，应用自动保留本机模式。
