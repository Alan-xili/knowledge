import { newId, nowIso, type CardColor } from './models'
import { visualLayout, type VisualCard } from './visualLayout'
import { withDiagram, type Template, type VisualModule } from './visualTypes'
import type { ExtractedCard } from './extractionApi'

const colors: CardColor[] = ['mint', 'lilac', 'blue', 'peach']
const numbered = /^(?:第[一二三四五六七八九十\d]+步[：:\s]*|[（(]?\d+[）).、]\s*|[-•]\s+)/
const labeled = /^([^：:\n]{1,24})[：:]\s*(.+)$/s
const graphemes = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })

export function chooseTemplate(source: string): Template {
  if (/对比|区别|异同|辨析|共同点|优缺点|(?:^|\s)vs\.?(?:\s|$)/im.test(source)) return 'compare'
  if (/流程|步骤|依次|先.+再.+最后|→|第[一二三四五六七八九十\d]+步/.test(source)) return 'flow'
  if (/分类|类别|类型|四种|三种|两种/.test(source)) return 'grid'
  const headings = source.split(/\r?\n/).slice(1).filter((line) => labeled.test(line.trim().replace(numbered, '')))
  return headings.length >= 4 ? 'grid' : 'journal'
}

function extractModule(part: string, index: number, template: Template): VisualModule {
  const text = part.replace(numbered, '').trim()
  const match = text.match(labeled)
  return {
    id: newId(),
    title: match?.[1] ?? (template === 'flow' ? '步骤 ' : '要点 ') + (index + 1),
    content: match?.[2] ?? text,
    explanation: '',
    terms: [],
  }
}

export function summarizeModules(modules: VisualModule[]) {
  return modules.map((module) => {
    const lines = [
      module.title + '：' + module.content,
      module.explanation,
      ...(module.formulas ?? []).map((formula) => '公式：' + formula.text + (formula.symbols.length ? '（' + formula.symbols.join('；') + '）' : '')),
      ...(module.examples ?? []).map((example) => '案例：' + example.text),
      ...(module.commonMistakes ?? []).map((item) => '易错点：' + item),
      module.terms.length ? '关键术语：' + module.terms.join('、') : '',
      module.question ? '复习问题：' + module.question : '',
      module.answer ? '标准答案：' + module.answer : '',
      ...(module.evidence ?? []).map((item) => '来源依据：' + item.quote),
    ]
    return lines.filter(Boolean).join('\n')
  }).join('\n\n')
}

export function syncVisualCard(card: VisualCard): VisualCard {
  const visual = withDiagram(card.visual)
  const body = [summarizeModules(visual.modules), visual.summary && '总结：' + visual.summary].filter(Boolean).join('\n\n')
  const qaModules = visual.modules.filter((module) => module.question && module.answer)
  const question = qaModules.map((module) => module.question).join('\n')
  const answer = qaModules.map((module) => module.answer).join('\n\n')
  const explanations = visual.modules.map((module) => module.explanation).filter(Boolean).join('\n\n')
  const hasStructuredContent = visual.modules.some((module) => module.evidence?.length || module.question || module.answer)
  return {
    ...card, visual, body, knowledgePoint: card.title,
    question: question || card.question || '请复述「' + card.title + '」的要点。',
    answer: answer || card.answer || body,
    explanation: hasStructuredContent ? explanations : explanations || card.explanation,
  }
}

