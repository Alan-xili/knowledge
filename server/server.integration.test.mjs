import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAppServer } from './server.mjs'
import { createCredentialStore } from './credentials.mjs'
import { fixtureTransport, samplePng, segments, testKeys } from './test-fixture.mjs'

const received = []
const server = createAppServer({ transport: fixtureTransport(received), resolveHost: async () => [{ address: '8.8.8.8', family: 4 }] })
let base
before(async () => {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  base = 'http://127.0.0.1:' + server.address().port
})
after(() => server.close())

const models = { openai: 'gpt-4.1', deepseek: 'deepseek-flash' }
function post(path, { provider = 'openai', model = models[provider], key, body, headers: extra, mode, baseUrl, protocol } = {}) {
  const headers = { 'x-zhiyi-app': '1', 'x-zhiyi-provider': provider, 'x-zhiyi-model': model, ...(mode ? { 'x-zhiyi-openai-mode': mode } : {}), ...(baseUrl ? { 'x-zhiyi-base-url': baseUrl } : {}), ...(protocol ? { 'x-zhiyi-protocol': protocol } : {}), ...extra }
  if (key) headers.authorization = 'Bearer ' + key
  if (body && !(body instanceof FormData)) headers['content-type'] = 'application/json'
  return fetch(base + '/api/' + path, { method: 'POST', headers, body: body instanceof FormData ? body : JSON.stringify(body) })
}
function upload(contents = samplePng) {
  const form = new FormData()
  form.set('image', new Blob([contents], { type: 'image/png' }), 'sample.png')
  return form
}

test('catalog advertises two providers with accurate vision gating', async () => {
  const value = await (await fetch(base + '/api/health')).json()
  assert.deepEqual(Object.keys(value.providers), ['openai', 'deepseek'])
  assert.equal(value.providers.deepseek.models.find(({ id }) => id === 'deepseek-v4-pro').vision, false)
  assert.equal(JSON.stringify(value).includes('API_KEY'), false)
})
test('compatible OpenAI routes model listing and the two protocols without changing base paths', async () => {
  const common = { mode: 'compatible', protocol: 'responses', baseUrl: 'https://gateway.example/v1/v1/', model: 'study-vision-model', key: testKeys.openai }
  const list = await post('ai/models', { ...common, model: '' })
  assert.equal(list.status, 200)
  assert.deepEqual((await list.json()).models, ['study-text-model', 'study-vision-model'])
  assert.equal(received.at(-1).url, 'https://gateway.example/v1/models')
  assert.equal(received.at(-1).method, 'GET')
  assert.equal(received.at(-1).auth, 'Bearer ' + testKeys.openai)

  for (const protocol of ['responses', 'chat_completions']) {
    const tested = await post('ai/test', { ...common, protocol })
    assert.equal(tested.status, 200)
    const connection = await tested.json()
    assert.equal(connection.protocol, protocol)
    assert.equal(connection.httpStatus, undefined)
    const extraction = await post('extraction/cards', { ...common, protocol, body: { segments } })
    assert.equal(extraction.status, 200)
    assert.equal((await extraction.json()).result.cards.length, 3)
    const raw = received.at(-1)
    assert.equal(raw.url, protocol === 'responses' ? 'https://gateway.example/v1/responses' : 'https://gateway.example/v1/chat/completions')
    assert.equal(raw.protocol, protocol)
    assert.equal(raw.auth, 'Bearer ' + testKeys.openai)
    if (protocol === 'responses') assert.equal(raw.body.text.format.strict, true)
    else {
      assert.deepEqual(raw.body.response_format, { type: 'json_object' })
      assert.equal(JSON.stringify(raw.body).includes('strict'), false)
    }
  }
})
test('custom Base URL rejects local, private, non-HTTPS, credential-bearing and official provider targets', async () => {
  for (const baseUrl of ['http://gateway.example/v1', 'https://127.0.0.1/v1', 'https://user:pass@gateway.example/v1', 'https://api.openai.com/v1']) {
    const result = await post('ai/models', { mode: 'compatible', protocol: 'responses', baseUrl, model: '', key: testKeys.openai })
    assert.equal(result.status, 400)
    assert.equal((await result.json()).code, 'base_url')
  }
  const privateDnsServer = createAppServer({ transport: fixtureTransport([]), resolveHost: async () => [{ address: '192.168.1.9', family: 4 }] })
  privateDnsServer.listen(0, '127.0.0.1')
  await once(privateDnsServer, 'listening')
  const response = await fetch('http://127.0.0.1:' + privateDnsServer.address().port + '/api/ai/models', {
    method: 'POST', headers: { 'x-zhiyi-app': '1', 'x-zhiyi-provider': 'openai', 'x-zhiyi-openai-mode': 'compatible', 'x-zhiyi-base-url': 'https://gateway.example/v1', 'x-zhiyi-protocol': 'responses', 'x-zhiyi-model': '', authorization: 'Bearer ' + testKeys.openai },
  })
  assert.equal(response.status, 400)
  assert.equal((await response.json()).code, 'base_url')
  await new Promise((resolve) => privateDnsServer.close(resolve))
})
test('browser cross-origin and missing app header are rejected', async () => {
  assert.equal((await post('ai/test', { headers: { origin: 'https://elsewhere.example' } })).status, 403)
  assert.equal((await post('ai/test', { headers: { origin: 'http://localhost:8099' } })).status, 403)
  assert.equal((await fetch(base + '/api/ai/profiles', { method: 'POST' })).status, 403)
})
test('disallow unsupported image, invalid bytes, missing key and mismatched model before the provider', async () => {
  const start = received.length
  assert.equal((await post('extraction/transcribe', { provider: 'deepseek', model: 'deepseek-v4-pro', key: testKeys.deepseek, body: upload() })).status, 422)
  assert.equal((await post('extraction/transcribe', { body: upload('invalid') })).status, 415)
  assert.equal((await (await post('extraction/transcribe', { body: upload() })).json()).code, 'missing_key')
  assert.equal((await post('ai/test', { provider: 'openai', model: 'deepseek-flash' })).status, 422)
  assert.equal(received.length, start)
})

