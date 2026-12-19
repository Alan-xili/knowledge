import { createClient, type Session, type SupabaseClient, type User } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && anonKey)
export const supabase: SupabaseClient | null = supabaseConfigured ? createClient(url!, anonKey!, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) : null

export type AuthState = { session: Session | null; user: User | null; loading: boolean }

export function authErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : '请求失败，请稍后重试。'
  if (/invalid login credentials/i.test(message)) return '邮箱或密码不正确。'
  if (/already registered|already exists/i.test(message)) return '这个邮箱已经注册，请直接登录。'
  if (/email.*confirm/i.test(message)) return '注册成功，请先完成邮箱验证。'
  if (/rate limit/i.test(message)) return '请求过于频繁，请稍后重试。'
  return message
}
