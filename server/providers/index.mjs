import { openai } from './openai.mjs'
import { deepseek } from './deepseek.mjs'
import { compatibleOpenAI } from './compatible-openai.mjs'
import { AiError } from './errors.mjs'

const adapters = { openai, deepseek }

export function upstreamError(status, detail, key) {
  const code = detail?.error?.code
  const message = typeof detail?.error?.message === 'string' ? detail.error.message.slice(0, 2000) : ''
  const safeDetail = message.replace(/Bearer\s+\S+/gi, 'Bearer [已隐藏]').replaceAll(key, '[已隐藏]').replace(/(?:sk-|key-)[A-Za-z0-9_-]{8,}/g, '[已隐藏]').slice(0, 300)
  if (status === 402 || ['insufficient_quota', 'billing_hard_limit_reached'].includes(code)) return new AiError('quota', safeDetail || '账户余额或额度不足。', 402, false, status)
  if (status === 401 || code === 'invalid_api_key') return new AiError('invalid_key', safeDetail || 'API Key 无效或已撤销。', 401, false, status)
  if (status === 403 || status === 404 || code === 'model_not_found' || /model.*(?:not found|does not exist|access)/i.test(message)) return new AiError('model_access', safeDetail || '模型不存在或当前账户无权访问。', status, false, status)
  if (status === 429) return new AiError('rate_limit', safeDetail || '服务商请求过于频繁。', 429, true, status)
  if (status === 408 || status === 504) return new AiError('timeout', safeDetail || '服务商请求超时。', status, true, status)
  if (status === 400 || status === 422) return new AiError('unsupported_task', safeDetail || '服务商拒绝了当前输入或接口参数。', status, false, status)
  return new AiError('upstream', safeDetail || '服务商返回错误响应。', status, status >= 500, status)
}

export async function invokeProvider({ provider, model, key, mode, baseUrl, protocol }, job, requestId, signal, transport = fetch) {
  const adapter = adapters[provider]
  const compatible = provider === 'openai' && mode === 'compatible'
  const selected = compatible ? compatibleOpenAI : adapter
  const target = compatible
    ? selected.url({ baseUrl, protocol })
    : adapter.url
  let response
  try {
    response = await transport(target, {
      method: 'POST', signal, redirect: 'error',
      headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json', 'x-client-request-id': requestId },
      body: JSON.stringify(selected.build({ ...job, model, protocol })),
    })
  } catch {
    if (signal.aborted) throw new AiError('timeout', 'AI 请求超时或已取消，可重试。', 504, true)
    throw new AiError('network', '无法连接服务商，请检查网络后重试。', 502, true)
  }

  const raw = await response.json().catch(() => undefined)
  if (signal.aborted) throw new AiError('timeout', 'AI 请求超时或已取消，可重试。', 504, true)
  if (!response.ok) throw upstreamError(response.status, raw, key)
  if (!raw || typeof raw !== 'object') throw new AiError('invalid_output', '服务商未返回有效的 JSON。', 502)
  let output
  try { output = selected.read(raw, protocol) } catch { throw new AiError('invalid_output', '服务商响应格式异常。', 502) }
  if (output.refused) throw new AiError('refused', '模型拒绝处理此输入，请检查资料内容。', 422)
  if (output.incomplete) throw new AiError('incomplete', '模型输出未完成，请缩短资料后重试。', 502)
  if (typeof output.text !== 'string' || !output.text.trim() || output.text.includes(key)) {
    throw new AiError('invalid_output', '模型未返回可用的结构化结果。', 502)
  }
  let result
  try { result = JSON.parse(output.text) } catch { throw new AiError('invalid_output', '模型输出无法解析为 JSON。', 502) }
  if (JSON.stringify(result).includes(key)) throw new AiError('invalid_output', '模型未返回可用的结构化结果。', 502)
  const usage = Object.fromEntries(Object.entries(output.usage).filter(([, value]) => Number.isSafeInteger(value) && value >= 0))
  return { result, ...(Object.keys(usage).length ? { usage } : {}) }
}
