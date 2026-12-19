import type { KnowledgeCard, ReviewRecord, Course, Tag } from './models'
import type { GenerationJob, SourceRecord } from './repository'
import { supabase } from './supabase'

export type CloudSyncResult = { cards: number; reviews: number; skipped: number }

function ready() {
  if (!supabase) throw new Error('尚未配置 Supabase，请先填写本机环境变量。')
  return supabase
}

export async function pullCloud(userId: string) {
  const client = ready()
  const [cards, reviews, courses, tags] = await Promise.all([
    client.from('knowledge_cards').select('data').eq('user_id', userId),
    client.from('review_records').select('data').eq('user_id', userId),
    client.from('courses').select('data').eq('user_id', userId),
    client.from('tags').select('data').eq('user_id', userId),
  ])
  for (const result of [cards, reviews, courses, tags]) if (result.error) throw result.error
  return {
    cards: cards.data?.map((row) => row.data as KnowledgeCard) ?? [],
    reviews: reviews.data?.map((row) => row.data as ReviewRecord) ?? [],
    courses: courses.data?.map((row) => row.data as Course) ?? [],
    tags: tags.data?.map((row) => row.data as Tag) ?? [],
  }
}

export async function pushCards(userId: string, cards: KnowledgeCard[]) {
  const client = ready()
  if (!cards.length) return
  const { error } = await client.from('knowledge_cards').upsert(cards.map((data) => ({ id: data.id, user_id: userId, data, updated_at: data.updatedAt })), { onConflict: 'id,user_id' })
  if (error) throw error
}

export async function pushReviews(userId: string, reviews: ReviewRecord[]) {
  const client = ready()
  if (!reviews.length) return
  const { error } = await client.from('review_records').upsert(reviews.map((data) => ({ id: data.id, user_id: userId, card_id: data.cardId, data, created_at: data.createdAt })), { onConflict: 'id,user_id' })
  if (error) throw error
}

export async function pushLocalData(userId: string, cards: KnowledgeCard[], reviews: ReviewRecord[], courses: Course[] = [], tags: Tag[] = []): Promise<CloudSyncResult> {
  await Promise.all([pushCards(userId, cards), pushReviews(userId, reviews), pushSmall(userId, 'courses', courses), pushSmall(userId, 'tags', tags)])
  return { cards: cards.length, reviews: reviews.length, skipped: 0 }
}

async function pushSmall(userId: string, table: 'courses' | 'tags', rows: Array<Course | Tag>) {
  if (!rows.length) return
  const { error } = await ready().from(table).upsert(rows.map((data) => ({ id: data.id, user_id: userId, data })), { onConflict: 'id,user_id' })
  if (error) throw error
}

export function isCloudReady() { return Boolean(supabase) }
