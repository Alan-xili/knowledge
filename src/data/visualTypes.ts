export const templates = {
  journal: { label: '手账知识海报', description: '理论与章节总结' },
  grid: { label: '分区知识图解', description: '分类与多个概念' },
  flow: { label: '流程图解卡', description: '步骤与事件顺序' },
  compare: { label: '对比总结卡', description: '相似概念与差异' },
} as const
export type Template = keyof typeof templates

export const ratios = {
  '3:4': { width: 720, height: 960 },
  '9:16': { width: 720, height: 1280 },
  '1:1': { width: 720, height: 720 },
} as const
export type Ratio = keyof typeof ratios

export interface VisualModule {
  id: string
  title: string
  content: string
  explanation: string
  terms: string[]
  formulas?: { text: string; latex: string; symbols: string[]; segmentId: string }[]
  examples?: { text: string; segmentId: string }[]
  commonMistakes?: string[]
  evidence?: { segmentId: string; quote: string }[]
  question?: string
  answer?: string
  teaching?: {
    definition: string
    conditions: string[]
    originalExercise: string
    standardAnswer: string
    solutionSteps: string[]
    reasoning: string
    extension: string
    practiceQuestion: string
    practiceAnswer: string
    practiceExplanation: string
    practiceIsAiExtension: boolean
    mathChecks?: import('./extractionApi').ExtractedCard['mathChecks']
  }
  cardType?: 'core' | 'formula' | 'example' | 'steps' | 'pitfall' | 'extension' | 'practice'
  conceptId?: string
}

export interface VisualDesign {
  template: Template
  ratio: Ratio
  subtitle: string
  summary: string
  modules: VisualModule[]
  diagram: {
    type: 'linked' | 'grouped' | 'sequence' | 'comparison'
    nodes: string[]
    relations: { from: string; to: string; kind: 'adjacent' | 'next' | 'compare' }[]
  }
}

export function withDiagram(design: VisualDesign): VisualDesign {
  const { modules, template } = design
  const type = { journal: 'linked', grid: 'grouped', flow: 'sequence', compare: 'comparison' } as const
  const kinds = { journal: 'adjacent', grid: 'adjacent', flow: 'next', compare: 'compare' } as const
  return {
    ...design,
    diagram: {
      type: type[template],
      nodes: modules.map(({ id }) => id),
      relations: modules.slice(1).map(({ id }, i) => ({ from: modules[i].id, to: id, kind: kinds[template] })),
    },
  }
}
