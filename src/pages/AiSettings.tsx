import { Eye, EyeOff, KeyRound, LockKeyhole, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { SectionHead } from '../components/Shared'
import { AiModelPicker } from '../components/AiModelPicker'
import { aiApi, AiClientError, providerNames, type TestedConnection } from '../data/aiClient'
import { useAiSession } from '../data/aiSession'

export function AiSettings() {
  const ai = useAiSession()
  const [reveal, setReveal] = useState(false)
  const [optIn, setOptIn] = useState(false)
  const [pending, setPending] = useState<'test' | 'save' | 'delete' | 'models'>()
  const [feedback, setFeedback] = useState<{ error: boolean; text: string }>()
  const running = useRef<AbortController | undefined>(undefined)
  const request = ai.request
  const hasKey = Boolean(request.key || request.saved)
  const compatible = ai.provider === 'openai' && ai.openAiMode === 'compatible'
  const testDisabled = ai.service !== 'online' || Boolean(pending) || !hasKey || !request.model.trim() || (compatible && !ai.baseUrl.trim())
  const structureLabel = compatible
    ? ai.protocol === 'chat_completions'
      ? 'JSON Output（不承诺严格 Structured Outputs）'
      : ai.connected ? 'Responses 严格 Schema 请求已接受' : 'Responses 严格 Schema 请求（待中转站验收）'
    : ai.capability?.structured === 'schema' ? '严格 JSON Schema 请求' : 'JSON 输出与本机校验'
  useEffect(() => () => running.current?.abort(), [])
  useEffect(() => {
    setReveal(false); setOptIn(false); setFeedback(undefined)
  }, [ai.provider, ai.model])

  async function perform(action: NonNullable<typeof pending>) {
    if (running.current) return
    if (action === 'test') ai.clearTest()
    const controller = new AbortController()
    running.current = controller
    setPending(action)
    setFeedback(undefined)
    try {
      if (action === 'test') {
        const result = await aiApi<TestedConnection>('ai/test', request, undefined, controller.signal)
        ai.recordTest(result)
        setFeedback({ error: false, text: '连接成功 · HTTP ' + result.status + ' · ' + result.model + ' · ' + (result.protocol === 'chat_completions' ? 'JSON 输出（未验证严格 Structured Outputs）' : result.mode === 'compatible' ? 'Responses API 严格 Schema 请求已被接受' : 'Responses API 严格 JSON Schema') })
      } else if (action === 'models') {
        const models = await ai.fetchModels(controller.signal)
        setFeedback({ error: false, text: '模型列表获取成功 · HTTP 200 · 共 ' + models.length + ' 个模型。请选择账户实际可用的模型。' })
      } else if (action === 'save') {
        await ai.saveProfile(controller.signal)
        setFeedback({ error: false, text: '已使用 Windows 加密保存，可在刷新后继续使用。' })
        setOptIn(false)
      } else {
        await ai.deleteProfile(controller.signal)
        setFeedback({ error: false, text: '已删除当前服务商的配置。' })
        setOptIn(false)
      }
    } catch (reason) {
      if (!controller.signal.aborted) {
        const detail = reason instanceof AiClientError ? reason.message + (reason.httpStatus ? ' · HTTP ' + reason.httpStatus : '') : '操作失败，请重试。'
        setFeedback({ error: true, text: detail })
      }
    } finally { running.current = undefined; setPending(undefined) }
  }

  return <>
    <div className="page-heading"><h1>AI 模型设置</h1><p>选择 OpenAI 官方 API、OpenAI 兼容中转站或 DeepSeek，为图片转写和知识提取配置 API Key。</p></div>
    {ai.service === 'offline' && <p className="error-note" role="alert">网页已打开，但 AI 后端没有连接。GitHub Pages 只能托管前端，不能直接测试 API 或保存密钥。请启动本机 `npm.cmd run dev`，或在部署平台配置 `VITE_ZHIYI_API_URL` 指向远程 Node 后端。</p>}
    <div className="page-columns ai-settings">
      <section className="panel section-panel">
        <SectionHead title="连接配置" action={<span className="icon-tile lilac"><KeyRound size={19} /></span>} />
        <AiModelPicker disabled={Boolean(pending)} />
        {ai.provider === 'openai' && <label className="field"><span>OpenAI 连接方式</span>
          <select aria-label="OpenAI 连接方式" value={ai.openAiMode} disabled={Boolean(pending)} onChange={(event) => ai.changeMode(event.target.value as 'official' | 'compatible')}>
            <option value="official">OpenAI 官方 API</option><option value="compatible">OpenAI 兼容中转站（KKRICH / KKAI）</option>
          </select>
        </label>}
        {compatible && <>
          <label className="field"><span>Base URL</span><input aria-label="中转站 Base URL" type="url" inputMode="url" autoComplete="url"
            value={ai.baseUrl} disabled={Boolean(pending)} placeholder="https://api.kkai.win（完整路径待确认）"
            onChange={(event) => ai.updateBaseUrl(event.target.value)} />
            <small>新域名的 API 路径尚待确认。请粘贴服务商确认的完整 Base URL；应用只会在其后追加所选接口路径，不会自动补写 /v1。</small>
          </label>
          <label className="field"><span>API 协议</span>
            <select aria-label="中转站 API 协议" value={ai.protocol} disabled={Boolean(pending)} onChange={(event) => ai.changeProtocol(event.target.value as 'responses' | 'chat_completions')}>
              <option value="responses">Responses API（优先）</option><option value="chat_completions">Chat Completions API</option>
            </select>
          </label>
          <div className="ai-settings-actions">
            <button className="button secondary" type="button" disabled={Boolean(pending) || !hasKey || !ai.baseUrl.trim()} onClick={() => void perform('models')}>
              <RefreshCw size={16} />{pending === 'models' || ai.modelsLoading ? '正在获取模型…' : '获取可用模型'}
            </button>
          </div>
          {ai.modelsError && <p className="error-note" role="alert">{ai.modelsError}</p>}
          {!!ai.modelsFetched.length && <p className="success-note" role="status">已从当前账户读取 {ai.modelsFetched.length} 个模型；模型可用性以本次账户响应为准。</p>}
        </>}
        <div className="field">
          <label htmlFor="ai-key">{providerNames[ai.provider]} API Key</label>
          <div className="ai-key-field">
            <input id="ai-key" type={reveal ? 'text' : 'password'} value={ai.key} maxLength={512} autoComplete="off" autoCapitalize="none" spellCheck={false}
              disabled={Boolean(pending)} placeholder={request.saved ? '已保存，可填写新密钥替换' : '输入当前服务商的密钥'}
              onChange={(event) => { ai.changeKey(event.target.value); setFeedback(undefined) }} />
            <button type="button" className="icon-button" aria-label={reveal ? '隐藏密钥' : '显示密钥'} aria-pressed={reveal}
              onClick={() => setReveal(!reveal)}>{reveal ? <EyeOff size={19} /> : <Eye size={19} />}</button>
          </div>
          <small>默认仅在当前标签页的会话中使用，刷新或关闭后清除。</small>
        </div>
        <label className="upload-consent ai-save-toggle">
          <input type="checkbox" role="switch" checked={optIn} disabled={!ai.storage?.available || Boolean(pending)}
            onChange={(event) => setOptIn(event.target.checked)} />
          <span>本机保存配置</span>
        </label>
        <p className="studio-hint">{ai.storage?.available
          ? '启用后可将当前服务商的密钥和模型用 Windows 当前用户加密保存。'
          : ai.service === 'offline' ? '本机 AI 服务未运行。请启动项目。'
            : !ai.storage ? '正在检查 Windows 安全存储…' : '当前环境无法使用 Windows 安全存储，本机保存已禁用。'}</p>
        {ai.savedProfile?.unreadable && <p className="error-note">本机凭据无法读取，可将其删除后重新配置。</p>}
        <div className="ai-settings-actions">
          <button type="button" className="button primary" disabled={testDisabled} onClick={() => void perform('test')}>{pending === 'test' ? '正在测试…' : '测试连接'}</button>
          <button type="button" className="button secondary" disabled={!optIn || !request.key || Boolean(pending)} onClick={() => void perform('save')}>{pending === 'save' ? '保存中…' : '保存到本机'}</button>
          <button type="button" className="button secondary" disabled={Boolean(pending) || (!hasKey && !ai.savedProfile)} onClick={() => void perform('delete')}>删除当前配置</button>
        </div>
        {feedback && <p className={feedback.error ? 'error-note' : 'success-note'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      </section>
      <section className="panel section-panel">
        <SectionHead title="当前模型" action={<span className="icon-tile mint"><LockKeyhole size={18} /></span>} />
        <h3>{providerNames[ai.provider]} · {ai.model}</h3>
        <p className="studio-hint">{compatible ? '兼容站模型能力未知。连接测试检查所选协议和 JSON 响应；图片输入与知识卡字段须通过真实任务进一步验收。' : ai.capability?.vision ? '目录模型资料标示支持教材照片转写；仍需实际图片验收。' : ai.capability ? '支持文字提取，可使用已有校对文字。' : '模型能力将在连接本机服务后显示。'}</p>
        {ai.capability && <div className="tag-list"><span className="tag">文字请求</span><span className="tag">图片输入：{compatible ? '待实际验收' : ai.capability.vision === true ? '模型目录标示支持' : '不支持'}</span><span className="tag">{structureLabel}</span><span className="tag">知识卡字段：待完整提取验收</span></div>}
        <p role="status">{pending === 'test' ? '正在验证文字、认证和接口协议…' : ai.connected ? '连接成功 · HTTP ' + ai.connected.status + ' · ' + new Date(ai.connected.testedAt).toLocaleString('zh-CN') : feedback?.error ? '连接未验证' : '尚未测试连接'}</p>
        {request.saved && <p className="studio-hint">本机已保存 {ai.savedProfile?.model} 的配置。</p>}
      </section>
    </div>
  </>
}
