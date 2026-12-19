export type ProviderId = 'openai' | 'deepseek'
export const providerNames: Record<ProviderId, string> = { openai: 'OpenAI', deepseek: 'DeepSeek' }
export const fallbackCatalog: ModelCatalog = {
  openai: { name: 'OpenAI', defaultModel: 'gpt-4.1', models: [{ id: 'gpt-4.1', vision: true, text: true, structured: 'schema' }, { id: 'gpt-4.1-mini', vision: true, text: true, structured: 'schema' }, { id: 'gpt-4.1-nano', vision: true, text: true, structured: 'schema' }] },
  deepseek: { name: 'DeepSeek', defaultModel: 'deepseek-flash', models: [{ id: 'deepseek-flash', vision: true, text: true, structured: 'json' }, { id: 'deepseek-v4-pro', vision: false, text: true, structured: 'json' }] },
}
export interface ModelCapability { id: string; vision: boolean | 'unknown'; text: boolean; structured: 'schema' | 'json' }
export type ModelCatalog = Record<ProviderId, { name: string; defaultModel: string; models: ModelCapability[] }>
export type OpenAiMode = 'official' | 'compatible'
export type ApiProtocol = 'responses' | 'chat_completions'
export interface Selection { provider: ProviderId; model: string; mode?: OpenAiMode; baseUrl?: string; protocol?: ApiProtocol }
export interface AiRequest extends Selection { key?: string; saved?: boolean }
export interface TokenUsage { input?: number; output?: number; total?: number }
export interface TestedConnection extends Selection { ok: true; testedAt: string; status: number; capabilities: ModelCapability }
export interface SavedProfile extends Partial<Selection> { savedAt?: string; unreadable?: boolean }
export interface StorageStatus { available: boolean; profiles: Partial<Record<ProviderId, SavedProfile>> }

export class AiClientError extends Error {
  constructor(message: string, public code: string, public retryable = false, public requestId?: string, public httpStatus?: number, public upstreamStatus?: number) { super(message) }
}

export async function aiApi<T>(
  path: string, config?: AiRequest, body?: FormData | object, signal?: AbortSignal, attempts = 1,
): Promise<T> {
  const headers = new Headers({ 'x-zhiyi-app': '1' })
  if (config) {
    headers.set('x-zhiyi-provider', config.provider)
    headers.set('x-zhiyi-model', config.model)
    if (config.mode) headers.set('x-zhiyi-openai-mode', config.mode)
    if (config.baseUrl) headers.set('x-zhiyi-base-url', config.baseUrl)
    if (config.protocol) headers.set('x-zhiyi-protocol', config.protocol)
    if (config.key) {
      if (!/^[!-~]{8,512}$/.test(config.key)) throw new AiClientError('API Key 格式无效，请检查是否包含空格。', 'invalid_key')
      headers.set('authorization', 'Bearer ' + config.key)
    } else if (config.saved) headers.set('x-zhiyi-credential', 'saved')
  }
  if (body && !(body instanceof FormData)) headers.set('content-type', 'application/json')
  for (let attempt = 0; ; attempt++) {
    try {
      const configuredBase = (import.meta.env.VITE_ZHIYI_API_URL as string | undefined)?.trim().replace(/\/+$/, '')
      const response = await fetch((configuredBase ? configuredBase + '/api/' : '/api/') + path, {
        method: path === 'health' ? 'GET' : 'POST', headers, signal,
        body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
        cache: 'no-store', redirect: 'error',
      })
      const data = await response.json().catch(() => undefined)
      if (signal?.aborted) throw signal.reason
      if (!data || !response.ok) throw new AiClientError(data?.error ?? '本机 AI 服务未返回有效响应。', data?.code ?? 'unavailable', Boolean(data?.retryable), data?.requestId, data?.httpStatus ?? response.status, data?.upstreamStatus)
      return data as T
    } catch (error) {
      if (signal?.aborted) throw signal.reason
      const failure = error instanceof AiClientError ? error : new AiClientError('无法连接本机 AI 服务，请检查服务是否已启动。', 'network', true)
      if (!failure.retryable || attempt + 1 >= attempts) throw failure
      await new Promise<void>((resolve, reject) => {
        if (signal?.aborted) return reject(signal.reason)
        const aborted = () => { window.clearTimeout(timer); reject(signal?.reason) }
        const timer = window.setTimeout(() => { signal?.removeEventListener('abort', aborted); resolve() }, 900)
        signal?.addEventListener('abort', aborted, { once: true })
      })
    }
  }
}