test('detects image format from bytes when browser MIME metadata is blank or stale', async () => {
  for (const [mime, name] of [['', 'screenshot-without-mime.jpg'], ['image/jpeg', 'screenshot.png']]) {
    const form = new FormData()
    form.set('image', new Blob([samplePng], { type: mime }), name)
    const response = await post('extraction/transcribe', { provider: 'openai', key: testKeys.openai, body: form })
    assert.equal(response.status, 200)
    const request = received.at(-1)
    const content = request.protocol === 'responses' ? request.body.input[0].content : request.body.messages.at(-1).content
    assert.match(JSON.stringify(content), /data:image\/png;base64,/)
  }
})
test('both adapters use distinct hosts, credentials and request formats with normalized usage', async () => {
  for (const provider of ['openai', 'deepseek']) {
    const key = testKeys[provider]
    const connection = await (await post('ai/test', { provider, key })).json()
    assert.equal(connection.ok, true)
    assert.equal(connection.provider, provider)
    assert.equal(connection.model, models[provider])
    assert.ok(connection.testedAt)
    const text = await (await post('extraction/cards', { provider, key, body: { segments, baseUrl: 'https://elsewhere.example' } })).json()
    assert.equal(text.result.cards.length, 3)
    assert.equal(text.result.cards[1].formulas[0].text, 'MU = ΔTU / ΔQ')
    assert.equal(text.usage.total, provider === 'openai' ? 60 : 64)
    assert.match(JSON.stringify(received.at(-2).body), /source_analysis/)
    assert.match(JSON.stringify(received.at(-1).body), /learningAnalysis/)
    const raw = received.at(-1)
    assert.equal(raw.redirect, 'error')
    assert.equal(raw.auth, 'Bearer ' + key)
    assert.equal(raw.url, provider === 'openai' ? 'https://api.openai.com/v1/responses' : 'https://api.deepseek.com/chat/completions')
    if (provider === 'openai') {
      assert.equal(raw.body.text.format.strict, true)
      assert.equal(raw.body.store, false)
    } else {
      assert.equal(raw.body.response_format.type, 'json_object')
      assert.equal(raw.body.thinking.type, 'disabled')
    }
    const image = await (await post('extraction/transcribe', { provider, key, body: upload() })).json()
    assert.deepEqual(image.result.segments, segments)
  }
})
test('authentication error, quota error and leaked provider details are handled separately', async () => {
  const rejected = await post('ai/test', { provider: 'deepseek', key: testKeys.openai })
  const body = await rejected.json()
  assert.equal(rejected.status, 401)
  assert.equal(body.code, 'invalid_key')
  assert.equal(JSON.stringify(body).includes(testKeys.openai), false)
  assert.equal((await (await post('ai/test', { key: 'synthetic-no-credit' })).json()).code, 'quota')
})
test('connection check distinguishes model access, timeout, network and task errors', async () => {
  for (const [key, code, status] of [
    ['synthetic-no-model', 'model_access', 404],
    ['synthetic-timeout', 'timeout', 504],
    ['synthetic-network-failure', 'network', 502],
    ['synthetic-unsupported-task', 'unsupported_task', 400],
  ]) {
    const response = await post('ai/test', { key })
    assert.equal(response.status, status)
    assert.equal((await response.json()).code, code)
  }
})
test('Windows DPAPI saves, reads and deletes distinct encrypted profiles across store instances', { skip: process.platform !== 'win32' }, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'zhiyi-dpapi-test-'))
  try {
    const first = createCredentialStore(directory)
    assert.equal(await first.available(), true)
    await first.save('openai', { key: testKeys.openai, model: models.openai })
    await first.save('deepseek', { key: testKeys.deepseek, model: models.deepseek })
    assert.equal((await readFile(join(directory, 'openai.dpapi'))).includes(Buffer.from(testKeys.openai)), false)
    const reopened = createCredentialStore(directory)
    assert.equal((await reopened.read('openai')).key, testKeys.openai)
    assert.equal((await reopened.read('deepseek')).key, testKeys.deepseek)
    await reopened.delete('openai')
    assert.equal(await reopened.read('openai'), undefined)
    assert.equal((await reopened.read('deepseek')).key, testKeys.deepseek)
  } finally { await rm(directory, { recursive: true, force: true }) }
})
