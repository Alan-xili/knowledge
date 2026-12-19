import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { authErrorMessage, supabase, supabaseConfigured } from './supabase'
import type { User } from '@supabase/supabase-js'

type LocalUser = { id: string; email: string; user_metadata: { username: string } }
type AuthContextValue = {
  session: null
  user: (User | LocalUser) | null
  loading: boolean
  configured: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, username: string, password: string) => Promise<{ needsEmailConfirmation: boolean }>
  resetPassword: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
  signOut: () => Promise<void>
  errorMessage: (error: unknown) => string
}
const Context = createContext<AuthContextValue | null>(null)

type AccountRecord = { username: string; normalized: string; salt: string; passwordHash: string; id: string; createdAt: string; failedAttempts?: number; lockedUntil?: number }
function accountDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('zhiyi-local-accounts', 1)
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('accounts')) request.result.createObjectStore('accounts', { keyPath: 'normalized' }) }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
function encode(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)) }
function decode(text: string) { return Uint8Array.from(atob(text), (value) => value.charCodeAt(0)) }
async function derive(password: string, salt: Uint8Array) {
  const saltCopy = Uint8Array.from(salt)
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltCopy.buffer, iterations: 310_000 }, key, 256))
}
function localUser(record: AccountRecord): LocalUser { return { id: record.id, email: record.username, user_metadata: { username: record.username } } }
async function findLocalUser(id: string) {
  const db = await accountDb()
  try {
    const records = await new Promise<AccountRecord[]>((resolve, reject) => { const request = db.transaction('accounts').objectStore('accounts').getAll(); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
    const record = records.find((item) => item.id === id)
    return record ? localUser(record) : null
  } finally { db.close() }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<(User | LocalUser) | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!supabase) {
      void findLocalUser(localStorage.getItem('zhiyi-local-session') ?? '').then(setUser).catch(() => setUser(null)).finally(() => setLoading(false))
      return
    }
    let alive = true
    void supabase.auth.getSession().then(({ data }) => { if (alive) { setUser(data.session?.user ?? null); setLoading(false) } })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => { setUser(session?.user ?? null); setLoading(false) })
    return () => { alive = false; data.subscription.unsubscribe() }
  }, [])
  const value: AuthContextValue = {
    session: null, user, loading, configured: supabaseConfigured, errorMessage: authErrorMessage,
    async signIn(email, password) {
      if (supabase) { const result = await supabase.auth.signInWithPassword({ email, password }); if (result.error) throw result.error; return }
      const normalized = email.trim().toLocaleLowerCase()
      const db = await accountDb()
      try {
        const record = await new Promise<AccountRecord | undefined>((resolve, reject) => { const request = db.transaction('accounts').objectStore('accounts').get(normalized); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
        if (!record) throw new Error('账号或密码不正确。')
        if (record.lockedUntil && record.lockedUntil > Date.now()) throw new Error('登录尝试次数过多，请稍后重试。')
        record.lockedUntil = undefined
        if (encode(await derive(password, decode(record.salt))) !== record.passwordHash) {
          record.failedAttempts = (record.failedAttempts ?? 0) + 1
          if (record.failedAttempts >= 5) { record.failedAttempts = 0; record.lockedUntil = Date.now() + 60_000 }
          const tx = db.transaction('accounts', 'readwrite'); tx.objectStore('accounts').put(record)
          await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error) })
          throw new Error(record.lockedUntil ? '连续输错 5 次，账号已暂时锁定 1 分钟。' : '账号或密码不正确。')
        }
        record.failedAttempts = 0; record.lockedUntil = undefined
        const reset = db.transaction('accounts', 'readwrite'); reset.objectStore('accounts').put(record)
        await new Promise<void>((resolve, reject) => { reset.oncomplete = () => resolve(); reset.onerror = () => reject(reset.error); reset.onabort = () => reject(reset.error) })
        localStorage.setItem('zhiyi-local-session', record.id); setUser(localUser(record))
      } finally { db.close() }
    },
    async signUp(email, username, password) {
      if (supabase) { const result = await supabase.auth.signUp({ email, password, options: { data: { username } } }); if (result.error) throw result.error; return { needsEmailConfirmation: !result.data.session } }
      const normalized = email.trim().toLocaleLowerCase()
      if (!/^[\p{L}\p{N}_-]{3,32}$/u.test(normalized)) throw new Error('用户名需要 3 至 32 位字母、数字、下划线或连字符。')
      const salt = crypto.getRandomValues(new Uint8Array(16))
      const record: AccountRecord = { username: email.trim(), normalized, salt: encode(salt), passwordHash: encode(await derive(password, salt)), id: crypto.randomUUID(), createdAt: new Date().toISOString() }
      const db = await accountDb()
      try {
        const tx = db.transaction('accounts', 'readwrite'); const store = tx.objectStore('accounts'); const request = store.add(record)
        await new Promise<void>((resolve, reject) => { request.onsuccess = () => resolve(); request.onerror = () => reject(new Error('此用户名已注册。')) })
      } finally { db.close() }
      return { needsEmailConfirmation: false }
    },
    async resetPassword(email) { if (!supabase) throw new Error('尚未配置 Supabase。'); const result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/#/account' }); if (result.error) throw result.error },
    async updatePassword(password) {
      if (supabase) { const result = await supabase.auth.updateUser({ password }); if (result.error) throw result.error; return }
      if (!user) throw new Error('请先登录。')
      const db = await accountDb()
      try {
        const record = await new Promise<AccountRecord>((resolve, reject) => { const request = db.transaction('accounts').objectStore('accounts').get(user.email?.toLocaleLowerCase() ?? ''); request.onsuccess = () => request.result ? resolve(request.result) : reject(new Error('账号不存在。')); request.onerror = () => reject(request.error) })
        const salt = crypto.getRandomValues(new Uint8Array(16)); record.salt = encode(salt); record.passwordHash = encode(await derive(password, salt))
        const tx = db.transaction('accounts', 'readwrite'); tx.objectStore('accounts').put(record)
        await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error) })
      } finally { db.close() }
    },
    async signOut() { if (!supabase) { localStorage.removeItem('zhiyi-local-session'); setUser(null); return }; const result = await supabase.auth.signOut(); if (result.error) throw result.error },
  }
  return <Context.Provider value={value}>{children}</Context.Provider>
}
export function useAuth() { const value = useContext(Context); if (!value) throw new Error('AuthProvider 未初始化。'); return value }
