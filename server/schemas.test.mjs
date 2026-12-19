import test from 'node:test'
import assert from 'node:assert/strict'
import { validateTranscription, validateExtraction } from './schemas.mjs'

test('transcription accepts ordered, typed text and formula segments', () => {
  const value = { segments: [{ id: 's1', kind: 'text', text: '边际效用是新增消费带来的额外满足。', uncertain: false }, { id: 's2', kind: 'formula', text: 'MU = ΔTU / ΔQ', uncertain: false }], warnings: [] }
  assert.equal(validateTranscription(value), value)
})

test('transcription rejects empty recognized content', () => {
  assert.throws(() => validateTranscription({ segments: [], warnings: [] }), /没有识别到/)
})

test('structured cards require source excerpts that match the corrected transcription', () => {
  const segments = [{ id: 's1', kind: 'text', text: '边际效用 MU = ΔTU / ΔQ 表示总效用变化除以消费数量变化。', uncertain: false }]
  const value = { analysis: { subject: '微观经济学', chapter: '消费者行为', theme: '边际效用', relations: [] }, cards: [{
    title: '边际效用', coreKnowledge: '新增消费带来的额外满足程度。', explanation: '它反映消费量变化带来的总效用变化。', summary: '边际效用描述额外满足。',
    keyTerms: ['边际效用'], formulas: [{ text: 'MU = ΔTU / ΔQ', latex: 'MU = \\frac{\\Delta TU}{\\Delta Q}', symbols: ['MU：边际效用', 'ΔTU：总效用变化', 'ΔQ：消费数量变化'], segmentId: 's1' }],
    examples: [], commonMistakes: [], evidence: [{ segmentId: 's1', quote: '边际效用 MU = ΔTU / ΔQ' }],
    question: '边际效用公式是什么？', answer: 'MU = ΔTU / ΔQ。', templateHint: 'journal',
    definition: '新增消费带来的满足程度。', conditions: ['其他条件不变'], originalExercise: '', standardAnswer: '', solutionSteps: [],
    reasoning: '依据教材定义。', extension: '', practiceQuestion: '若总效用变化为 6、消费增加 2 单位，MU 为多少？',
    practiceAnswer: '3。', practiceExplanation: '根据 MU=ΔTU/ΔQ，6/2=3。', practiceIsAiExtension: true,
  }] }
  assert.equal(validateExtraction(value, segments), value)
  value.cards[0].evidence[0].quote = '教材没有的推断'
  assert.throws(() => validateExtraction(value, segments), /来源摘录无法与校对文本匹配/)
})

test('structured cards reject missing review answers and invalid source ids', () => {
  const segments = [{ id: 's1', kind: 'text', text: '概念内容。', uncertain: false }]
  const base = { title: '标题', coreKnowledge: '核心内容', explanation: '解释', summary: '', keyTerms: [], formulas: [], examples: [], commonMistakes: [], evidence: [{ segmentId: 's1', quote: '概念内容' }], question: '问题', answer: '', templateHint: 'journal', definition: '', conditions: [], originalExercise: '', standardAnswer: '', solutionSteps: [], reasoning: '', extension: '', practiceQuestion: '', practiceAnswer: '', practiceExplanation: '', practiceIsAiExtension: false }
  assert.throws(() => validateExtraction({ analysis: { subject: '', chapter: '', theme: '', relations: [] }, cards: [base] }, segments), /缺少标题、知识点、解释或问答/)
  base.answer = '答案'
  base.evidence[0].segmentId = 'missing'
  assert.throws(() => validateExtraction({ analysis: { subject: '', chapter: '', theme: '', relations: [] }, cards: [base] }, segments), /来源摘录无法/)
})
