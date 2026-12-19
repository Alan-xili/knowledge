export const transcriptionSchema = {
  type: 'object', additionalProperties: false, required: ['segments', 'warnings'],
  properties: {
    segments: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['kind', 'text', 'uncertain'], properties: {
      kind: { type: 'string', enum: ['text', 'formula', 'diagram_label', 'question', 'knowledge'] }, text: { type: 'string' }, uncertain: { type: 'boolean' },
    } } }, warnings: { type: 'array', items: { type: 'string' } },
  },
}
export const extractionSchema = {
  type: 'object', additionalProperties: false, required: ['analysis', 'cards'], properties: {
    analysis: { type: 'object', additionalProperties: false, required: ['subject', 'chapter', 'theme', 'relations'], properties: {
      subject: { type: 'string' }, chapter: { type: 'string' }, theme: { type: 'string' },
      relations: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['from', 'to', 'relation'], properties: { from: { type: 'string' }, to: { type: 'string' }, relation: { type: 'string' } } } },
    } },
    cards: { type: 'array', items: {
    type: 'object', additionalProperties: false,
    required: ['title', 'coreKnowledge', 'explanation', 'summary', 'keyTerms', 'formulas', 'examples', 'commonMistakes', 'evidence', 'question', 'answer', 'templateHint', 'definition', 'conditions', 'originalExercise', 'standardAnswer', 'solutionSteps', 'reasoning', 'extension', 'practiceQuestion', 'practiceAnswer', 'practiceExplanation', 'practiceIsAiExtension'],
    properties: {
      title: { type: 'string' }, coreKnowledge: { type: 'string' }, explanation: { type: 'string' }, summary: { type: 'string' },
      keyTerms: { type: 'array', items: { type: 'string' } },
      formulas: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['text', 'latex', 'symbols', 'segmentId'], properties: { text: { type: 'string' }, latex: { type: 'string' }, symbols: { type: 'array', items: { type: 'string' } }, segmentId: { type: 'string' } } } },
      examples: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['text', 'segmentId'], properties: { text: { type: 'string' }, segmentId: { type: 'string' } } } },
      commonMistakes: { type: 'array', items: { type: 'string' } },
      evidence: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['segmentId', 'quote'], properties: { segmentId: { type: 'string' }, quote: { type: 'string' } } } },
      question: { type: 'string' }, answer: { type: 'string' }, templateHint: { type: 'string', enum: ['journal', 'grid', 'flow', 'compare'] },
      definition: { type: 'string' }, conditions: { type: 'array', items: { type: 'string' } },
      originalExercise: { type: 'string' }, standardAnswer: { type: 'string' }, solutionSteps: { type: 'array', items: { type: 'string' } },
      reasoning: { type: 'string' }, extension: { type: 'string' }, practiceQuestion: { type: 'string' },
      practiceAnswer: { type: 'string' }, practiceExplanation: { type: 'string' }, practiceIsAiExtension: { type: 'boolean' },
    },
  } } },
}
function validationError(message) {
  return Object.assign(new Error(message), { name: 'ValidationError' })
}

function matchesSchema(value, schema) {
  if (schema.type === 'string') return typeof value === 'string' && (!schema.enum || schema.enum.includes(value))
  if (schema.type === 'boolean') return typeof value === 'boolean'
  if (schema.type === 'array') return Array.isArray(value) && value.every((item) => matchesSchema(item, schema.items))
  return Boolean(value && typeof value === 'object' && !Array.isArray(value)
    && schema.required.every((key) => Object.hasOwn(value, key) && matchesSchema(value[key], schema.properties[key]))
    && Object.keys(value).every((key) => Object.hasOwn(schema.properties, key)))
}

export function validateAnalysis(value) {
  if (!matchesSchema(value, extractionSchema.properties.analysis) ||
      value.subject.length > 100 || value.chapter.length > 200 || value.theme.length > 500 ||
      value.relations.length > 40 || value.relations.some(item => Object.values(item).some(text => text.length > 500))) {
    throw validationError('资料理解结果无效，请缩短资料后重试。')
  }
  return value
}

