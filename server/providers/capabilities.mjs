export const providers = {
  openai: {
    name: 'OpenAI', defaultModel: 'gpt-4.1',
    models: [
      { id: 'gpt-4.1', vision: true, text: true, structured: 'schema' },
      { id: 'gpt-4.1-mini', vision: true, text: true, structured: 'schema' },
      { id: 'gpt-4.1-nano', vision: true, text: true, structured: 'schema' },
    ],
  },
  deepseek: {
    name: 'DeepSeek', defaultModel: 'deepseek-flash',
    models: [
      { id: 'deepseek-flash', vision: true, text: true, structured: 'json' },
      { id: 'deepseek-v4-pro', vision: false, text: true, structured: 'json' },
    ],
  },
}

export function findModel(provider, model) {
  if (typeof provider !== 'string' || !Object.hasOwn(providers, provider)) return undefined
  return providers[provider].models.find((entry) => entry.id === model)
}
