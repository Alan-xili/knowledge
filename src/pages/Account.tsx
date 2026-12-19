import { useState } from 'react'
import { LogOut, RefreshCw, ShieldCheck } from 'lucide-react'
import { Cloud } from '../components/Cloud'
import { useAuth } from '../data/auth'
import { isCloudReady } from '../data/cloudSync'

export function Account() {
  const auth = useAuth(); const [password, setPassword] = useState(''); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  const username = String(auth.user?.user_metadata?.username ?? '知忆同学')
  async function changePassword() { setError(''); setMessage(''); if (password.length < 8) return setError('密码至少需要 8 个字符。'); setBusy(true); try { await auth.updatePassword(password); setPassword(''); setMessage('密码已更新。') } catch (reason) { setError(auth.errorMessage(reason)) } finally { setBusy(false) } }
  return <section className="account-page"><div className="account-hero panel"><div className="account-avatar"><Cloud small /></div><div><p className="eyebrow">MY ZHIYI SPACE</p><h1>{username}</h1><p>{auth.user?.email}</p></div><button className="button secondary" onClick={() => void auth.signOut()}><LogOut size={16} />退出登录</button></div><div className="account-grid"><section className="panel account-panel"><h2>账号与安全</h2><p className="muted">{auth.configured ? '登录由 Supabase Auth 管理。' : '这是当前浏览器的本机账号。密码经过 PBKDF2 加盐哈希，不会以明文保存。登录状态会保留在当前网址。'}</p><label className="field"><span>新密码</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="至少 8 个字符" /></label>{error && <p className="error-note">{error}</p>}{message && <p className="success-note">{message}</p>}<button className="button primary" disabled={busy} onClick={() => void changePassword()}>修改密码</button></section><section className="panel account-panel"><h2>同步状态</h2><div className="sync-status"><ShieldCheck size={19} /><span>{isCloudReady() ? 'Supabase 云端已配置' : '当前为本机模式'}</span></div><p className="muted">{isCloudReady() ? '账号数据可同步到云端。' : '本机账号和学习数据保存在此浏览器，不会自动同步到其他设备。配置 Supabase 后可启用云端同步。'}</p><button className="button secondary" disabled={!isCloudReady()}><RefreshCw size={16} />重新同步</button></section></div></section>
}

