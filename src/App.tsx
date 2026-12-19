import { ArrowRight, BookOpen, FlaskConical } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Cloud } from './components/Cloud'
import { repository } from './data/repository'
import type { KnowledgeCard, ReviewRecord } from './data/models'
import { getPage, pages } from './navigation'
import { Dashboard } from './pages/Dashboard'
import { Generate } from './pages/Generate'
import { Knowledge } from './pages/Knowledge'
import { Review } from './pages/Review'
import { Statistics } from './pages/Statistics'
import { Settings } from './pages/Settings'
import { AiSettings } from './pages/AiSettings'
import { AiSessionProvider } from './data/aiSession'
import { AuthProvider, useAuth } from './data/auth'
import { AuthPage } from './pages/Auth'
import { Account } from './pages/Account'
import { isCloudReady, pullCloud, pushCards, pushLocalData, pushReviews } from './data/cloudSync'
import { VisualPoster } from './components/VisualPoster'
import { exportVisualCard } from './components/exportVisualCard'
import { posterPng, downloadPoster } from './data/posterPng'
import type { VisualCard } from './data/visualLayout'
import type { GenerationJob } from './data/repository'

function fromBase64Url(value: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length > 40_000) throw new Error('分享链接无效或过长。')
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  return JSON.parse(decodeURIComponent(escape(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))))) as KnowledgeCard
}
function toBase64Url(card: KnowledgeCard) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(card)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function SharePage() {
  const [card, setCard] = useState<KnowledgeCard>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    try {
      const payload = new URLSearchParams(location.search).get('share')
      if (!payload) throw new Error('分享链接中没有知识卡内容。')
      const value = fromBase64Url(payload)
      if (!value || typeof value.title !== 'string' || typeof value.body !== 'string' || typeof value.question !== 'string' || typeof value.answer !== 'string') throw new Error('分享内容结构无效。')
      setCard(value)
    } catch (reason) { setError(reason instanceof Error ? reason.message : '无法读取分享的知识卡。') }
  }, [])
  async function saveImage() {
    if (!card || busy) return
    setBusy(true); setError('')
    try {
      let png: Blob
      if (card.visual) png = await exportVisualCard(card as VisualCard)
      else png = await posterPng(renderToStaticMarkup(<SharedCardPoster card={card} />), 720, 960)
      downloadPoster(png, card.title)
    } catch (reason) { setError(reason instanceof Error ? reason.message : '生成图片失败。') }
    finally { setBusy(false) }
  }
  return <main className="public-share"><header className="share-brand"><span className="brand-mark"><Cloud small /></span><div><strong>知忆 AI</strong><small>知识卡分享</small></div></header>{error && !card ? <section className="panel share-panel"><h1>无法打开分享内容</h1><p>{error}</p></section> : card && <article className="panel share-panel"><span className="tag">{card.course || '学习知识卡'}</span><h1>{card.title}</h1>{card.visual && <div className="share-poster"><VisualPoster card={card as VisualCard} /></div>}<p className="share-body">{card.body}</p>{card.knowledgePoint && <section className="share-section"><h2>知识点</h2><p>{card.knowledgePoint}</p></section>}{card.explanation && <section className="share-section"><h2>解释</h2><p>{card.explanation}</p></section>}{card.tip && <section className="share-section"><h2>记忆提示</h2><p>{card.tip}</p></section>}<details className="data-details"><summary>{card.question || '复习问题'}</summary><p>{card.answer}</p>{card.explanation && <p>{card.explanation}</p>}</details>{error && <p className="error-note" role="alert">{error}</p>}<button className="button primary" disabled={busy} onClick={() => void saveImage()}>{busy ? '正在生成图片…' : '下载 PNG 知识卡'}</button><p className="share-note">收到链接的人都可以查看此卡片。此分享不包含你的账号和其他学习记录。</p></article>}</main>
}

