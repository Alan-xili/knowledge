# 知忆 AI 三次真实修改记录

本记录对应 Git 中三次独立修改提交。基础源码快照提交 `f483753` 用于建立版本起点，不计入三次迭代。

| 次数 | Git 提交 | 修改与原因 | 验证 |
| --- | --- | --- | --- |
| 第一次 | `c6bab47 feat(auth): add password visibility controls` | 登录和注册密码默认隐藏，增加显示/隐藏按钮，减少输入错误；保留密码管理器 autocomplete。 | 后续 `npm.cmd run build` 通过；浏览器注册登录回归可正常输入密码。 |
| 第二次 | `a1a7655 fix(auth): limit repeated local password guesses` | 本机账号连续输错 5 次后锁定 1 分钟，成功登录后清除失败次数；密码修改时将 Web Crypto 计算与 IndexedDB 写事务分开，避免事务等待期间失效。 | `npm.cmd run build` 通过；账号注册、登录及退出回归已执行。锁定时长逻辑通过源码审查，未进行五次失败等待一分钟的耗时 UI 测试。 |
| 第三次 | 本次文档与 SQL 提交 | 补 GitHub 发布说明和三次过程记录，明确 GitHub Pages 与本机 Node 服务的部署差别；在复习记录 RLS 上撤销 authenticated 的 UPDATE/DELETE 表权限，保持只追加。 | `npm.cmd run build` 通过；服务端 15/15 通过；Edge 两个本机账号注册、登录、退出，A/B IndexedDB 分区隔离通过。真实 Supabase 双账号仍待云端配置。 |

日期：2026-12-19（本次工作区对话日期）。源码快照和迭代提交都由 Codex 执行，记录没有把此前计划写成实际历史。Vite 构建存在约 3.2 MB 主 JS 包大小提示。
