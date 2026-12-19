import type { KnowledgeCard } from './models'
import { formulaGraphic } from './formulaGraphic'
import { ratios, type VisualModule } from './visualTypes'

export const posterFont = '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "DengXian", "Segoe UI", sans-serif'
const width = 720
const margin = 40
let measure: CanvasRenderingContext2D | null = null
const segments = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })

export interface TextBlock {
  graphic?: { uri: string; width: number; height: number }
  lines: string[]
  size: number
  leading: number
  bold: boolean
  height: number
  kind?: 'definition' | 'explanation' | 'formula' | 'example' | 'warning' | 'practice' | 'source'
}

function block(text: string, maxWidth: number, size: number, leading: number, bold = false, kind?: TextBlock['kind']): TextBlock {
  measure ??= document.createElement('canvas').getContext('2d')
  const lines: string[] = []
  if (!text.trim()) return { lines, size, leading, bold, height: 0 }
  if (measure) measure.font = (bold ? '700 ' : '400 ') + size + 'px ' + posterFont
  for (const paragraph of text.trim().split(/\r?\n/)) {
    let line = ''
    const words = paragraph.match(/[A-Za-z0-9_.+=/-]+|[^\n]/gu) ?? []
    for (const word of words) {
      const fits = (value: string) => (measure?.measureText(value).width ?? [...value].length * size) <= maxWidth - 4
      const closingPunctuation = /^[，。！？；：、）》】”’…,.!?;:)}\]]+$/u.test(word)
      if (fits(word)) {
        if (line && !fits(line + word)) {
          if (closingPunctuation) { line += word; continue }
          lines.push(line.trimEnd()); line = ''
        }
        line += line || word.trim() ? word : ''
      } else if (line && closingPunctuation) {
        // Keep closing punctuation attached to the preceding Chinese phrase.
        line += word
      } else {
        for (const { segment } of segments.segment(word)) {
          if (line && !fits(line + segment)) { lines.push(line.trimEnd()); line = '' }
          line += segment
        }
      }
    }
    lines.push(line.trimEnd())
  }
  return { lines, size, leading, bold, height: lines.length * leading, kind }
}

function moduleBlocks(module: VisualModule, availableWidth: number) {
  const blocks = [
    block(module.title, availableWidth, 24, 33, true),
    block(module.content, availableWidth, 22, 32, false, 'definition'),
    block(module.explanation, availableWidth, 20, 29, false, 'explanation'),
    block(module.terms.length ? '关键词 · ' + module.terms.join(' / ') : '', availableWidth, 18, 26, true),
    ...(module.formulas ?? []).flatMap((item) => {
      const graphic = formulaGraphic(item.latex)
      if (!graphic) return [block('公式 · ' + item.text + '\n' + item.symbols.join('；'), availableWidth, 23, 31, true, 'formula')]
      const scale = Math.min(1, availableWidth / graphic.width)
      const height = Math.ceil(graphic.height * scale)
      return [{ ...block('', availableWidth, 23, 31), kind: 'formula' as const, height: height + 12,
        graphic: { ...graphic, height, width: graphic.width * scale } },
        block(item.symbols.join('；'), availableWidth, 18, 25, false, 'formula')]
    }),
    ...(module.examples ?? []).map((item) => block('例题 / 案例 · ' + item.text, availableWidth, 18, 25, false, 'example')),
    ...(module.commonMistakes ?? []).map((item) => block('易错点 · ' + item, availableWidth, 17, 24, true, 'warning')),
    ...(module.question ? [block('复习问题 · ' + module.question, availableWidth, 18, 26, true, 'practice')] : []),
    ...(module.answer ? [block('参考答案 · ' + module.answer, availableWidth, 17, 24, false, 'practice')] : []),
    ...(module.evidence ?? []).map((item) => block('来源 · ' + item.quote, availableWidth, 15, 21, false, 'source')),
  ].filter((item) => item.height)
  return { blocks, height: blocks.reduce((sum, item) => sum + item.height, 0) + Math.max(0, blocks.length - 1) * 4 + 30 }
}

export type VisualCard = KnowledgeCard & { visual: NonNullable<KnowledgeCard['visual']> }

export function visualLayout(card: VisualCard) {
  const design = card.visual
  const { height } = ratios[design.ratio]
  const badges = block(card.course, 405, 18, 25, true)
  const title = block(card.title, 546, 46, 57, true)
  const subtitle = block(design.subtitle, 546, 20, 29)
  const headerBottom = 70 + badges.height + title.height + subtitle.height
  const twoColumns = (design.template === 'compare' || design.template === 'grid') && design.modules.length > 1
  const gap = twoColumns ? 34 : 17
  const cellWidth = twoColumns ? (width - margin * 2 - gap) / 2 : width - margin * 2 - (design.template === 'flow' ? 62 : 0)
  const textOffset = design.template === 'journal' ? 66 : twoColumns ? 19 : 22
  const cells = []
  let nextY = headerBottom + 24
  for (let index = 0; index < design.modules.length; index += twoColumns ? 2 : 1) {
    const row = design.modules.slice(index, index + (twoColumns ? 2 : 1))
    const layout = row.map((module) => moduleBlocks(module, cellWidth - textOffset - 17))
    const rowHeight = Math.max(...layout.map((item) => item.height))
    const startX = margin + (design.template === 'flow' ? 62 : 0)
    for (let column = 0; column < layout.length; column++) {
      cells.push({ ...layout[column], x: startX + column * (cellWidth + gap), y: nextY, width: cellWidth, height: rowHeight, textOffset })
    }
    nextY += rowHeight + (twoColumns ? 24 : gap)
  }
  const summary = block(design.summary, 596, 21, 29)
  const tip = block(card.tip, 596, 21, 29)
  const footerHeight = [summary, tip].filter((item) => item.height).reduce((sum, item) => sum + 27 + item.height, 0)
  const footerY = Math.max(nextY + 5, height - 55 - footerHeight - 19)
  const maxModules = { journal: 5, grid: 4, flow: 6, compare: 2 }[design.template]
  return {
    width, height, badges, title, subtitle, headerBottom, cells, summary, tip, footerHeight, footerY, maxModules,
    fits: design.modules.length <= maxModules && footerY + (footerHeight ? footerHeight + 19 : 0) <= height - 55,
  }
}
