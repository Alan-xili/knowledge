import type { KnowledgeCard, ReviewRecord } from './models'
export interface ActivityPoint { day: string; cards: number; reviews: number }
export const localDateKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
export function activityForWeek(cards: KnowledgeCard[], reviews: ReviewRecord[]): ActivityPoint[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() - (6 - index))
    const key = localDateKey(date)
    return { day: new Intl.DateTimeFormat('zh-CN', { weekday: 'short' }).format(date), cards: cards.filter((card) => localDateKey(new Date(card.createdAt)) === key).length, reviews: reviews.filter((record) => localDateKey(new Date(record.createdAt)) === key).length }
  })
}
export function summarize(cards: KnowledgeCard[], reviews: ReviewRecord[]) {
  const today = localDateKey()
  const days = new Set(reviews.map((record) => localDateKey(new Date(record.createdAt))))
  return {
    cards: cards.length, reviews: reviews.length,
    todayReviews: reviews.filter((record) => localDateKey(new Date(record.createdAt)) === today).length,
    accuracy: reviews.length ? Math.round(reviews.filter((record) => record.correct).length / reviews.length * 100) : 0,
    mastery: cards.length ? Math.round(cards.filter((card) => card.mastery === 'mastered').length / cards.length * 100) : 0,
    days: days.size,
  }
}