export function cardsFromExtraction(results: ExtractedCard[], course: string, _sourceName: string): VisualCard[] {
  if (!results.length) throw new Error('AI 没有提取到知识卡，请检查校对文字后重试。')
  const now = nowIso()
  return results.flatMap((item, index) => {
    // Older IndexedDB cards and earlier extraction payloads predate teaching fields.
    const hasTeachingStructure = Object.hasOwn(item, 'definition') || Object.hasOwn(item, 'practiceQuestion')
    item.keyTerms ??= []; item.formulas ??= []; item.examples ??= []; item.commonMistakes ??= []; item.evidence ??= []
    item.conditions ??= []; item.solutionSteps ??= []; item.definition ??= ''; item.originalExercise ??= ''; item.standardAnswer ??= ''
    item.reasoning ??= ''; item.extension ??= ''; item.practiceQuestion ??= ''; item.practiceAnswer ??= ''; item.practiceExplanation ??= ''
    item.practiceIsAiExtension ??= false
    item.formulas = item.formulas.map((formula) => ({ ...formula, latex: formula.latex ?? formula.text }))
    const conceptId = newId()
    const module: VisualModule = {
      id: newId(), title: item.title, content: item.coreKnowledge, explanation: item.explanation,
      terms: item.keyTerms, formulas: item.formulas, examples: item.examples,
      commonMistakes: item.commonMistakes, evidence: item.evidence,
      question: item.question, answer: item.answer,
      conceptId, cardType: 'core', teaching: { definition: item.definition, conditions: item.conditions,
        originalExercise: item.originalExercise, standardAnswer: item.standardAnswer, solutionSteps: item.solutionSteps,
        reasoning: item.reasoning, extension: item.extension, practiceQuestion: item.practiceQuestion,
        practiceAnswer: item.practiceAnswer, practiceExplanation: item.practiceExplanation, practiceIsAiExtension: item.practiceIsAiExtension,
        mathChecks: item.mathChecks },
    }
    const make = (type: NonNullable<VisualModule['cardType']>, label: string, content: string, explanation: string,
      fields: Partial<VisualModule> = {}, summary = '') => {
      const focused: VisualModule = {
        ...module, id: newId(), cardType: type, title: label, content, explanation, formulas: [], examples: [], commonMistakes: [],
        ...(type === 'practice' ? { question: item.practiceQuestion, answer: item.practiceAnswer } : {}),
        ...fields,
      }
      return syncVisualCard({
        id: newId(), conceptId, title: hasTeachingStructure ? item.title.slice(0, 95) + ' · ' + label : item.title, body: '', course: course.trim() || '未分类', tags: [],
        knowledgePoint: item.title, tip: type === 'pitfall' ? content : '', question: type === 'practice' ? item.practiceQuestion : item.question,
        answer: type === 'practice' ? item.practiceAnswer : item.answer, explanation, createdAt: now, updatedAt: now,
        mastery: 'new', deletedAt: null, favorite: false, color: colors[index % colors.length],
        visual: withDiagram({ template: item.templateHint, ratio: '3:4', subtitle: label, modules: [focused], summary,
          diagram: { type: 'linked', nodes: [], relations: [] } }),
      })
    }
    const coreContent = item.definition && item.definition !== item.coreKnowledge ? item.definition + '\n' + item.coreKnowledge : item.coreKnowledge
    const output = [make('core', hasTeachingStructure ? '核心知识' : item.title, coreContent,
      item.explanation, hasTeachingStructure ? { terms: item.keyTerms } : { terms: item.keyTerms, formulas: item.formulas, examples: item.examples, commonMistakes: item.commonMistakes, evidence: item.evidence }, item.summary)]
    if (hasTeachingStructure) {
      if (item.formulas.length) output.push(make('formula', '公式速记', item.formulas.map(({ text }) => text).join('\n'), item.conditions.join('；'), { formulas: item.formulas, terms: [] }))
      if (item.originalExercise || item.examples.length) output.push(make('example', '例题解析', item.originalExercise || item.examples.map(({ text }) => text).join('\n'), item.standardAnswer, { examples: item.examples }))
      if (item.solutionSteps.length) output.push(make('steps', '解题步骤', item.solutionSteps.map((step, i) => `${i + 1}. ${step}`).join('\n'), item.reasoning))
      if (item.commonMistakes.length) output.push(make('pitfall', '易错点', item.commonMistakes.join('\n'), '请核对公式条件、定义域与适用前提。', { commonMistakes: item.commonMistakes }))
      if (item.extension) output.push(make('extension', '知识拓展', item.extension, 'AI 补充内容，请结合课程资料核验。'))
      if (item.practiceQuestion && item.practiceAnswer) output.push(make('practice', '举一反三 · AI 拓展题', item.practiceQuestion, item.practiceExplanation, {}, '答案：' + item.practiceAnswer + (item.practiceExplanation ? '\n解析：' + item.practiceExplanation : '')))
    }
    return output
  })
}

