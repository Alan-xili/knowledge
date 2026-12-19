# Phase 9 教学型知识卡升级记录

2026-12-15。本轮在原项目上修改，开发前快照位于 `D:\数智编程拍照知识点-backups\phase-9-prechange-20261210`。运行 `npm.cmd run dev` 后访问 http://localhost:5173/ 。使用与原来相同的浏览器和地址可访问原有 IndexedDB 知识库。

## 从资料到复习

1. 图片上传前显示原图并取得上传确认。本机 Node 服务检查文件大小、MIME 和文件签名，将图片字节编码后放入所选协议的视觉输入字段。浏览器可缩放、拖动原图，逐段修订知识点、题干和公式，确认低置信片段。带文字层的 PDF 在本机读取，扫描版需将页面作为图片导入。
2. 校对后的片段先进入独立的资料理解请求。服务端校验学科、章节、主题和关系，再将分析与校对原文一起发送给教学卡生成请求。一次文字提取调用模型两次，图片转写另计一次。成功返回时合计两次提取调用中上游提供的用量。取消或失败仍可能产生上游费用。
3. 结构化响应携带定义、核心内容、解释、公式原文与 LaTeX、符号、条件、例题及解答、步骤、思路、易错点、拓展、练习问答和解析。来源 ID 和摘录需与校对片段匹配，公式原文也需匹配。内容依据仍需使用者核对。
4. 生成器按内容选择核心、公式、例题、步骤、易错、拓展或练习卡，并用 conceptId 关联。用户可调整顺序、增删、编辑公式和问答。重新生成支持知识点或单张卡，用户可关闭建议，或将结果添加为新草稿。
5. 编辑区使用 KaTeX。海报将可解析 LaTeX 转为本地 MathJax SVG，无法转换时回退到公式原文。模板内部为公式、例题、解释等单独分区，沿用既有四种构图与两倍 PNG 导出。
6. 用户确认后，IndexedDB 保存知识卡、PNG、渲染数据和来源关联。图片来源记录包含原图 Blob、原始转写和校对片段。生成记录包含模型与资料分析。旧卡与旧复习记录继续可读，复习使用结构化问答。

## 实际测试

| 本机执行项 | 结果 |
| --- | --- |
| npm.cmd run test:server | 14/14 通过。覆盖来源校验、双协议、凭据隔离、DPAPI、双阶段调用顺序与用量，以及简单算术校验。上游响应由测试程序提供。 |
| npm.cmd run build | TypeScript 与 Vite 通过。主 JS 约 2.96 MB，gzip 约 993 KB，有构建体积提示。 |
| Phase 5 浏览器回归 | 四种模板、长正文拆为三张、1440 × 1920 PNG、390px 无横向页面溢出、复习读回。脚本报告页面错误 0。 |
| Phase 6 smoke / data-chain-fixture | 缺密钥时保留输入并允许重试，旧文本入口可用。三张合成知识卡保留题目、答案和来源，重复保存检查通过。数据库版本 3 的旧卡与历史记录保留。 |
| Phase 7 浏览器回归 | 会话隔离、服务商切换、两条文字路径、图片请求、人工改字、高清 PNG、刷新重读、再次编辑和复习通过。 |
| Phase 8 / 9 浏览器回归 | 兼容站两种协议、模型列表、图片字节、原图与校对区并排、桌面三栏互不覆盖、390px 分步布局通过。文字与图片两条路径各保存五张测试卡。重新生成两种草稿后关闭，原卡标题保留。PDF 文字层标记读取通过。 |

以上五个浏览器脚本在 Edge 运行。390px 为浏览器视口测试。合成图片与合成模型回包用于复现数据传递和交互，未衡量真实 OCR 或教学准确率。

## 截图

- [桌面教学卡编辑](screenshots/phase-9/teaching-cards-desktop.png)
- [手机教学卡编辑](screenshots/phase-9/teaching-cards-mobile.png)
- [桌面图片校对，合成经济学样本](screenshots/phase-9/image-proofreading-fixture.png)
- [手机图片校对，同一合成样本](screenshots/phase-9/image-proofreading-mobile-fixture.png)

## 修改文件

| 范围 | 文件 |
| --- | --- |
| 产品界面 | src/pages/Generate.tsx、src/pages/visualStudio.css、src/components/VisualFields.tsx、src/components/VisualPoster.tsx |
| 数据、生成和图形 | src/data/extractionApi.ts、formulaGraphic.ts、generator.ts、models.ts、repository.ts、visualLayout.ts、visualTypes.ts（均在 src/data 下） |
| 构建依赖 | src/assets.d.ts、package.json、package-lock.json |
| 后端 | server/server.mjs、server/schemas.mjs、server/math-check.mjs |
| 服务端测试 | server/math-check.test.mjs、server/schemas.test.mjs、server/server.integration.test.mjs、server/test-fixture.mjs |
| 浏览器回归 | docs/screenshots 下 phase-5/verify.mjs、phase-6/smoke.mjs、phase-7/verify.mjs、phase-8/verify.mjs。另运行既有 phase-6/data-chain-fixture.mjs。回归重新生成截图。 |
| 交付 | 本文及上述四张 Phase 9 截图 |

## 真实教材验收与限制

| 所需样本 | 当前结果 |
| --- | --- |
| 高数公式教材页 | 待提供照片并在应用内配置可用视觉模型。需核对上下标、分数、积分或极限、符号条件及导出后的可读性。 |
| 含完整例题的教材页 | 待实测。需独立核对题干、各步推导、答案、拓展题与刷新后的复习内容。 |
| 手写笔记页 | 待实测。需逐段比对原图、歧义标记、人工校对及重读结果。 |

本轮真实模型调用次数为零。OpenAI、DeepSeek 和兼容中转的真实识别质量均待验收。模型目录和连接测试仅覆盖配置与协议，数学推理能力没有实测评级。自动数学核验限于两整数四则运算与整数或分数结果，其他题型需人工复核。用户修改例题或练习问答后对应核验标记退回待核对。

极长解析和问答可能需要人工拆分。复杂矩阵、跨行公式与手写公式在真实教材 PNG 中的清晰度待核对。重新生成的草稿可来自新模型，保存时仍沿用批次级生成记录。使用应用内 AI 模型设置输入轮换后的凭据即可开始真实验收。
