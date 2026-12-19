import type { VisualDesign } from './visualTypes'

export type Mastery = 'new' | 'learning' | 'mastered'
export type ReviewRating = 'mastered' | 'fuzzy' | 'forgot'
export type CardColor = 'mint' | 'blue' | 'lilac' | 'peach'

export interface KnowledgeCard {
  id: string; title: string; body: string; course: string; tags: string[]; knowledgePoint: string
  tip: string; question: string; answer: string; explanation: string
  createdAt: string; updatedAt: string; mastery: Mastery; deletedAt: string | null
  favorite: boolean; color: CardColor
  visual?: VisualDesign
  sourceId?: string
  conceptId?: string
}
export interface Course { id: string; name: string; createdAt: string }
export interface Tag { id: string; name: string; createdAt: string }
export interface ReviewRecord {
  id: string; cardId: string; cardTitle: string; question: string; userAnswer: string
  expectedAnswer: string; rating: ReviewRating; correct: boolean; createdAt: string
}
export function validateCard(input: Partial<KnowledgeCard>): string | null {
  if (!input.title?.trim()) return '请输入知识卡标题。'
  if (input.title.trim().length > 120) return '标题不能超过 120 个字符。'
  if (!input.body?.trim()) return '请输入知识卡正文。'
  if (input.body.length > 12000) return '正文不能超过 12,000 个字符。'
  if (input.tags && (input.tags.length > 20 || input.tags.some((tag) => tag.length > 40))) return '标签最多 20 个，每个不能超过 40 个字符。'
  return null
}
export const nowIso = () => new Date().toISOString()
export const newId = () => crypto.randomUUID()