function SharedCardPoster({ card }: { card: KnowledgeCard }) {
  const lines = (text: string, limit: number) => {
    const output: string[] = []
    for (const paragraph of text.split(/\r?\n/)) for (let i = 0; i < paragraph.length; i += limit) output.push(paragraph.slice(i, i + limit))
    return output
  }
  const body = lines(card.body + (card.knowledgePoint ? '\n知识点：' + card.knowledgePoint : '') + (card.explanation ? '\n解释：' + card.explanation : '') + (card.tip ? '\n记忆提示：' + card.tip : ''), 36).slice(0, 17)
  const question = lines(card.question + '\n' + card.answer, 38).slice(0, 5)
  return <svg viewBox="0 0 720 960" width="720" height="960" xmlns="http://www.w3.org/2000/svg" fontFamily={'Microsoft YaHei, sans-serif'}><rect width="720" height="960" fill="#faf8f2"/><rect x="28" y="28" width="664" height="904" rx="28" fill="#fffefa" stroke="#d8e6da" strokeWidth="3"/><text x="60" y="100" fontSize="25" fill="#46715b">知忆 AI · 知识卡</text><text x="60" y="164" fontSize="34" fontWeight="700" fill="#27382e">{lines(card.title, 24).slice(0, 2).map((line, i) => <tspan key={i} x="60" dy={i ? 44 : 0}>{line}</tspan>)}</text><rect x="52" y="220" width="616" height="500" rx="18" fill="#edf4eb"/><text x="78" y="270" fontSize="24" fill="#39463f">{body.map((line, i) => <tspan key={i} x="78" dy={i ? 27 : 0}>{line}</tspan>)}</text><rect x="52" y="750" width="616" height="150" rx="18" fill="#eee8f8"/><text x="78" y="795" fontSize="19" fill="#443951">{question.map((line, i) => <tspan key={i} x="78" dy={i ? 25 : 0}>{line}</tspan>)}</text></svg>
}

function Navigation({ mobile = false, current }: { mobile?: boolean; current: string }) {
  return <nav className={mobile ? 'mobile-nav' : 'desktop-nav'} aria-label={mobile ? '移动导航' : '主导航'}>
    {pages.map(({ id, icon: Icon, title, short }) => <a key={id} href={'#/' + id} aria-current={current === id ? 'page' : undefined}><Icon size={19} strokeWidth={1.85} /><span>{mobile ? short : title}</span></a>)}
  </nav>
}

export function App() { return <AuthProvider><AiSessionProvider><AuthGate /></AiSessionProvider></AuthProvider> }
function AuthGate() {
  const auth = useAuth()
  if (new URLSearchParams(location.search).has('share')) return <SharePage />
  if (!auth.loading) {
    const active = auth.user?.id ?? ''
    if (localStorage.getItem('zhiyi-active-user') !== active) {
      if (active) localStorage.setItem('zhiyi-active-user', active)
      else localStorage.removeItem('zhiyi-active-user')
    }
  }
  if (auth.loading) return <main className="auth-screen"><section className="auth-card panel"><p>正在检查登录状态…</p></section></main>
  if (!auth.user) return <AuthPage />
  return <Workspace />
}

