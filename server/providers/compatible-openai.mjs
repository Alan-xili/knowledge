import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { AiError } from './errors.mjs'

function isPrivateV4(address) {
  const parts = address.split('.').map(Number)
  const [a, b] = parts
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127)
    || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && (b === 0 || b === 168)) || (a === 198 && (b === 18 || b === 19))
}

function isPrivateV6(address) {
  const value = address.toLowerCase().split('%')[0]
  if (value === '::' || value === '::1' || value.startsWith('fc') || value.startsWith('fd') || /^fe[89ab]/.test(value) || value.startsWith('ff')) return true
  if (value.startsWith('::ffff:')) {
    const mapped = value.slice(7)
    if (isIP(mapped) === 4) return isPrivateV4(mapped)
    return /^::ffff:[0-9a-f]{1,4}:[0-9a-f]{1,4}$/.test(value)
  }
  return false
}

export async function normalizeCompatibleBase(input, resolve = lookup) {
  if (typeof input !== 'string' || input.length > 500) throw new AiError('base_url', '请输入有效的 HTTPS Base URL。', 400)
  let url
  try { url = new URL(input.trim()) } catch { throw new AiError('base_url', 'Base URL 格式无效。', 400) }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new AiError('base_url', 'Base URL 必须为 HTTPS，且不能包含账号、查询参数或片段。', 400)
  }
  if (url.port && url.port !== '443') throw new AiError('base_url', '仅允许 HTTPS 默认端口。', 400)
  if (url.pathname.split('/').some((part) => part === '.' || part === '..' || /%(?:2e|2f|5c)/i.test(part))) throw new AiError('base_url', 'Base URL 路径无效。', 400)
  if (url.hostname === 'api.openai.com' || url.hostname === 'api.deepseek.com') throw new AiError('base_url', '兼容中转站模式不能指向 OpenAI 或 DeepSeek 官方域名。', 400)

  const ipVersion = isIP(url.hostname)
  if (ipVersion) {
    const privateIp = ipVersion === 4 ? isPrivateV4(url.hostname) : isPrivateV6(url.hostname)
    if (privateIp) throw new AiError('base_url', 'Base URL 不能指向本机或私有网络地址。', 400)
  } else {
    if (url.hostname === 'localhost' || !url.hostname.includes('.')) throw new AiError('base_url', 'Base URL 必须指向公开 HTTPS 服务。', 400)
    let records
    try { records = await resolve(url.hostname, { all: true, verbatim: true }) }
    catch { throw new AiError('base_unreachable', '无法解析 Base URL 主机名，请检查域名或网络。', 400) }
    if (!records.length || records.some(({ address }) => {
      const version = isIP(address)
      return !version || (version === 4 ? isPrivateV4(address) : isPrivateV6(address))
    })) throw new AiError('base_url', 'Base URL 主机名解析到本机或私有网络，已拒绝请求。', 400)
  }
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/(?:\/v1){2,}$/i, '/v1')
  return url.toString().replace(/\/+$/, '')
}

function endpoint(base, suffix) {
  return base.replace(/\/+$/, '') + '/' + suffix.replace(/^\/+/, '')
}

export const compatibleOpenAI = {
  async models({ baseUrl }, key, requestId, signal, transport = fetch) {
    const base = await normalizeCompatibleBase(baseUrl)
    let response
    try {
      response = await transport(endpoint(base, 'models'), {
        method: 'GET', signal, redirect: 'error',
        headers: { authorization: 'Bearer ' + key, accept: 'application/json', 'x-client-request-id': requestId },
      })
    } catch {
      if (signal.aborted) throw new AiError('timeout', '模型列表请求超时或已取消。', 504, true)
      throw new AiError('network', '无法连接中转站模型列表，请检查 Base URL 和网络。', 502, true)
    }
    return response
  },
  build({ model, protocol, instructions, text, image, schema, name, maxTokens }) {
    if (protocol === 'responses') {
      const content = [{ type: 'input_text', text }]
      if (image) content.push({ type: 'input_image', image_url: image, detail: 'high' })
      return {
        model, instructions, input: [{ role: 'user', content }], store: false,
        max_output_tokens: maxTokens,
        text: { format: { type: 'json_schema', name, strict: true, schema } },
      }
    }
    const content = image
      ? [{ type: 'text', text }, { type: 'image_url', image_url: { url: image, detail: 'high' } }]
      : text
    return {
      model, max_tokens: maxTokens, response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: instructions + '\n仅返回有效 JSON 对象。JSON 输出字段契约如下（仅用于本机校验，不代表供应商支持严格 Structured Outputs）：' + JSON.stringify(schema) + '\n结构示例：' + JSON.stringify(exampleFor(name)) },
        { role: 'user', content },
      ],
    }
  },
  read(result, protocol) {
    if (protocol === 'responses') {
      const content = (result.output ?? []).flatMap((item) => item.content ?? [])
      return {
        incomplete: result.status !== 'completed',
        refused: content.some((item) => item.type === 'refusal') || result.incomplete_details?.reason === 'content_filter',
        text: content.filter((item) => item.type === 'output_text').map((item) => item.text).join('\n'),
        usage: { input: result.usage?.input_tokens, output: result.usage?.output_tokens, total: result.usage?.total_tokens },
      }
    }
    const choice = result.choices?.[0]
    return {
      incomplete: choice?.finish_reason !== 'stop',
      refused: Boolean(choice?.message?.refusal) || choice?.finish_reason === 'content_filter',
      text: choice?.message?.content,
      usage: { input: result.usage?.prompt_tokens, output: result.usage?.completion_tokens, total: result.usage?.total_tokens },
    }
  },
  url({ baseUrl, protocol }) {
    return endpoint(baseUrl, protocol === 'responses' ? 'responses' : 'chat/completions')
  },
}

function exampleFor(name) {
  if (name === 'zhiyi_connection') return { ok: true }
  if (name === 'zhiyi_transcription') return { segments: [{ kind: 'text', text: '可见文字', uncertain: false }], warnings: [] }
  return { cards: [{ title: '知识点', coreKnowledge: '定义', explanation: '解释', summary: '', keyTerms: [], formulas: [], examples: [], commonMistakes: [], evidence: [{ segmentId: 's1', quote: '原文' }], question: '问题', answer: '答案', templateHint: 'journal' }] }
}

export function parseModels(value) {
  if (!value || !Array.isArray(value.data)) throw new AiError('model_list', '中转站没有返回标准 /models 列表。', 502)
  const models = [...new Set(value.data.map((item) => item?.id).filter((id) => typeof id === 'string' && id.trim() && id.length <= 200))]
  if (!models.length) throw new AiError('model_list', '中转站模型列表为空，请手动输入模型名称。', 502)
  return models.sort((a, b) => a.localeCompare(b))
}
