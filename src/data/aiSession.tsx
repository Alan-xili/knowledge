import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { aiApi, fallbackCatalog, providerNames, type AiRequest, type ModelCatalog, type ProviderId, type StorageStatus, type TestedConnection, type OpenAiMode, type ApiProtocol } from './aiClient'

const defaultModels = { openai: 'gpt-4.1', deepseek: 'deepseek-flash' } as const

function useSessionState() {
  const [provider, setProvider] = useState<ProviderId>('openai')
  const [openAiMode, setOpenAiMode] = useState<OpenAiMode>('official')
  const [baseUrl, setBaseUrl] = useState('')
  const [protocol, setProtocol] = useState<ApiProtocol>('responses')
  const [manualModel, setManualModel] = useState('')
  const [modelsLoading, setModelsLoading] = useState(false)
  const [modelsError, setModelsError] = useState('')
  const [modelsFetched, setModelsFetched] = useState<string[]>([])
  const [models, setModels] = useState<Record<ProviderId, string>>({ ...defaultModels })
  const [keys, setKeys] = useState<Partial<Record<ProviderId, string>>>({})
  const [tests, setTests] = useState<Partial<Record<ProviderId, TestedConnection>>>({})
  const [catalog, setCatalog] = useState<ModelCatalog>(fallbackCatalog)
  const [storage, setStorage] = useState<StorageStatus>()
  const [service, setService] = useState<'loading' | 'online' | 'offline'>('loading')

  useEffect(() => {
    const controller = new AbortController()
    void aiApi<{ providers: ModelCatalog }>('health', undefined, undefined, controller.signal).then(({ providers }) => {
      if (controller.signal.aborted) return
      setCatalog(providers)
      setService('online')
      return aiApi<StorageStatus>('ai/profiles', undefined, undefined, controller.signal).then((status) => {
        if (controller.signal.aborted) return
        setStorage(status)
        const openProfile = status.profiles.openai
        if (openProfile?.mode === 'compatible') {
          setOpenAiMode('compatible')
          setBaseUrl(openProfile.baseUrl ?? '')
          setProtocol(openProfile.protocol ?? 'responses')
          setManualModel(openProfile.model ?? '')
          if (openProfile.model) setModels((previous) => ({ ...previous, openai: openProfile.model! }))
        }
        const sorted = (Object.keys(providerNames) as ProviderId[]).filter((id) => status.profiles[id]?.model)
          .sort((a, b) => (status.profiles[b]?.savedAt ?? '').localeCompare(status.profiles[a]?.savedAt ?? ''))
        setModels((previous) => {
          const next = { ...previous }
          for (const id of sorted) next[id] = status.profiles[id]!.model!
          return next
        })
        if (sorted[0]) setProvider(sorted[0])
      }).catch(() => { if (!controller.signal.aborted) setStorage({ available: false, profiles: {} }) })
    }).catch(() => { if (!controller.signal.aborted) { setCatalog(fallbackCatalog); setService('offline') } })
    return () => controller.abort()
  }, [])

  const model = provider === 'openai' && openAiMode === 'compatible' ? manualModel || models.openai : models[provider]
  const key = keys[provider] ?? ''
  const savedProfile = storage?.profiles[provider]
  const capability = catalog?.[provider].models.find((item) => item.id === model) ??
    (provider === 'openai' && openAiMode === 'compatible' && model ? { id: model, vision: 'unknown' as const, text: true, structured: protocol === 'responses' ? 'schema' as const : 'json' as const } : undefined)
  const request: AiRequest = { provider, model, ...(provider === 'openai' ? { mode: openAiMode, ...(openAiMode === 'compatible' ? { baseUrl: baseUrl.trim(), protocol } : {}) } : {}), key: key.trim() || undefined, saved: Boolean(savedProfile?.model) }

  function changeKey(value: string) {
    setKeys((previous) => ({ ...previous, [provider]: value }))
    setTests((previous) => ({ ...previous, [provider]: undefined }))
  }

  function changeModel(value: string) {
    setModels((previous) => ({ ...previous, [provider]: value }))
    setTests((previous) => ({ ...previous, [provider]: undefined }))
  }

  function selectProvider(value: ProviderId) {
    setProvider(value)
    setTests({})
  }

  function changeMode(value: OpenAiMode) {
    setOpenAiMode(value)
    if (value === 'compatible') {
      setManualModel('')
      setModelsFetched([])
      setModelsError('')
      setModels((previous) => ({ ...previous, openai: '' }))
    } else {
      setModels((previous) => ({ ...previous, openai: 'gpt-4.1' }))
    }
    setTests((previous) => ({ ...previous, openai: undefined }))
  }

  function updateBaseUrl(value: string) {
    setBaseUrl(value)
    setModelsFetched([])
    setModelsError('')
    setManualModel('')
    setModels((previous) => ({ ...previous, openai: '' }))
    setTests((previous) => ({ ...previous, openai: undefined }))
  }

  function changeProtocol(value: ApiProtocol) {
    setProtocol(value)
    setTests((previous) => ({ ...previous, openai: undefined }))
  }

  function selectModel(value: string) {
    if (provider === 'openai' && openAiMode === 'compatible') setManualModel(value)
    else changeModel(value)
  }

  async function fetchModels(signal: AbortSignal) {
    setModelsLoading(true)
    setModelsError('')
    try {
      const result = await aiApi<{ models: string[] }>('ai/models', request, undefined, signal)
      setModelsFetched(result.models)
      if (result.models.length) setManualModel((previous) => result.models.includes(previous) ? previous : result.models[0])
      return result.models
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : '无法获取模型列表。'
      setModelsError(message + ' 可以手动输入模型名称。')
      throw reason
    } finally { setModelsLoading(false) }
  }

  function recordTest(value: TestedConnection) {
    setTests((previous) => ({ ...previous, [value.provider]: value }))
  }

  function clearTest() {
    setTests((previous) => ({ ...previous, [provider]: undefined }))
  }

  async function saveProfile(signal: AbortSignal) {
    const current = { ...request, saved: false }
    await aiApi('ai/save', current, undefined, signal)
    setStorage((previous) => previous && ({
      ...previous, profiles: { ...previous.profiles, [current.provider]: { model: current.model, mode: current.mode, baseUrl: current.baseUrl, protocol: current.protocol, savedAt: new Date().toISOString() } },
    }))
    setKeys((previous) => ({ ...previous, [current.provider]: undefined }))
  }

  async function deleteProfile(signal: AbortSignal) {
    if (savedProfile) await aiApi('ai/delete', { provider, model }, undefined, signal)
    setStorage((previous) => previous && ({ ...previous, profiles: { ...previous.profiles, [provider]: undefined } }))
    changeKey('')
    changeModel(catalog?.[provider].defaultModel ?? defaultModels[provider])
  }

  return {
    provider, setProvider: selectProvider, model, changeModel, selectModel, key, changeKey, catalog, capability,
    openAiMode, changeMode, baseUrl, updateBaseUrl, protocol, changeProtocol, modelsFetched, modelsLoading, modelsError, fetchModels,
    storage, service, savedProfile, request, connected: tests[provider], recordTest, clearTest, saveProfile, deleteProfile,
  }
}

const AiSession = createContext<ReturnType<typeof useSessionState> | null>(null)
export function AiSessionProvider({ children }: { children: ReactNode }) {
  const session = useSessionState()
  return <AiSession.Provider value={session}>{children}</AiSession.Provider>
}

export function useAiSession() {
  const session = useContext(AiSession)
  if (!session) throw new Error('AI 会话尚未初始化。')
  return session
}