function Workspace() {
  const auth = useAuth()
  const [page, setPage] = useState(getPage)
  const [cards, setCards] = useState<KnowledgeCard[]>([])
  const [reviews, setReviews] = useState<ReviewRecord[]>([])
  const [loadError, setLoadError] = useState('')
  const [openCard, setOpenCard] = useState<KnowledgeCard>()
  const [editVisual, setEditVisual] = useState<VisualCard>()
  const [keepGeneration, setKeepGeneration] = useState(() => getPage().id === 'generate')
  const [posterUrl, setPosterUrl] = useState('')
  const [posterError, setPosterError] = useState('')
  const [syncMessage, setSyncMessage] = useState('')
  const [shareMessage, setShareMessage] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const refresh = useCallback(async () => {
    try {
      const [nextCards, nextReviews] = await Promise.all([repository.listCards(), repository.listReviews()])
      setCards(nextCards); setReviews(nextReviews); setLoadError('')
    } catch (reason) { setLoadError(reason instanceof Error ? reason.message : '读取本地数据失败。') }
  }, [])
  useEffect(() => {
    void (async () => {
      try {
        const migrated = await repository.migrateLegacyData()
        if (migrated.imported) setSyncMessage(`已恢复本机旧数据：${migrated.cards} 张知识卡、${migrated.reviews} 条复习记录。`)
      } catch { setSyncMessage('旧本机数据迁移失败，原始数据仍保留。') }
      await refresh()
    })()
  }, [refresh])
  useEffect(() => {
    if (!auth.user || !isCloudReady()) return
    let cancelled = false
    void (async () => {
      try {
        const cloud = await pullCloud(auth.user!.id)
        const localCards = await repository.listCards(true)
        const localReviews = await repository.listReviews()
        if (!cloud.cards.length && (localCards.length || localReviews.length) && !localStorage.getItem('zhiyi-cloud-migration-' + auth.user!.id)) {
          if (window.confirm(`检测到本机已有 ${localCards.length} 张知识卡和 ${localReviews.length} 条复习记录，是否迁移到当前账号？`)) {
            await pushLocalData(auth.user!.id, localCards, localReviews, await repository.listCourses(), await repository.listTags())
          }
          localStorage.setItem('zhiyi-cloud-migration-' + auth.user!.id, 'done')
        } else if (cloud.cards.length) {
          await repository.mergeCloudData(cloud)
          if (!cancelled) await refresh()
        }
      } catch { if (!cancelled) setSyncMessage('云端同步暂不可用，本机数据仍保留。') }
    })()
    return () => { cancelled = true }
  }, [auth.user, refresh])
  useEffect(() => {
    function onNavigate() {
      const next = getPage()
      setPage(next)
      if (next.id === 'generate') setKeepGeneration(true)
      else if (next.id !== 'ai-settings') { setKeepGeneration(false); setEditVisual(undefined) }
      setOpenCard(undefined)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onNavigate)
    return () => window.removeEventListener('hashchange', onNavigate)
  }, [])
  useEffect(() => { document.title = page.title + ' · 知忆 AI' }, [page])
  useEffect(() => {
    const element = dialog.current
    if (openCard && element && !element.open) element.showModal()
    if (!openCard && element?.open) element.close()
  }, [openCard])
  useEffect(() => {
    let live = true
    let url = ''
    if (openCard?.visual) void repository.getPoster(openCard.id).then((blob) => {
      if (live && blob) { url = URL.createObjectURL(blob); setPosterUrl(url) }
    }).catch((reason) => { if (live) setPosterError(reason instanceof Error ? reason.message : '读取图片失败。') })
    return () => { live = false; if (url) URL.revokeObjectURL(url); setPosterUrl(''); setPosterError('') }
  }, [openCard])

  async function saveCard(card: KnowledgeCard) {
    await repository.saveCard(card)
    await refresh()
    if (auth.user && isCloudReady()) { try { await pushCards(auth.user.id, await repository.listCards(true)); setSyncMessage('已同步到云端。') } catch { setSyncMessage('本地已保存，云端同步失败。') } }
  }
  async function saveVisualCards(entries: { card: VisualCard; png: Blob }[], job: GenerationJob) {
    await repository.saveVisualCards(entries, job)
    await refresh()
    if (auth.user && isCloudReady()) { try { await pushCards(auth.user.id, await repository.listCards(true)); setSyncMessage('已同步到云端。') } catch { setSyncMessage('本地已保存，云端同步失败。') } }
  }

  return <div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={(event) => { event.preventDefault(); document.getElementById('main-content')?.focus() }}>跳到主要内容</a>
    <aside className="sidebar">
      <a className="brand" href="#/dashboard"><span className="brand-mark"><Cloud small /></span><span><strong>知忆 AI</strong><small>ZHIYI AI</small></span></a>
      <Navigation current={page.id} />
      <div className="sidebar-bottom"><a href="#/generate" className="shortcut"><span className="icon-tile lilac"><BookOpen size={17} /></span><span>整理学习资料</span><ArrowRight size={15} /></a><p>知忆 AI <span>v0.2.0</span></p></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><a className="mobile-brand" href="#/dashboard"><span className="brand-mark"><Cloud small /></span><strong>知忆 AI</strong></a><span className="topbar-title">{page.title}</span><span className="topbar-actions">{syncMessage && <span className="sync-note">{syncMessage}</span>}<a className="demo-badge" href="#/account"><FlaskConical size={15} /> {auth.user ? String(auth.user.user_metadata?.username ?? '个人中心') : '本机数据'}</a></span></header>
      <main id="main-content" className="main-content" tabIndex={-1}>
        {loadError && <p className="error-note storage-error" role="alert">{loadError} 你的数据未被清除，可稍后重试。</p>}
        {page.id === 'dashboard' && <Dashboard cards={cards} reviews={reviews} onOpen={(id) => { const card = cards.find((item) => item.id === id); if (card) setOpenCard(card) }} />}
        {(page.id === 'generate' || (page.id === 'ai-settings' && keepGeneration)) && <div hidden={page.id !== 'generate'}>
          <Generate key={editVisual?.id ?? 'new-generation'} initial={editVisual} active={page.id === 'generate'} onSave={saveVisualCards} />
        </div>}
        {page.id === 'knowledge' && <Knowledge cards={cards} onOpen={(id) => { const card = cards.find((item) => item.id === id); if (card) setOpenCard(card) }} onSave={saveCard} onDelete={async (id) => { await repository.softDeleteCard(id); await refresh() }} />}
        {page.id === 'review' && <Review cards={cards} records={reviews} onSaveReview={async (record, mastery) => {
          const card = (await repository.listCards()).find((item) => item.id === record.cardId)
          if (!card) throw new Error('这张知识卡已不存在，请刷新后重试。')
          card.mastery = mastery; card.updatedAt = new Date().toISOString()
          await repository.saveReview(record, card)
          await refresh()
          if (auth.user && isCloudReady()) { try { await pushReviews(auth.user.id, await repository.listReviews()); setSyncMessage('复习记录已同步。') } catch { setSyncMessage('复习已保存本机，云端同步失败。') } }
        }} />}
        {page.id === 'statistics' && <Statistics cards={cards} reviews={reviews} />}
        {page.id === 'settings' && <Settings />}
        {page.id === 'ai-settings' && <AiSettings />}
        {page.id === 'account' && <Account />}
      </main>
    </div>
    <Navigation mobile current={page.id} />
    <dialog ref={dialog} className="card-dialog" aria-labelledby="card-title" onClose={() => setOpenCard(undefined)}>
      {openCard && <><span className={'icon-tile ' + openCard.color}><BookOpen size={20} /></span><div className="tag-list"><span className="tag">{openCard.course}</span>{openCard.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div><h2 id="card-title">{openCard.title}</h2>{openCard.visual && <div className="saved-poster">{posterUrl ? <img src={posterUrl} alt={openCard.title + ' 已保存的 PNG'} /> : <VisualPoster card={openCard as VisualCard} />}</div>}<p>{openCard.body}</p><p><strong>知识点：</strong>{openCard.knowledgePoint}</p><div className="soft-box"><strong>记忆提示</strong><p>{openCard.tip}</p></div><details className="data-details"><summary>{openCard.question || '自测问题'}</summary><p>{openCard.answer}</p>{openCard.explanation && <p>{openCard.explanation}</p>}</details>{posterError && <p className="error-note">{posterError}</p>}{shareMessage && <p className="success-note">{shareMessage}</p>}<div className="form-footer"><button type="button" className="button secondary" onClick={async () => {
        if (!window.confirm('任何拿到此链接的人都能查看这张卡的标题、正文、解释和复习问答。继续生成分享链接？')) return
        try { const payload = toBase64Url(openCard); if (payload.length > 40_000) throw new Error('卡片内容太长，请导出 PNG 图片后发送。'); const url = location.origin + location.pathname + '?share=' + payload; await navigator.clipboard.writeText(url); setShareMessage('公开分享链接已复制。任何拿到链接的人都可以查看此卡片。') }
        catch (reason) { setPosterError(reason instanceof Error ? reason.message : '复制分享链接失败。') }
      }}>复制分享链接</button>{openCard.visual && <><button type="button" className="button secondary" onClick={async () => { const png = await repository.getPoster(openCard.id); if (png) downloadPoster(png, openCard.title); else setPosterError('此卡片还没有已保存的图片，请重新编辑并保存。') }}>再次导出 PNG</button><button type="button" className="button primary" onClick={() => { setEditVisual(openCard as VisualCard); setOpenCard(undefined); window.location.hash = '#/generate' }}>重新编辑版式</button></>}</div><small className="muted">创建于 {new Date(openCard.createdAt).toLocaleString()}</small><form method="dialog"><button type="submit" className="button secondary">关闭详情</button></form></>}
    </dialog>
  </div>
}
