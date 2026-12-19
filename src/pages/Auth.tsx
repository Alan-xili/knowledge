import { useState } from 'react'
import { ArrowRight, Mail, LockKeyhole, UserRound, Eye, EyeOff } from 'lucide-react'
import { Cloud } from '../components/Cloud'
import { useAuth } from '../data/auth'

type Mode = 'login' | 'register' | 'reset'
export function AuthPage() {
  const auth = useAuth()
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  function validEmail() { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(''); setMessage('')
    if (auth.configured && !validEmail()) return setError('请输入有效的邮箱地址。')
    if (mode === 'reset') { if (!auth.configured) return setError('本机账号没有邮箱恢复服务，请使用个人中心里的修改密码功能。'); setBusy(true); try { await auth.resetPassword(email); setMessage('密码恢复邮件已发送，请检查邮箱。') } catch (reason) { setError(auth.errorMessage(reason)) } finally { setBusy(false) }; return }
    if (password.length < 8) return setError('密码至少需要 8 个字符。')
    if (mode === 'register' && password !== confirm) return setError('两次输入的密码不一致。')
    setBusy(true)
    try {
      if (mode === 'login') await auth.signIn(email, password)
      else { const result = await auth.signUp(auth.configured ? email : username.trim(), username.trim(), password); setMessage(result.needsEmailConfirmation ? '注册成功，请先完成邮箱验证，再返回登录。' : '注册成功，请使用账号和密码登录。') }
    } catch (reason) { setError(auth.errorMessage(reason)) } finally { setBusy(false) }
  }
  const title = mode === 'login' ? '欢迎回来' : mode === 'register' ? '创建知忆账号' : '找回密码'
  return <main className="auth-screen"><section className="auth-card panel"><div className="auth-brand"><span className="brand-mark"><Cloud small /></span><div><strong>知忆 AI</strong><small>ZHIYI AI</small></div></div><p className="eyebrow">PERSONAL LEARNING SPACE</p><h1>{title}</h1><p className="auth-subtitle">{mode === 'login' ? '登录后在不同设备继续你的学习记录。' : mode === 'register' ? '你的知识卡、复习记录和学习进度将属于你的账号。' : '输入注册邮箱，我们会发送密码恢复链接。'}</p><form onSubmit={submit} className="auth-form">
    {mode === 'register' && <label className="field"><span><UserRound size={15} />用户名</span><input value={username} onChange={(e) => setUsername(e.target.value)} minLength={3} maxLength={32} required /></label>}
    {auth.configured ? <label className="field"><span><Mail size={15} />邮箱</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label> : mode !== 'register' && mode !== 'reset' ? <label className="field"><span><UserRound size={15} />账号</span><input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></label> : null}
    {mode !== 'reset' && <label className="field"><span><LockKeyhole size={15} />密码</span><span className="password-control"><input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /><button type="button" aria-label={showPassword ? '隐藏密码' : '显示密码'} onClick={() => setShowPassword((shown) => !shown)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>}
    {mode === 'register' && <label className="field"><span><LockKeyhole size={15} />确认密码</span><span className="password-control"><input type={showConfirm ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required /><button type="button" aria-label={showConfirm ? '隐藏确认密码' : '显示确认密码'} onClick={() => setShowConfirm((shown) => !shown)}>{showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>}
    {error && <p className="error-note" role="alert">{error}</p>}{message && <p className="success-note" role="status">{message}</p>}
    <button className="button primary auth-submit" disabled={busy}>{busy ? '处理中…' : mode === 'login' ? '登录' : mode === 'register' ? '注册账号' : '发送恢复邮件'}<ArrowRight size={16} /></button>
  </form><div className="auth-links">{mode !== 'login' && <button onClick={() => setMode('login')}>返回登录</button>}{mode === 'login' && <><button onClick={() => setMode('register')}>注册新账号</button>{auth.configured && <button onClick={() => setMode('reset')}>忘记密码</button>}</>}</div>{!auth.configured && <p className="auth-local-note">本机账号会记住登录状态和知识卡，但只限同一浏览器、同一网址。请不要使用无痕窗口或清除网站数据；跨设备同步需要配置云端账号。</p>}</section></main>
}

