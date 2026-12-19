import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createAppServer } from '../../../server/server.mjs'
import { createCredentialStore } from '../../../server/credentials.mjs'
import { cards, fixtureTransport, samplePng, segments, testKeys } from '../../../server/test-fixture.mjs'

const defaultPlaywright = 'C:/Users/123/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'
const { chromium } = await import(pathToFileURL(process.env.ZHIYI_PLAYWRIGHT ?? defaultPlaywright).href)
const folder = 'docs/screenshots/phase-7'
await mkdir(folder, { recursive: true })
const directory = await mkdtemp(join(tmpdir(), 'zhiyi-browser-'))
const received = []
const server = createAppServer({ credentials: createCredentialStore(directory), transport: fixtureTransport(received) })
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({
  headless: true, executablePath: process.env.ZHIYI_EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
})
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
page.setDefaultTimeout(9000)
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const keyInput = page.locator('#ai-key')
const pendingText = page.locator('.studio-source textarea').first()
const testConnection = async () => {
  const button = page.getByRole('button', { name: '测试连接', exact: true })
  await button.waitFor({ state: 'visible' })
  await page.waitForFunction(() => {
    const button = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('测试连接'))
    return button && !button.disabled
  })
  await button.click()
}
const waitText = (text) => page.getByText(text, { exact: false }).first().waitFor()
const saveAll = () => page.getByRole('button', { name: '保存全部 5 张' }).click()
const providerSelect = () => page.getByLabel('服务商', { exact: true })
const modelSelect = () => page.getByLabel('模型', { exact: true })
async function setKey(provider, key = testKeys[provider]) {
  await providerSelect().selectOption(provider)
  await keyInput.fill(key)
}
async function openGeneration() {
  await page.locator('.desktop-nav').getByRole('link', { name: 'AI 知识生成' }).click()
}

