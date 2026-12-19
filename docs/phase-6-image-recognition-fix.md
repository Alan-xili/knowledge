# 图片识别故障修复记录

## 原始故障

页面选择图片和预览均正常。点击图片转写后，服务端 `loadImage` 先要求 multipart 文件的 MIME 必须是 `image/jpeg`、`image/png` 或 `image/webp`，再按该 MIME 检查文件签名。部分截图工具或浏览器会发送空 MIME 或 `application/octet-stream`，这会让有效截图在签名检查前被拒绝。旧逻辑也会把 MIME 元数据与真实格式不一致的有效图片当作损坏。

## 修复内容

- `server/server.mjs` 新增 `detectImageType`。PNG 检查 PNG 签名、IHDR 和 IEND，JPEG 检查 SOI/EOI，WebP 检查 RIFF/WEBP 及 VP8、VP8L 或 VP8X 块。
- 服务端以二进制识别结果作为 Data URL MIME，避免重复编码。浏览器提供的 MIME 和扩展名只用于前端筛选，不再否决有效的二进制图片。
- `src/pages/Generate.tsx` 允许空 MIME 的图片文件进入后端，也允许 MIME 与文件扩展名不一致的文件进入二进制校验。超过 12 MB 和空文件仍会拦截。
- `server/server.integration.test.mjs` 增加空 MIME、错误 MIME 和错误扩展名的 PNG 回归测试。

## 实际测试

- 附件截图文件 `C:\Users\123\AppData\Local\Temp\codex-clipboard-ed33d336-8a4a-4b1d-bfe0-32bf0fe481f5.png` 已读取到本机，大小 49,113 字节，前八字节为 `89504E470D0A1A0A`，属于 PNG。该文件未被写入项目或测试报告。
- 新增测试使用真实 PNG 二进制，分别模拟空 MIME、JPEG MIME 和 `.png`/`.jpg` 扩展名不一致。两种情况下服务端均按 `image/png` 生成 Data URL，并进入视觉请求。
- 已直接读取用户附件临时文件 `codex-clipboard-ed33d336-8a4a-4b1d-bfe0-32bf0fe481f5.png`，再故意以 `application/octet-stream` 和无图片扩展名上传到本机服务。实际响应 HTTP 200，发送给视觉适配器的 Data URL 为 `data:image/png;base64,...`。
- 损坏内容仍返回图片识别错误。PNG、JPEG 和 WebP 结构分支均保留校验。
- 真实 DeepSeek 中转站请求尚未执行，因为本轮没有使用聊天中暴露的密钥，也没有新的应用内凭据。当前代码会把图片作为 `image_url` 发送到 DeepSeek 适配器。若模型或中转站不支持图片，服务商会返回真实的能力或参数错误，页面会展示该错误。

## 重新验收

1. 在项目目录运行 `npm.cmd run dev`。
2. 打开 `http://localhost:5173/`，进入「AI 模型设置」。
3. 选择 OpenAI 兼容中转站，填写你确认支持图片的模型和本机新 API Key，测试连接。
4. 进入「AI 知识生成」，选择「图片」，选择原数学题截图，勾选上传确认，点击「开始图片转写」。
5. 校对低置信文字、公式、题干和选项，再点击提取知识卡。答案无法由资料确定时保持待核对。

## 未完成事项

真实 DeepSeek `deepseek-flash` 是否支持视觉输入取决于当前中转站账户和模型路由，尚未用真实账户验证。不能把本地文件校验通过等同于模型识别成功。若服务商返回模型不支持图片，应改用其实际可用的视觉模型或先使用 OCR 文字流程。
