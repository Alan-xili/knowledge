import { spawn } from 'node:child_process'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { findModel } from './providers/capabilities.mjs'

function validSavedProfile(provider, value) {
  if (!value || typeof value.key !== 'string' || !value.key || typeof value.model !== 'string' || !value.model) return false
  if (provider === 'deepseek') return Boolean(findModel(provider, value.model))
  if ((value.mode ?? 'official') === 'official') return Boolean(findModel(provider, value.model))
  if (value.mode !== 'compatible' || !['responses', 'chat_completions'].includes(value.protocol)) return false
  try {
    const url = new URL(value.baseUrl)
    return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash && !['localhost', '127.0.0.1', '::1'].includes(url.hostname)
  } catch { return false }
}

const script = (operation) => `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$inputBytes = [Convert]::FromBase64String([Console]::In.ReadToEnd())
$scope = [System.Security.Cryptography.DataProtectionScope]::CurrentUser
$result = [System.Security.Cryptography.ProtectedData]::${operation}($inputBytes, $null, $scope)
[Console]::Out.Write([Convert]::ToBase64String($result))
`

function dpapi(operation, bytes) {
  return new Promise((resolve, reject) => {
    const shell = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    const args = ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script(operation), 'utf16le').toString('base64')]
    const child = spawn(shell, args, { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'], timeout: 6000 })
    let text = ''
    child.stdout.on('data', (chunk) => {
      text += chunk.toString('ascii')
      if (text.length > 32768) child.kill()
    })
    child.on('error', reject)
    child.stdin.on('error', reject)
    child.on('close', (code) => {
      if (code === 0 && /^[A-Za-z0-9+/]+=*$/.test(text)) resolve(Buffer.from(text, 'base64'))
      else reject(new Error('Windows DPAPI unavailable'))
    })
    child.stdin.end(bytes.toString('base64'))
  })
}

export function createCredentialStore(directory) {
  const base = process.env.LOCALAPPDATA
  const location = directory ?? (base && isAbsolute(base) ? join(base, 'ZhiyiAI', 'credentials') : undefined)
  let probe
  const pathFor = (provider) => {
    if (provider !== 'openai' && provider !== 'deepseek') throw new Error('Invalid provider')
    return join(location, provider + '.dpapi')
  }
  const available = () => {
    if (process.platform !== 'win32' || !location) return Promise.resolve(false)
    probe ??= (async () => {
      const sample = Buffer.from(randomUUID())
      const protectedData = await dpapi('Protect', sample)
      return !protectedData.equals(sample) && (await dpapi('Unprotect', protectedData)).equals(sample)
    })().catch(() => false)
    return probe
  }
  return {
    available,
    async read(provider) {
      if (!await available()) throw new Error('Safe storage unavailable')
      const file = pathFor(provider)
      const encrypted = await readFile(file).catch((error) => {
        if (error.code === 'ENOENT') return undefined
        throw error
      })
      if (!encrypted) return undefined
      const value = JSON.parse((await dpapi('Unprotect', encrypted)).toString('utf8'))
      if (!validSavedProfile(provider, value)) throw new Error('Invalid saved profile')
      return value
    },
    async save(provider, { key, model, mode, baseUrl, protocol }) {
      if (!await available() || !validSavedProfile(provider, { key, model, mode, baseUrl, protocol })) throw new Error('Safe storage unavailable')
      const file = pathFor(provider)
      const encrypted = await dpapi('Protect', Buffer.from(JSON.stringify({ key, model, mode, baseUrl, protocol, savedAt: new Date().toISOString() })))
      await mkdir(location, { recursive: true })
      const temp = file + '.' + randomUUID()
      try {
        await writeFile(temp, encrypted, { flag: 'wx', mode: 0o600 })
        await rename(temp, file)
      } finally { await rm(temp, { force: true }) }
    },
    async delete(provider) {
      if (!location) throw new Error('Safe storage unavailable')
      await rm(pathFor(provider), { force: true })
    },
  }
}