try {
  await page.goto(base + '/#/settings')
  await page.getByRole('link', { name: 'AI 模型设置' }).click()
  await page.waitForFunction(() => document.body.innerText.includes('尚未测试连接'))
  assert.equal(await page.getByRole('button', { name: '测试连接', exact: true }).isDisabled(), true, 'connection test stays disabled until a key is entered')
  await setKey('openai', 'invalid-test-key')
  await testConnection()
  await page.getByRole('alert').filter({ hasText: 'Invalid Bearer' }).waitFor()
  await setKey('openai')
  await page.getByRole('button', { name: '显示密钥' }).click()
  assert.equal(await keyInput.getAttribute('type'), 'text')
  await page.getByRole('button', { name: '隐藏密钥' }).click()
  assert.equal(await keyInput.getAttribute('type'), 'password')
  await testConnection()
  await page.getByRole('status').filter({ hasText: /连接成功 · HTTP 200/ }).first().waitFor()
  await setKey('deepseek')
  await testConnection()
  await page.getByRole('status').filter({ hasText: /连接成功 · HTTP 200/ }).first().waitFor()
  await providerSelect().selectOption('openai')
  assert.equal(await keyInput.inputValue(), testKeys.openai)
  assert.equal(await page.getByRole('switch').isChecked(), false)
  await page.reload()
  assert.equal(await keyInput.inputValue(), '')
  await providerSelect().selectOption('deepseek')
  assert.equal(await keyInput.inputValue(), '')
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0)

  await setKey('openai')
  const storageSwitch = page.getByRole('switch')
  await page.waitForFunction(() => !document.querySelector('[role=switch]')?.disabled)
  await storageSwitch.check()
  await page.getByRole('button', { name: '保存到本机' }).click()
  await waitText('Windows 加密保存')
  await page.reload()
  await waitText('本机已保存')
  assert.equal(await keyInput.inputValue(), '')
  await testConnection()
  await page.getByRole('status').filter({ hasText: /连接成功 · HTTP 200/ }).first().waitFor()
  await page.getByRole('button', { name: '删除当前配置' }).click()
  await waitText('已删除当前服务商')
  await page.reload()
  assert.equal(await page.getByRole('button', { name: '测试连接', exact: true }).isDisabled(), true)

  await setKey('deepseek')
  await setKey('openai')
  await openGeneration()
  await pendingText.fill(segments.map(({ text }) => text).join('\n'))
  await page.getByRole('link', { name: 'AI 模型设置' }).click()
  await openGeneration()
  assert.match(await pendingText.inputValue(), /边际效用/)
  await page.getByRole('button', { name: 'AI 提取文字知识卡' }).click()
  await waitText('提取 5 张知识卡')
  await saveAll()
  await waitText('已保存 5 张知识卡')

  await page.getByRole('button', { name: '图片', exact: true }).click()
  await providerSelect().selectOption('deepseek')
  await modelSelect().selectOption('deepseek-v4-pro')
  assert.equal(await page.getByRole('button', { name: '选择照片或相册' }).isDisabled(), true)
  await waitText('当前模型不支持图片')
  await page.getByRole('button', { name: '文本', exact: true }).click()
  await page.getByRole('button', { name: 'AI 提取文字知识卡' }).click()
  await waitText('提取 5 张知识卡')
  await saveAll()
  await waitText('已保存 5 张知识卡')

  await page.getByRole('button', { name: '图片', exact: true }).click()
  await providerSelect().selectOption('openai')
  await page.locator('input[type=file]').first().setInputFiles({ name: '合成样本.png', mimeType: 'image/png', buffer: samplePng })
  await page.locator('.upload-consent input').check()
  await page.getByRole('button', { name: '开始图片转写' }).click()
  await waitText('识别到 3 个文字片段')
  await providerSelect().selectOption('deepseek')
  await modelSelect().selectOption('deepseek-v4-pro')
  const transcript = page.locator('.transcription-row textarea').first()
  assert.equal(await transcript.inputValue(), segments[0].text)
  await transcript.fill(segments[0].text + ' （人工校对）')
  await page.getByRole('button', { name: '从校对文字提取知识卡' }).click()
  await waitText('提取 5 张知识卡')
  await page.locator('.studio-edit select').first().selectOption('1')
  const answer = '按校对后的符号书写：MU = ΔTU / ΔQ'
  await page.getByRole('textbox', { name: '标准答案', exact: true }).fill(answer)
  await page.locator('.studio-preview select').first().selectOption('grid')
  assert.equal(await page.getByRole('textbox', { name: '标准答案', exact: true }).inputValue(), answer)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出 PNG', exact: true }).click()
  const downloaded = await download
  const png = await readFile(await downloaded.path())
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1440, 1920])
  await downloaded.saveAs(folder + '/fixture-poster.png')
  await saveAll()
  await waitText('已保存 5 张知识卡')

  const snapshot = await page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('zhiyi-ai-local')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result
      const tx = db.transaction(['cards', 'generations', 'posters'])
      const cards = tx.objectStore('cards').getAll()
      const jobs = tx.objectStore('generations').getAll()
      const posters = tx.objectStore('posters').getAll()
      tx.oncomplete = () => {
        db.close()
        resolve({ cards: cards.result, jobs: jobs.result, posters: posters.result.map(({ cardId, png }) => ({ cardId, pngSize: png.size })) })
      }
    }
  }))
  assert.equal(snapshot.cards.length, 15)
  const editedCard = snapshot.cards.find((card) => card.answer === answer)
  assert.ok(editedCard)
  const job = snapshot.jobs.find(({ generationId }) => generationId === editedCard.sourceId)
  assert.equal(job.transcription.provider, 'openai')
  assert.equal(job.ai.provider, 'deepseek')
  assert.equal(job.ai.knowledgeCount, 3)
  assert.equal(job.ai.usage.total, 64)
  assert.equal(job.status, 'saved')
  assert.equal(snapshot.posters.length, 15)
  assert.ok(!JSON.stringify(snapshot).includes('synthetic-'))
  assert.ok(received.some(({ url, body }) => url.includes('openai.com') && JSON.stringify(body).includes('data:image/png;base64,')))
  assert.ok(received.some(({ url, body }) => url.includes('deepseek.com') && JSON.stringify(body).includes('人工校对')))

  await page.reload()
  await page.locator('.desktop-nav').getByRole('link', { name: '我的知识库' }).click()
  await page.getByRole('button', { name: '查看图卡' }).first().waitFor()
  const matching = page.locator('.knowledge-item').filter({ hasText: '边际效用公式' }).first()
  const openOptions = matching.getByRole('button', { name: '查看图卡' })
  await openOptions.first().click()
  await page.locator('.saved-poster img').waitFor()
  const repeated = page.waitForEvent('download')
  await page.getByRole('button', { name: '再次导出 PNG' }).click()
  assert.match((await repeated).suggestedFilename(), /\.png$/)
  await page.getByRole('button', { name: '重新编辑版式' }).click()
  assert.match(await page.getByLabel('公式（每行一条）').inputValue(), /ΔTU/)
  await page.getByLabel('解释说明').fill('可在重开后编辑的公式解释。')
  await page.getByRole('button', { name: '确认并保存知识库' }).click()
  await waitText('已保存 1 张')
  assert.match(await page.getByRole('textbox', { name: '标准答案', exact: true }).inputValue(), /ΔTU/)
  assert.equal(await page.getByLabel('解释说明').inputValue(), '可在重开后编辑的公式解释。')

  await page.locator('.desktop-nav').getByRole('link', { name: '智能复习' }).click()
  await page.getByRole('button', { name: '开始复习' }).click()
  const review = await page.locator('.review-question h3').innerText()
  assert.ok(cards.some(({ question }) => question === review))
  await page.locator('.review-question textarea').fill('离线回归测试答案')
  await page.getByRole('button', { name: '提交并查看答案' }).click()
  const expected = cards.find(({ question }) => question === review).answer
  await page.getByText(expected, { exact: true }).waitFor()

  await page.goto(base + '/#/ai-settings')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('heading', { name: 'AI 模型设置' }).waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  assert.equal(await keyInput.inputValue(), '')
  await page.screenshot({ path: folder + '/model-settings-mobile.png', fullPage: true })
  assert.deepEqual(errors, [])
  console.log('Browser pass: session isolation, Windows DPAPI, provider switching, both text routes, OpenAI image shape, manual transcription correction, PNG 1440×1920, IndexedDB, edit and review, 390px viewport. Synthetic provider responses only.')
} catch (error) {
  console.error('Current browser status:', await page.locator('.studio-feedback, .ai-settings [role=alert]').allTextContents())
  throw error
} finally {
  await browser.close()
  server.close()
  await rm(directory, { recursive: true, force: true })
}
