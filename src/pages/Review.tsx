import { ArrowRight, Check, Eye, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { SectionHead } from '../components/Shared'
import { newId, nowIso } from '../data/models'
import type { KnowledgeCard, Mastery, ReviewRating, ReviewRecord } from '../data/models'

const ratingLabels: Record<ReviewRating, string> = { mastered: '已掌握', fuzzy: '模糊', forgot: '未掌握' }
export function Review({ cards, records, onSaveReview }: { cards: KnowledgeCard[]; records: ReviewRecord[]; onSaveReview: (record: ReviewRecord, mastery: Mastery) => Promise<void> }) {
  const [session, setSession] = useState<KnowledgeCard[]>([])
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const queue = useMemo(() => {
    const latest = new Map<string, ReviewRecord>()
    for (const record of records) if (!latest.has(record.cardId)) latest.set(record.cardId, record)
    const now = Date.now()
    return cards.filter((card) => card.mastery !== 'mastered' || !latest.get(card.id) || now - new Date(latest.get(card.id)!.createdAt).getTime() >= 24 * 60 * 60 * 1000)
      .sort((a, b) => (a.mastery === 'mastered' ? 1 : 0) - (b.mastery === 'mastered' ? 1 : 0) || a.updatedAt.localeCompare(b.updatedAt))
  }, [cards, records])
  const started = session.length > 0
  const complete = started && index >= session.length
  const card = session[index]
  const progress = started ? index + (saved ? 1 : 0) : 0

  function start() { setSession(queue); setIndex(0); setAnswer(''); setRevealed(false); setSaved(false); setError('') }
  async function rate(rating: ReviewRating) {
    if (!card || saved || busy) return
    const mastery: Mastery = rating === 'mastered' ? 'mastered' : 'learning'
    const record: ReviewRecord = { id: newId(), cardId: card.id, cardTitle: card.title, question: card.question, userAnswer: answer.trim(), expectedAnswer: card.answer, rating, correct: rating === 'mastered', createdAt: nowIso() }
    setBusy(true); setError('')
    try { await onSaveReview(record, mastery); setSaved(true) }
    catch (reason) { setError(reason instanceof Error ? reason.message : '复习记录保存失败，请重试。') }
    finally { setBusy(false) }
  }
  function next() { setIndex((value) => value + 1); setAnswer(''); setRevealed(false); setSaved(false); setError('') }

  return <>
    <div className="page-heading"><h1>智能复习</h1><p>回答问题后对照参考答案，再记录自己的掌握程度。</p></div>
    <div className="page-columns">
      <section className="panel section-panel"><SectionHead title="待复习卡片" action={<span className="count-pill">{queue.length} 张</span>} />
        {queue.length ? <><div className="task-list">{queue.slice(0, 5).map((item) => <div key={item.id} className="task-row"><span className={'icon-tile ' + item.color}><RotateCcw size={17} /></span><span><strong>{item.title}</strong><small>{item.course} · {item.mastery === 'new' ? '新卡片' : item.mastery === 'mastered' ? '已掌握' : '复习中'}</small></span></div>)}</div><button type="button" className="button primary" onClick={start}>开始复习 <ArrowRight size={17} /></button></> : <p className="muted">当前没有可复习的知识卡，请先到知识库新增卡片。</p>}
      </section>
      <section className="panel section-panel" aria-live="polite"><SectionHead title="复习进度" action={started && <span className="count-pill">{Math.min(progress, session.length)} / {session.length}</span>} />
        {started && <progress className="progress" aria-label="复习完成进度" max={session.length} value={Math.min(progress, session.length)} />}
        {!started && <p className="muted">开始后会复习未掌握卡片，以及超过 24 小时未复习的已掌握卡片。</p>}
        {card && !complete && <div className="review-question"><span className="tag">{card.course}</span><h3>{card.question || card.title}</h3>
          {!revealed ? <><label className="field"><span>你的回答</span><textarea value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="先试着回忆并写下答案……" /></label><button type="button" className="button secondary" disabled={!answer.trim()} onClick={() => setRevealed(true)}><Eye size={16} />提交并查看答案</button></> : <>
            <div className="soft-box"><strong>参考答案</strong><p>{card.answer || card.body}</p>{card.explanation && <p><strong>解析：</strong>{card.explanation}</p>}</div>
            <p className="muted">请选择你目前的掌握程度：</p><div className="rating-buttons"><button disabled={busy || saved} className="button primary" onClick={() => void rate('mastered')}>已掌握</button><button disabled={busy || saved} className="button secondary" onClick={() => void rate('fuzzy')}>模糊</button><button disabled={busy || saved} className="button danger" onClick={() => void rate('forgot')}>未掌握</button></div>
            {saved && <div className="success-note" role="status">复习记录已保存。<button type="button" className="button secondary" onClick={next}>下一张 <ArrowRight size={16} /></button></div>}
          </>}
        </div>}
        {complete && <div className="empty-state"><span className="icon-tile mint"><Check size={23} /></span><h3>本轮复习完成</h3><p>本轮 {session.length} 张卡片均已复习，记录已保存到本机。</p><button type="button" className="button secondary" onClick={start}>再复习一轮</button></div>}
        {error && <p className="error-note" role="alert">{error}</p>}
      </section>
    </div>
    <ReviewHistory records={records} />
  </>
}

export function ReviewHistory({ records }: { records: ReviewRecord[] }) {
  const wrong = records.filter((record) => !record.correct)
  return <section className="panel section-panel history-panel"><SectionHead title="复习历史与错题" action={<span className="count-pill">{records.length} 次</span>} />
    {!records.length ? <p className="muted">完成复习后，历史记录会显示在这里。</p> : <div className="history-list">{records.slice(0, 8).map((record) => <article key={record.id} className="history-row"><div><strong>{record.cardTitle}</strong><small>{new Date(record.createdAt).toLocaleString()} · {ratingLabels[record.rating]}</small></div>{!record.correct && <details><summary>查看错题</summary><p>你的回答：{record.userAnswer || '未填写'}</p><p>参考答案：{record.expectedAnswer}</p></details>}</article>)}</div>}
    {wrong.length > 0 && <p className="muted">错题记录 {wrong.length} 条。复习记录只追加保存。</p>}
  </section>
}