export function paginateVisualCard(original: VisualCard): VisualCard[] {
  if (visualLayout(original).fits) return [syncVisualCard(original)]
  const base = { ...original, visual: { ...original.visual, summary: '' }, tip: '' }
  const page = (modules: VisualModule[], index: number, footer = false): VisualCard => ({
    ...base,
    id: index === 0 ? original.id : newId(),
    title: original.title + ' · ' + (index + 1),
    tip: footer ? original.tip : '',
    visual: { ...base.visual, modules, summary: footer ? original.visual.summary : '' },
  })
  const result: VisualCard[] = []
  let current: VisualModule[] = []
  const flush = () => {
    if (current.length) result.push(page(current, result.length))
    current = []
  }
  for (const module of original.visual.modules) {
    if (visualLayout(page([...current, module], result.length)).fits) {
      current.push(module)
      continue
    }
    flush()
    if (visualLayout(page([module], result.length)).fits) {
      current.push(module)
      continue
    }
    // Find the longest prefix that fits while preserving the source text and font size.
    const remaining = [...graphemes.segment(module.content)].map(({ segment }) => segment)
    let start = 0
    while (start < remaining.length) {
      const first = start === 0
      const chunk = (end: number): VisualModule => ({
        ...module,
        id: first ? module.id : continuationId,
        title: module.title + (first ? '' : '（续）'),
        content: remaining.slice(start, end).join(''),
        explanation: end === remaining.length ? module.explanation : '',
        terms: end === remaining.length ? module.terms : [],
        formulas: end === remaining.length ? module.formulas : [],
        examples: end === remaining.length ? module.examples : [],
        commonMistakes: end === remaining.length ? module.commonMistakes : [],
        evidence: end === remaining.length ? module.evidence : [],
        question: end === remaining.length ? module.question : '',
        answer: end === remaining.length ? module.answer : '',
      })
      const continuationId = first ? module.id : newId()
      let low = start + 1
      let high = remaining.length
      let end = start
      while (low <= high) {
        const middle = Math.floor((low + high) / 2)
        if (visualLayout(page([chunk(middle)], result.length)).fits) { end = middle; low = middle + 1 }
        else high = middle - 1
      }
      if (end === start) throw new Error('标题、说明或关键词占用空间过多。请选择 9:16，或将长说明移到模块正文后拆分。')
      current.push(chunk(end))
      start = end
      if (start < remaining.length) flush()
    }
    if (!remaining.length) throw new Error('模块说明过长。请将长说明移到模块正文后拆分。')
  }
  flush()
  const last = result.length - 1
  if (last < 0) throw new Error('请添加至少一个知识模块。')
  const lastPage = page(result[last].visual.modules, last, true)
  if (visualLayout(lastPage).fits) result[last] = lastPage
  else {
    const footerModules = [
      { id: newId(), title: '总结', content: original.visual.summary, explanation: '', terms: [] },
      { id: newId(), title: '记忆提示', content: original.tip, explanation: '', terms: [] },
    ].filter((item) => item.content.trim())
    const footerPage = page(footerModules, result.length)
    if (!footerModules.length || !visualLayout(footerPage).fits) throw new Error('总结或记忆提示过长。请将长文字移到模块正文后拆分。')
    result.push(footerPage)
  }
  return result.map((card, i) => syncVisualCard({ ...card, color: colors[i % colors.length] }))
}

export function generateFromText(source: string, course: string): VisualCard[] {
  const lines = source.trim().split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (source.trim().length < 8) throw new Error('请输入至少 8 个字符的学习资料。')
  const template = chooseTemplate(source)
  const first = lines[0]
  const hasTitle = lines.length > 1 && first.length <= 42 && !/[。！？!?：:；;]/.test(first) && !numbered.test(first)
  const parts = (hasTitle ? lines.slice(1) : lines).flatMap((line) =>
    labeled.test(line.replace(numbered, '')) ? [line] : line.split(/(?<=[。！？；])\s*/u).filter(Boolean),
  )
  const footer = (pattern: RegExp) => parts.find((part) => pattern.test(part))
  const summaryLine = footer(/^(总结|小结|共同点|异同)[：:]/)
  const tipLine = footer(/^(记忆提示|记忆口诀|口诀)[：:]/)
  const modules = parts.filter((part) => part !== summaryLine && part !== tipLine).map((part, i) => extractModule(part, i, template))
  if (!modules.length) throw new Error('请在标题、总结或口诀之外添加至少一个知识点。')
  const title = hasTitle ? first.replace(/^#+\s*/, '') || '学习笔记' : first.split(/[，。；！？：:\n]/)[0].slice(0, 24) || '学习笔记'
  const summary = summaryLine ?? ''
  const tip = tipLine?.replace(/^[^：:]*[：:]\s*/, '') ?? ''
  const now = nowIso()
  return paginateVisualCard({
    id: newId(), title, body: '', course: course.trim() || '未分类', tags: [], knowledgePoint: title,
    tip, question: '', answer: '', explanation: '', createdAt: now, updatedAt: now,
    mastery: 'new', deletedAt: null, favorite: false, color: 'mint',
    visual: withDiagram({ template, ratio: '3:4', subtitle: '', modules, summary, diagram: { type: 'linked', nodes: [], relations: [] } }),
  })
}
