import { validateCard, type Course, type KnowledgeCard, type ReviewRecord, type Tag } from './models'
import type { SourceSegment } from './extractionApi'
import type { Selection, TokenUsage } from './aiClient'
export interface PosterEntry { cardId: string; png: Blob }
export type GenerationStatus = 'transcribing' | 'proofreading' | 'extracting' | 'review' | 'failed' | 'cancelled' | 'saved'
export interface GenerationJob {
  generationId: string; sourceName: string; status: GenerationStatus; segments?: SourceSegment[]; originalSegments?: SourceSegment[]
  sourceImage?: Blob
  updatedAt: string; error?: string
  ai?: Selection & { startedAt: string; knowledgeCount?: number; usage?: TokenUsage; analysis?: { subject: string; chapter: string; theme: string; relations: { from: string; to: string; relation: string }[] } }
  transcription?: Selection & { startedAt: string; usage?: TokenUsage }
}
export interface SourceRecord { id: string; generationId: string; sourceName: string; segments: SourceSegment[]; originalSegments?: SourceSegment[]; createdAt: string; image?: Blob }
export interface Repository {
  listCards(includeDeleted?: boolean): Promise<KnowledgeCard[]>
  saveCard(card: KnowledgeCard): Promise<void>
  saveVisualCards(entries: { card: KnowledgeCard; png: Blob }[], job: GenerationJob): Promise<void>
  saveGeneration(job: GenerationJob): Promise<void>
  getGeneration(id: string): Promise<GenerationJob | undefined>
  getSource(id: string): Promise<SourceRecord | undefined>
  getPoster(cardId: string): Promise<Blob | undefined>
  softDeleteCard(id: string): Promise<void>
  listCourses(): Promise<Course[]>; saveCourse(name: string): Promise<void>
  listTags(): Promise<Tag[]>; saveTag(name: string): Promise<void>
  saveReview(record: ReviewRecord, updatedCard: KnowledgeCard): Promise<void>; listReviews(): Promise<ReviewRecord[]>
  mergeCloudData(data: { cards: KnowledgeCard[]; reviews: ReviewRecord[]; courses: Course[]; tags: Tag[] }): Promise<void>
  migrateLegacyData(): Promise<{ cards: number; reviews: number; courses: number; tags: number; posters: number; imported: boolean }>
}
const DB_VERSION = 3
function dbName() { return 'zhiyi-ai-local' + (localStorage.getItem('zhiyi-active-user') ? '-' + localStorage.getItem('zhiyi-active-user') : '') }
const LEGACY_DB = 'zhiyi-ai-local'
type StoreName = 'cards' | 'courses' | 'tags' | 'reviews' | 'posters' | 'generations' | 'sources'
function request<T>(value: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    value.onsuccess = () => resolve(value.result)
    value.onerror = () => reject(value.error ?? new Error('IndexedDB 请求失败。'))
  })
}
function transactionDone(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('本地数据保存失败。'))
    tx.onabort = () => reject(tx.error ?? new Error('本地数据事务已取消。'))
  })
}
function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('此浏览器不支持本地数据存储。'))
    const open = indexedDB.open(dbName(), DB_VERSION)
    open.onupgradeneeded = () => {
      const db = open.result
      if (!db.objectStoreNames.contains('cards')) db.createObjectStore('cards', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('courses')) db.createObjectStore('courses', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('tags')) db.createObjectStore('tags', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('posters')) db.createObjectStore('posters', { keyPath: 'cardId' })
      if (!db.objectStoreNames.contains('generations')) db.createObjectStore('generations', { keyPath: 'generationId' })
      if (!db.objectStoreNames.contains('sources')) db.createObjectStore('sources', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('reviews')) {
        const store = db.createObjectStore('reviews', { keyPath: 'id' })
        store.createIndex('cardId', 'cardId'); store.createIndex('createdAt', 'createdAt')
      }
    }
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error ?? new Error('无法打开本地数据库。'))
    open.onblocked = () => reject(new Error('数据库正在被另一个页面占用，请关闭其他知忆 AI 标签页后重试。'))
  })
}
function openNamedDb(name: string) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(name, DB_VERSION)
    open.onupgradeneeded = () => {
      const db = open.result
      if (!db.objectStoreNames.contains('cards')) db.createObjectStore('cards', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('courses')) db.createObjectStore('courses', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('tags')) db.createObjectStore('tags', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('posters')) db.createObjectStore('posters', { keyPath: 'cardId' })
      if (!db.objectStoreNames.contains('generations')) db.createObjectStore('generations', { keyPath: 'generationId' })
      if (!db.objectStoreNames.contains('sources')) db.createObjectStore('sources', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('reviews')) {
        const store = db.createObjectStore('reviews', { keyPath: 'id' })
        store.createIndex('cardId', 'cardId'); store.createIndex('createdAt', 'createdAt')
      }
    }
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error ?? new Error('无法打开本地数据库。'))
  })
}
async function readAll<T>(name: StoreName): Promise<T[]> {
  const db = await openDb()
  try { const tx = db.transaction(name, 'readonly'); const result = await request(tx.objectStore(name).getAll()) as T[]; await transactionDone(tx); return result }
  finally { db.close() }
}
async function put(name: StoreName, value: object) {
  const db = await openDb()
  try { const tx = db.transaction(name, 'readwrite'); tx.objectStore(name).put(value); await transactionDone(tx) }
  finally { db.close() }
}
async function saveCards(entries: { card: KnowledgeCard; png?: Blob }[]) {
  for (const { card, png } of entries) {
    const invalid = validateCard(card)
    if (invalid) throw new Error(invalid)
    if (png && (!card.visual || png.type !== 'image/png' || !png.size)) throw new Error('卡片图片格式无效。')
  }
  const db = await openDb()
  try {
    const tx = db.transaction(['cards', 'courses', 'tags', 'posters'], 'readwrite')
    for (const { card, png } of entries) {
      tx.objectStore('cards').put(card)
      if (png) tx.objectStore('posters').put({ cardId: card.id, png } satisfies PosterEntry)
      if (card.course.trim()) tx.objectStore('courses').put({ id: card.course.trim().toLocaleLowerCase(), name: card.course.trim(), createdAt: card.createdAt } satisfies Course)
      for (const name of card.tags) {
        const normalized = name.trim()
        if (normalized) tx.objectStore('tags').put({ id: normalized.toLocaleLowerCase(), name: normalized, createdAt: card.createdAt } satisfies Tag)
      }
    }
    await transactionDone(tx)
  } finally { db.close() }
}
export const repository: Repository = {
  async listCards(includeDeleted = false) { return (await readAll<KnowledgeCard>('cards')).filter((card) => includeDeleted || !card.deletedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) },
  async saveCard(card) { await saveCards([{ card }]) },
  async saveVisualCards(entries, job) {
    for (const { card, png } of entries) {
      const invalid = validateCard(card)
      if (invalid) throw new Error(invalid)
      if (!card.visual || png.type !== 'image/png' || !png.size) throw new Error('卡片图片格式无效。')
    }
    const db = await openDb()
    try {
      const tx = db.transaction(['cards', 'courses', 'tags', 'posters', 'generations', 'sources'], 'readwrite')
      const jobs = tx.objectStore('generations')
      const existing = jobs.get(job.generationId)
      existing.onsuccess = () => {
        if ((existing.result as GenerationJob | undefined)?.status === 'saved') return
        for (const { card, png } of entries) {
          tx.objectStore('cards').put({ ...card, sourceId: job.generationId })
          tx.objectStore('posters').put({ cardId: card.id, png } satisfies PosterEntry)
          if (card.course.trim()) tx.objectStore('courses').put({ id: card.course.trim().toLocaleLowerCase(), name: card.course.trim(), createdAt: card.createdAt } satisfies Course)
          for (const tag of card.tags) {
            const name = tag.trim()
            if (name) tx.objectStore('tags').put({ id: name.toLocaleLowerCase(), name, createdAt: card.createdAt } satisfies Tag)
          }
        }
        tx.objectStore('sources').put({ id: job.generationId, generationId: job.generationId, sourceName: job.sourceName, segments: job.segments ?? [], originalSegments: job.originalSegments, createdAt: job.updatedAt, image: job.sourceImage } satisfies SourceRecord)
        jobs.put({ ...job, status: 'saved', error: undefined, updatedAt: new Date().toISOString() })
      }
      await transactionDone(tx)
    } finally { db.close() }
  },
  async saveGeneration(job) {
    const db = await openDb()
    try {
      const tx = db.transaction('generations', 'readwrite')
      const store = tx.objectStore('generations')
      const existing = store.get(job.generationId)
      existing.onsuccess = () => { if ((existing.result as GenerationJob | undefined)?.status !== 'saved') store.put(job) }
      await transactionDone(tx)
    } finally { db.close() }
  },
  async getGeneration(id) {
    const db = await openDb()
    try { const tx = db.transaction('generations', 'readonly'); const job = await request(tx.objectStore('generations').get(id)) as GenerationJob | undefined; await transactionDone(tx); return job }
    finally { db.close() }
  },
  async getSource(id) {
    const db = await openDb()
    try { const tx = db.transaction('sources', 'readonly'); const source = await request(tx.objectStore('sources').get(id)) as SourceRecord | undefined; await transactionDone(tx); return source }
    finally { db.close() }
  },
  async getPoster(cardId) {
    const db = await openDb()
    try {
      const tx = db.transaction('posters', 'readonly')
      const entry: PosterEntry | undefined = await request(tx.objectStore('posters').get(cardId))
      return entry?.png
    } finally { db.close() }
  },
  async softDeleteCard(id) {
    const card = (await this.listCards(true)).find((item) => item.id === id)
    if (!card || card.deletedAt) return
    card.deletedAt = new Date().toISOString(); card.updatedAt = card.deletedAt; await put('cards', card)
  },
  async listCourses() { return (await readAll<Course>('courses')).sort((a, b) => a.name.localeCompare(b.name, 'zh-CN')) },
  async saveCourse(name) {
    const normalized = name.trim(); if (!normalized) return
    const items = await readAll<Course>('courses')
    if (!items.some((item) => item.name.toLocaleLowerCase() === normalized.toLocaleLowerCase())) await put('courses', { id: normalized.toLocaleLowerCase(), name: normalized, createdAt: new Date().toISOString() } satisfies Course)
  },
  async listTags() {
    const tags = await readAll<Tag>('tags'); return tags.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  },
  async saveTag(name) {
    const normalized = name.trim(); if (!normalized) return
    const items = await readAll<Tag>('tags')
    if (!items.some((item) => item.name.toLocaleLowerCase() === normalized.toLocaleLowerCase())) await put('tags', { id: normalized.toLocaleLowerCase(), name: normalized, createdAt: new Date().toISOString() } satisfies Tag)
  },
  async saveReview(record, updatedCard) {
    const db = await openDb()
    try {
      const tx = db.transaction(['reviews', 'cards'], 'readwrite')
      tx.objectStore('reviews').add(record)
      tx.objectStore('cards').put(updatedCard)
      await transactionDone(tx)
    } finally { db.close() }
  },
  async listReviews() { return (await readAll<ReviewRecord>('reviews')).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) },
  async mergeCloudData(data) {
    const db = await openDb()
    try {
      const tx = db.transaction(['cards', 'reviews', 'courses', 'tags'], 'readwrite')
      for (const card of data.cards) tx.objectStore('cards').put(card)
      for (const review of data.reviews) tx.objectStore('reviews').put(review)
      for (const course of data.courses) tx.objectStore('courses').put(course)
      for (const tag of data.tags) tx.objectStore('tags').put(tag)
      await transactionDone(tx)
    } finally { db.close() }
  },
  async migrateLegacyData() {
    const activeUser = localStorage.getItem('zhiyi-active-user')
    if (!activeUser || activeUser === LEGACY_DB) return { cards: 0, reviews: 0, courses: 0, tags: 0, posters: 0, imported: false }
    const ownerKey = 'zhiyi-legacy-migration-owner'
    const markerKey = 'zhiyi-legacy-migration-v1-' + activeUser
    if (localStorage.getItem(ownerKey) && localStorage.getItem(ownerKey) !== activeUser) return { cards: 0, reviews: 0, courses: 0, tags: 0, posters: 0, imported: false }
    if (localStorage.getItem(markerKey) === 'done') return { cards: 0, reviews: 0, courses: 0, tags: 0, posters: 0, imported: false }
    const legacy = await openNamedDb(LEGACY_DB)
    const current = await openDb()
    try {
      const names: StoreName[] = ['cards', 'courses', 'tags', 'reviews', 'posters', 'generations', 'sources']
      const values = new Map<StoreName, unknown[]>()
      for (const name of names) {
        const tx = legacy.transaction(name, 'readonly')
        values.set(name, await request(tx.objectStore(name).getAll()))
        await transactionDone(tx)
      }
      const counts = { cards: values.get('cards')?.length ?? 0, reviews: values.get('reviews')?.length ?? 0, courses: values.get('courses')?.length ?? 0, tags: values.get('tags')?.length ?? 0, posters: values.get('posters')?.length ?? 0 }
      if (!Object.values(counts).some(Boolean)) {
        localStorage.setItem(markerKey, 'done')
        if (!localStorage.getItem(ownerKey)) localStorage.setItem(ownerKey, activeUser)
        return { ...counts, imported: false }
      }
      const tx = current.transaction(names, 'readwrite')
      for (const name of names) for (const value of values.get(name) ?? []) tx.objectStore(name).put(value)
      await transactionDone(tx)
      localStorage.setItem(ownerKey, activeUser)
      localStorage.setItem(markerKey, 'done')
      return { ...counts, imported: true }
    } finally { legacy.close(); current.close() }
  },
}
