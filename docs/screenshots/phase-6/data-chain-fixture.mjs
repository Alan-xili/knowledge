import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const { chromium } = await import(pathToFileURL('C:/Users/123/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs').href)

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
let startApp
const appGate = new Promise((resolve) => { startApp = resolve })
await page.route(/\/src\/main\.tsx(?:\?.*)?$/, async (route) => { await appGate; await route.continue() })
const appNavigation = page.goto('http://localhost:5173/', { waitUntil: 'commit' })
await page.locator('#root').waitFor({ state: 'attached' })
await page.evaluate(async () => {
  const request = indexedDB.open('zhiyi-ai-local', 2)
  request.onupgradeneeded = () => {
    const db = request.result
    for (const store of ['cards', 'courses', 'tags', 'posters']) if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: store === 'posters' ? 'cardId' : 'id' })
    if (!db.objectStoreNames.contains('reviews')) {
      const store = db.createObjectStore('reviews', { keyPath: 'id' })
      store.createIndex('cardId', 'cardId'); store.createIndex('createdAt', 'createdAt')
    }
  }
  const db = await new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
  const now = new Date().toISOString()
  const card = { id: 'legacy-v2-card', title: '旧版普通卡', body: '升级后仍应保留的旧知识卡。', course: '课程旧数据', tags: [], knowledgePoint: '旧知识点', tip: '', question: '旧版复习问题？', answer: '旧版参考答案。', explanation: '', createdAt: now, updatedAt: now, mastery: 'mastered', deletedAt: null, favorite: false, color: 'mint' }
  const review = { id: 'legacy-v2-review', cardId: card.id, cardTitle: card.title, question: card.question, userAnswer: '已掌握', expectedAnswer: card.answer, rating: 'mastered', correct: true, createdAt: now }
  await new Promise((resolve, reject) => {
    const tx = db.transaction(['cards', 'reviews'], 'readwrite')
    tx.objectStore('cards').put(card); tx.objectStore('reviews').put(review)
    tx.oncomplete = resolve; tx.onabort = () => reject(tx.error); tx.onerror = () => reject(tx.error)
  })
  db.close()
})
startApp()
await appNavigation
await page.waitForLoadState('networkidle')
const result = await page.evaluate(async () => {
  const { cardsFromExtraction, syncVisualCard, paginateVisualCard } = await import('/src/data/generator.ts')
  const { exportVisualCard } = await import('/src/components/exportVisualCard.tsx')
  const { repository } = await import('/src/data/repository.ts')
  const segments = [
    { id: 's1', kind: 'text', text: '边际效用 MU 是消费者增加一单位商品消费时获得的额外满足程度。', uncertain: false },
    { id: 's2', kind: 'formula', text: 'MU = ΔTU / ΔQ，其中 MU 表示边际效用，ΔTU 表示总效用变化量，ΔQ 表示消费数量变化量。', uncertain: false },
    { id: 's3', kind: 'text', text: '在其他条件不变时，随着消费数量增加，新增商品带来的边际效用通常递减。', uncertain: false },
    { id: 's4', kind: 'text', text: '例如，饥饿时第一个面包带来的满足较大，连续食用后增加一个面包的额外满足可能降低。', uncertain: false },
    { id: 's5', kind: 'text', text: '边际效用递减不表示总效用必然下降。', uncertain: false },
  ]
  const items = [
    { title: '边际效用', coreKnowledge: '增加一单位商品所获得的额外满足程度。', explanation: '用于描述新增消费带来的额外满足。', summary: '边际效用表示额外满足。', keyTerms: ['边际效用'], formulas: [], examples: [], commonMistakes: [], evidence: [{ segmentId: 's1', quote: segments[0].text }], question: '什么是边际效用？', answer: '消费者增加一单位商品消费时获得的额外满足程度。', templateHint: 'journal' },
    { title: '边际效用公式', coreKnowledge: '边际效用等于总效用变化量与消费数量变化量之比。', explanation: '该公式描述单位消费变化对应的总效用变化。', summary: '', keyTerms: ['边际效用', '总效用'], formulas: [{ text: 'MU = ΔTU / ΔQ', symbols: ['MU：边际效用', 'ΔTU：总效用变化量', 'ΔQ：消费数量变化量'], segmentId: 's2' }], examples: [], commonMistakes: [], evidence: [{ segmentId: 's2', quote: segments[1].text }], question: '边际效用的公式是什么？', answer: 'MU = ΔTU / ΔQ。', templateHint: 'journal' },
    { title: '边际效用递减规律', coreKnowledge: '其他条件不变时，消费数量增加，新增商品带来的边际效用通常递减。', explanation: '规律讨论新增商品的额外满足，并不表示总效用必然下降。', summary: '区别边际效用变化与总效用变化。', keyTerms: ['边际效用递减'], formulas: [], examples: [{ text: segments[3].text, segmentId: 's4' }], commonMistakes: [segments[4].text], evidence: [{ segmentId: 's3', quote: segments[2].text }, { segmentId: 's5', quote: segments[4].text }], question: '边际效用递减是否意味着总效用一定下降？', answer: '不意味着。边际效用递减描述新增消费的额外满足通常下降，不能据此推出总效用必然下降。', templateHint: 'journal' },
  ]
  const cards = cardsFromExtraction(items, '微观经济学', '本地结构测试样本（非照片、非模型结果）').map((card) => ({
    ...card, visual: { ...card.visual, ratio: '9:16' },
  })).flatMap(paginateVisualCard)
  if (cards.length !== 3) throw new Error('Expected 3 cards; got ' + cards.length)
  const question = cards[1].question
  const answer = cards[1].answer
  const changed = syncVisualCard({ ...cards[1], visual: { ...cards[1].visual, template: 'grid', ratio: '3:4' } })
  if (changed.question !== question || changed.answer !== answer) throw new Error('syncVisualCard overwrote generated Q&A')
  for (const card of cards) {
    if (!card.visual.modules[0].evidence?.length) throw new Error('Missing source evidence')
    if (!card.question || !card.answer) throw new Error('Missing review Q&A')
    if (!card.visual.modules[0].question || !card.visual.modules[0].answer) throw new Error('Q&A absent from SVG module data')
  }
  const job = { generationId: 'fixture-generation-20261210', sourceName: '本地结构测试样本（非照片、非模型结果）', status: 'review', segments, updatedAt: new Date().toISOString() }
  const entries = []
  for (const card of cards) {
    const png = await exportVisualCard(card)
    entries.push({ card, png })
  }
  await repository.saveVisualCards(entries, job)
  const saved = await repository.listCards()
  const savedCards = cards.map((card) => saved.find((savedCard) => savedCard.id === card.id))
  if (savedCards.some((card) => !card || card.sourceId !== job.generationId)) throw new Error('Cards/source link was not persisted')
  for (const card of savedCards) {
    const png = await repository.getPoster(card.id)
    if (!png || png.type !== 'image/png' || png.size < 1000) throw new Error('PNG missing or corrupt')
  }
  const savedJob = await repository.getGeneration(job.generationId)
  if (savedJob?.status !== 'saved') throw new Error('Generation save receipt missing')
  const legacy = saved.find((card) => card.id === 'legacy-v2-card')
  const oldReviews = await repository.listReviews()
  if (!legacy || legacy.answer !== '旧版参考答案。' || !oldReviews.some((review) => review.id === 'legacy-v2-review')) throw new Error('The IndexedDB v2 migration did not preserve the old card and review history')
  const dbVersion = await new Promise((resolve, reject) => {
    const request = indexedDB.open('zhiyi-ai-local')
    request.onsuccess = () => { const version = request.result.version; request.result.close(); resolve(version) }
    request.onerror = () => reject(request.error)
  })
  // A repeated confirmation is idempotent and must not replace the first saved content.
  const changedEntries = entries.map(({ card, png }) => ({ card: { ...card, title: '重复写入不应修改我' }, png }))
  await repository.saveVisualCards(changedEntries, job)
  const reread = (await repository.listCards()).find((card) => card.id === cards[0].id)
  if (reread?.title === '重复写入不应修改我') throw new Error('Duplicate save was not idempotent')
  return { cards: savedCards.map((card) => ({ title: card.title, question: card.question, answer: card.answer, formula: card.visual.modules[0].formulas?.[0]?.text, sourceId: card.sourceId })), pngSizes: await Promise.all(cards.map(async (card) => (await repository.getPoster(card.id)).size)), generationStatus: savedJob.status, migration: { version: dbVersion, legacyCardPreserved: true, legacyReviewPreserved: true }, qAndASurvivedTemplateChange: true, idempotentRetry: true }
})
assert.equal(result.cards.length, 3)
assert.equal(result.cards[1].formula, 'MU = ΔTU / ΔQ')
await page.reload(); await page.goto('http://localhost:5173/#/review')
await page.getByRole('button', { name: /开始复习/ }).waitFor()
await page.getByRole('button', { name: /开始复习/ }).click()
const reviewQuestion = await page.locator('.review-question h3').innerText()
const matched = result.cards.find((card) => card.question === reviewQuestion)
if (!matched) throw new Error('Review did not load the structured extracted question')
await page.locator('.review-question textarea').fill('结构数据链测试答案')
await page.getByRole('button', { name: /提交并查看答案/ }).click()
await page.getByText(matched.answer, { exact: true }).waitFor()
result.reviewAnswerLoaded = matched.answer
await page.screenshot({ path: 'docs/screenshots/phase-6/fixture-review-flow.png', fullPage: true })
console.log(JSON.stringify({ testType: 'synthetic data-contract fixture only; not AI output and no OpenAI request', ...result }, null, 2))
await browser.close()

