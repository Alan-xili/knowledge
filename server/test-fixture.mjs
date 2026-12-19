// Synthetic curriculum passages and provider responses for offline tests.
export const segments = [
  { id: 's1', kind: 'text', text: '边际效用是每增加一单位消费带来的额外满足。', uncertain: false },
  { id: 's2', kind: 'formula', text: 'MU = ΔTU / ΔQ', uncertain: false },
  { id: 's3', kind: 'text', text: '其他条件不变时，边际效用通常随消费量增加而递减。例如连吃第二片面包时，新增的满足可能变少。', uncertain: false },
]
export const cards = segments.map((segment, i) => ({
  title: ['边际效用定义', '边际效用公式', '边际效用递减'][i],
  coreKnowledge: segment.text, explanation: ['边际效用衡量额外满足。', '总效用变化量除以消费量变化量。', '递减描述的是新增满足的变化。'][i],
  summary: '', keyTerms: ['边际效用'], formulas: i === 1 ? [{ text: segment.text, latex: 'MU = \\frac{\\Delta TU}{\\Delta Q}', symbols: ['MU：边际效用'], segmentId: segment.id }] : [],
  examples: i === 2 ? [{ text: '连吃第二片面包时，新增的满足可能变少。', segmentId: segment.id }] : [],
  commonMistakes: [], evidence: [{ segmentId: segment.id, quote: segment.text }],
  question: ['什么是边际效用？', '边际效用公式是什么？', '新增满足通常如何变化？'][i],
  answer: ['每增加一单位消费带来的额外满足。', 'MU = ΔTU / ΔQ', '在其他条件不变时，通常递减。'][i], templateHint: 'journal',
  definition: '', conditions: [], originalExercise: '', standardAnswer: '', solutionSteps: [], reasoning: '', extension: '',
  practiceQuestion: '', practiceAnswer: '', practiceExplanation: '', practiceIsAiExtension: false,
}))
export const samplePng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=', 'base64')
export const testKeys = { openai: 'synthetic-openai-key', deepseek: 'synthetic-deepseek-key' }

export function fixtureTransport(received = []) {
  return async (url, init) => {
    if (init.method === 'GET' && url.endsWith('/models')) {
      received.push({ url, method: 'GET', auth: init.headers.authorization, redirect: init.redirect })
      return Response.json({ data: [{ id: 'study-vision-model' }, { id: 'study-text-model' }] })
    }
    const body = JSON.parse(init.body)
    const provider = url.includes('deepseek.com') ? 'deepseek' : 'openai'
    const protocol = url.endsWith('/responses') ? 'responses' : 'chat_completions'
    const auth = init.headers.authorization
    received.push({ url, body, auth, redirect: init.redirect, protocol })
    if (auth === 'Bearer synthetic-no-credit') return Response.json({ error: { code: 'insufficient_quota' } }, { status: 429 })
    if (auth === 'Bearer synthetic-no-model') return Response.json({ error: { code: 'model_not_found' } }, { status: 404 })
    if (auth === 'Bearer synthetic-timeout') return Response.json({}, { status: 504 })
    if (auth === 'Bearer synthetic-network-failure') throw new TypeError('Synthetic transport failure')
    if (auth === 'Bearer synthetic-unsupported-task') return Response.json({}, { status: 400 })
    if (auth !== 'Bearer ' + testKeys[provider]) return Response.json({ error: { message: 'Invalid ' + auth } }, { status: 401 })
    const input = JSON.stringify(body.input ?? body.messages.at(-1))
    const inputText = protocol === 'responses' ? body.input[0].content[0].text : body.messages.at(-1).content
    const request = typeof inputText === 'string' && inputText.startsWith('{') ? JSON.parse(inputText) : {}
    const source = request.segments
    const idFor = (id, quote = '') => {
      const original = segments[Number(id.slice(1)) - 1]?.text ?? ''
      return source?.find((item) => (quote && (item.text.includes(quote) || quote.includes(item.text)))
        || (original && (item.text.includes(original) || original.includes(item.text))))?.id ?? source?.[Number(id.slice(1)) - 1]?.id ?? id
    }
    const selected = request.focus ? [cards.find(card => request.focus.includes(card.title)) ?? cards[0]] : cards
    const resultCards = selected.map((card) => ({
      ...card,
      formulas: card.formulas.map((item) => ({ ...item, segmentId: idFor(item.segmentId, item.text) })),
      examples: card.examples.map((item) => ({ ...item, segmentId: idFor(item.segmentId, item.text) })),
      evidence: card.evidence.map((item) => ({ ...item, segmentId: idFor(item.segmentId, item.quote) })),
    }))
    const result = request.task === 'source_analysis' ? { subject: '经济学', chapter: '', theme: '边际效用', relations: [] }
      : input.includes('返回 JSON 连接确认') ? { ok: true } : input.includes('data:image/png;base64,')
      ? { segments: segments.map(({ id, ...segment }) => segment), warnings: [] } : { analysis: { subject: '经济学', chapter: '', theme: '边际效用', relations: [] }, cards: resultCards }
    return Response.json(protocol === 'responses'
      ? { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(result) }] }], usage: { input_tokens: 10, output_tokens: 20, total_tokens: 30 } }
      : { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(result) } }], usage: { prompt_tokens: 11, completion_tokens: 21, total_tokens: 32 } })
  }
}
