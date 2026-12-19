import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createAppServer } from '../../../server/server.mjs'
import { createCredentialStore } from '../../../server/credentials.mjs'
import { fixtureTransport, testKeys } from '../../../server/test-fixture.mjs'

const playwright = process.env.ZHIYI_PLAYWRIGHT ?? 'C:/Users/123/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'
const { chromium } = await import(pathToFileURL(playwright).href)
const output = 'docs/screenshots/phase-8'
await mkdir(output, { recursive: true })
await mkdir('docs/screenshots/phase-9', { recursive: true })
const directory = await mkdtemp(join(tmpdir(), 'zhiyi-kkrich-browser-'))
const received = []
function makeTextPdf(text) {
  const escaped = text.replace(/[\\()]/g, '\\$&')
  const stream = `BT /F1 18 Tf 40 740 Td (${escaped}) Tj ET`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let body = '%PDF-1.4\n'; const offsets = [0]
  for (let i = 0; i < objects.length; i++) { offsets.push(Buffer.byteLength(body, 'latin1')); body += `${i + 1} 0 obj\n${objects[i]}\nendobj\n` }
  const xref = Buffer.byteLength(body, 'latin1')
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => String(offset).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(body, 'latin1')
}
const server = createAppServer({ credentials: createCredentialStore(directory), transport: fixtureTransport(received), resolveHost: async () => [{ address: '8.8.8.8', family: 4 }] })
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({ headless: true, executablePath: process.env.ZHIYI_EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
page.setDefaultTimeout(30000)
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
try {
  await page.goto(base + '/#/ai-settings')
  const samplePng = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 800; canvas.height = 1100
    const context = canvas.getContext('2d'); if (!context) throw new Error('Canvas unavailable'); context.fillStyle = '#fffdf7'; context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#283e50'; context.font = 'bold 38px sans-serif'; context.fillText('经济学 · 合成校对样本', 40, 90)
    context.font = '30px sans-serif'; ['边际效用是每增加一单位消费带来的额外满足。', 'MU = ΔTU / ΔQ', '其他条件不变时，边际效用通常随消费量增加而递减。', '例如连吃第二片面包时，新增的满足可能变少。'].forEach((line, index) => context.fillText(line, 48, 190 + index * 110, 700))
    return Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]), (value) => value.charCodeAt(0))
  }))
  await page.getByLabel('OpenAI 连接方式').selectOption('compatible')
  await page.getByLabel('中转站 Base URL').fill('https://gateway.example/v1/v1/')
  await page.getByLabel('中转站 API 协议').selectOption('responses')
  await page.locator('#ai-key').fill(testKeys.openai)
  await page.getByRole('button', { name: '获取可用模型' }).click()
  await page.getByText(/已从当前账户读取 2 个模型/).waitFor()
  assert.equal(await page.getByLabel('模型').inputValue(), 'study-text-model')
  await page.getByLabel('模型').fill('study-vision-model')
  await page.getByRole('button', { name: '测试连接' }).click()
  await page.getByText(/Responses API 严格 Schema 请求已被接受/).waitFor()

  await page.getByLabel('中转站 API 协议').selectOption('chat_completions')
  await page.getByRole('button', { name: '测试连接' }).click()
  await page.locator('.tag-list .tag').filter({ hasText: 'JSON Output（不承诺严格 Structured Outputs）' }).waitFor()
  assert.match(await page.locator('.tag-list').innerText(), /不承诺严格 Structured Outputs/)

  await page.locator('.desktop-nav').getByRole('link', { name: 'AI 知识生成' }).click()
  const source = '边际效用定义\n边际效用是每增加一单位消费带来的额外满足。\nMU = ΔTU / ΔQ\n其他条件不变时，边际效用通常随消费量增加而递减。例如连吃第二片面包时，新增的满足可能变少。'
  await page.locator('.studio-source textarea').fill(source)
  await page.getByRole('button', { name: 'AI 提取文字知识卡' }).click()
  await page.getByText(/提取 5 张知识卡/).waitFor()
  assert.equal(received.at(-1).url, 'https://gateway.example/v1/chat/completions')
  assert.equal(received.at(-1).body.response_format.type, 'json_object')
  for (const name of ['重新生成此知识点', '重新生成此卡片']) {
    const title = await page.getByLabel('标题', { exact: true }).inputValue()
    await page.getByRole('button', { name, exact: true }).click()
    await page.getByRole('button', { name: '关闭草稿' }).click()
    assert.equal(await page.getByLabel('标题', { exact: true }).inputValue(), title)
  }
  const columns = await Promise.all(['.studio-source', '.studio-edit', '.studio-preview'].map((selector) => page.locator(selector).boundingBox()))
  assert.ok(columns[0].x + columns[0].width <= columns[1].x && columns[1].x + columns[1].width <= columns[2].x, 'desktop work columns must not overlap')
  await page.screenshot({ path: 'docs/screenshots/phase-9/teaching-cards-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  assert.equal(await page.locator('.studio').getAttribute('data-step'), 'edit')
  assert.equal(await page.locator('.studio-edit').isVisible(), true)
  assert.equal(await page.locator('.studio-source').isVisible(), false)
  assert.equal(await page.locator('.studio-preview').isVisible(), false)
  await page.screenshot({ path: 'docs/screenshots/phase-9/teaching-cards-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('button', { name: '保存全部 5 张' }).click()
  await page.getByText('已保存 5 张知识卡').waitFor()

  await page.evaluate(() => { location.hash = '#/ai-settings' })
  await page.getByRole('heading', { name: 'AI 模型设置' }).waitFor()
  await page.getByLabel('中转站 API 协议').selectOption('responses')
  await page.locator('.desktop-nav').getByRole('link', { name: 'AI 知识生成' }).click()
  await page.getByRole('button', { name: '图片', exact: true }).click()
  await page.locator('input[type=file]').first().setInputFiles({ name: '教材样本.png', mimeType: 'image/png', buffer: samplePng })
  await page.locator('.upload-consent input').check()
  await page.getByRole('button', { name: '开始图片转写' }).click()
  await page.getByText(/识别到 3 个文字片段/).waitFor()
  assert.equal(received.at(-1).url, 'https://gateway.example/v1/responses')
  assert.match(JSON.stringify(received.at(-1).body), /data:image\/png;base64,/)
  const proofColumns = await Promise.all(['.image-proof', '.transcription-panel'].map((selector) => page.locator(selector).boundingBox()))
  assert.ok(proofColumns[0].x + proofColumns[0].width <= proofColumns[1].x, 'original image and OCR editor must have separate desktop columns')
  await page.screenshot({ path: 'docs/screenshots/phase-9/image-proofreading-fixture.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: '1. 导入' }).click()
  assert.ok(await page.locator('.image-proof').isVisible() && await page.locator('.transcription-panel').isVisible())
  await page.screenshot({ path: 'docs/screenshots/phase-9/image-proofreading-mobile-fixture.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: output + '/compat-settings.png', fullPage: true })
  await page.getByRole('button', { name: '从校对文字提取知识卡' }).click()
  await page.getByText(/提取 5 张知识卡/).waitFor()
  await page.getByRole('button', { name: '保存全部 5 张' }).click()
  await page.getByText('已保存 5 张知识卡').last().waitFor()
  const savedSource = await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => { const request = indexedDB.open('zhiyi-ai-local'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
    const entries = await new Promise((resolve, reject) => { const tx = db.transaction('sources', 'readonly'); const request = tx.objectStore('sources').getAll(); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
    db.close(); return entries.map((item) => ({ sourceName: item.sourceName, hasImage: item.image instanceof Blob, imageSize: item.image?.size, generationId: item.generationId }))
  })
  assert.ok(savedSource.some((item) => item.sourceName === '教材样本.png' && item.hasImage && item.imageSize === samplePng.length), 'original image bytes are retained with OCR text: ' + JSON.stringify(savedSource))

  await page.getByRole('button', { name: 'PDF', exact: true }).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'phase9-text-layer.pdf', mimeType: 'application/pdf', buffer: makeTextPdf('PHASE9_PDF_TEXT_MARKER — limit and derivative') })
  await page.waitForFunction(() => document.querySelector('.studio-source textarea')?.value.includes('PHASE9_PDF_TEXT_MARKER'))
  assert.match(await page.locator('.studio-source textarea').inputValue(), /PHASE9_PDF_TEXT_MARKER/)
  console.log('PDF local text-layer extraction pass: text marker read without uploading the PDF.')

  await page.locator('.desktop-nav').getByRole('link', { name: '我的知识库' }).click()
  assert.equal(await page.locator('.knowledge-item').count(), 10)
  await page.locator('.desktop-nav').getByRole('link', { name: '智能复习' }).click()
  await page.getByRole('button', { name: '开始复习' }).click()
  await page.locator('.review-question h3').waitFor()
  assert.equal(errors.length, 0)
  assert.ok(received.some((item) => item.method === 'GET' && item.url.endsWith('/v1/models')))
  assert.ok(received.some((item) => item.url.endsWith('/v1/responses')))
  assert.ok(received.some((item) => item.url.endsWith('/v1/chat/completions')))
  console.log('Browser pass: editable compatibility Base URL, one /v1 path, /models, Responses and Chat adapters, image bytes sent to synthetic provider, OCR proofreading layout, five teaching cards saved from both text and OCR, source image/segments persisted in IndexedDB, and review opened. All provider responses and image content are synthetic; no real KKRICH credentials or textbook photo were used.')
} catch (error) {
  console.error('Browser state:', await page.locator('.studio-feedback, [role=alert]').allTextContents())
  console.error('Settings text:', (await page.locator('body').innerText()).slice(0, 2500))
  throw error
} finally {
  await browser.close()
  await new Promise((resolve) => server.close(resolve))
  await rm(directory, { recursive: true, force: true })
}