const str = (v, max, name) => { if (typeof v !== 'string' || v.length > max) throw validationError(name + ' 字段无效或过长。') }
export function validateTranscription(value, includeIds = true) {
  const segment = transcriptionSchema.properties.segments.items
  const schema = includeIds ? { ...transcriptionSchema, properties: { ...transcriptionSchema.properties,
    segments: { type: 'array', items: { ...segment, required: [...segment.required, 'id'], properties: { ...segment.properties, id: { type: 'string' } } } },
  } } : transcriptionSchema
  if (!matchesSchema(value, schema) || value.segments.length > 250 || value.warnings.length > 30) throw validationError('识别结果结构无效，请重试或手动整理资料。')
  for (const item of value.segments) {
    if (!['text', 'formula', 'diagram_label', 'question', 'knowledge'].includes(item.kind) || typeof item.uncertain !== 'boolean') throw new Error('识别片段字段无效，请重新识别。')
    str(item.text, 3000, '识别片段'); if (!item.text.trim()) throw new Error('识别结果包含空片段，请重新识别。')
  }
  value.warnings.forEach((item) => str(item, 300, '识别提示'))
  if (!value.segments.length) throw validationError('没有识别到可用文字，请尝试光线更好、文字更清晰的照片。')
  return value
}
export function validateExtraction(value, segments) {
  if (!matchesSchema(value, extractionSchema) || value.cards.length < 1 || value.cards.length > 12) throw validationError('知识卡结构无效，请重试或减少资料范围。')
  for (const [key, max] of [['subject', 100], ['chapter', 200], ['theme', 500]]) str(value.analysis[key], max, '资料分析 ' + key)
  if (value.analysis.relations.length > 40) throw validationError('知识关系数量超出限制。')
  const source = new Map(segments.map((item) => [item.id, item.text]))
  for (const card of value.cards) {
    for (const [key, max] of [['title', 180], ['coreKnowledge', 5000], ['explanation', 5000], ['summary', 2000], ['question', 1000], ['answer', 5000], ['definition', 5000], ['originalExercise', 5000], ['standardAnswer', 5000], ['reasoning', 5000], ['extension', 3000], ['practiceQuestion', 3000], ['practiceAnswer', 3000], ['practiceExplanation', 5000]]) str(card[key], max, key)
    for (const key of ['conditions', 'solutionSteps']) if (!Array.isArray(card[key]) || card[key].length > 30 || card[key].some((value) => typeof value !== 'string' || value.length > 2000)) throw validationError(key + ' 字段无效。')
    if (typeof card.practiceIsAiExtension !== 'boolean') throw validationError('practiceIsAiExtension 字段无效。')
    if (!card.title.trim() || !card.coreKnowledge.trim() || !card.explanation.trim() || !card.question.trim() || !card.answer.trim()) throw new Error('知识卡缺少标题、知识点、解释或问答，请检查转写后重试。')
    if (!['journal', 'grid', 'flow', 'compare'].includes(card.templateHint)) throw new Error('AI 返回未知模板。')
    if (!Array.isArray(card.keyTerms) || card.keyTerms.length > 24 || !Array.isArray(card.formulas) || card.formulas.length > 12 ||
        !Array.isArray(card.examples) || card.examples.length > 12 || !Array.isArray(card.commonMistakes) || card.commonMistakes.length > 24) throw new Error('知识卡条目数量超出限制。')
    if (!Array.isArray(card.evidence) || !card.evidence.length) throw new Error('每张卡都必须保留来源依据。')
    for (const evidence of card.evidence) { str(evidence.quote, 1000, '原文依据'); if (!source.has(evidence.segmentId) || !evidence.quote.trim() || !source.get(evidence.segmentId).includes(evidence.quote)) throw new Error('来源摘录无法与校对文本匹配，请重新提取或手动修订。') }
    for (const formula of card.formulas) {
      str(formula.text, 500, '公式')
      str(formula.latex, 1000, 'LaTeX 公式')
      const original = source.get(formula.segmentId)
      if (!original || !formula.text.trim()) throw new Error('公式缺少有效的原文依据。')
      const compact = (value) => value.replace(/\s+/gu, '')
      if (!compact(original).includes(compact(formula.text))) throw validationError('公式与转写原文不一致，请先校对公式或重新提取。')
      if (!Array.isArray(formula.symbols) || formula.symbols.length > 20) throw new Error('公式符号说明数量超出限制。')
      formula.symbols.forEach((item) => str(item, 300, '符号说明'))
    }
    for (const example of card.examples) { str(example.text, 1500, '例子'); if (!source.has(example.segmentId)) throw new Error('例子缺少有效的原文依据。') }
    card.keyTerms.forEach((item) => str(item, 300, '关键术语')); card.commonMistakes.forEach((item) => str(item, 500, '易错提示'))
  }
  return value
}
