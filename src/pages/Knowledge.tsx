import { Heart, Plus, Search, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { EmptyState, KnowledgeTile, SectionHead } from '../components/Shared'
import { KnowledgeEditor } from '../components/KnowledgeEditor'
import type { KnowledgeCard } from '../data/models'

export function Knowledge({ cards, onOpen, onSave, onDelete }: { cards: KnowledgeCard[]; onOpen: (id: string) => void; onSave: (card: KnowledgeCard) => Promise<void>; onDelete: (id: string) => Promise<void> }) {
  const [query, setQuery] = useState('')
  const [course, setCourse] = useState('')
  const [tag, setTag] = useState('')
  const [editing, setEditing] = useState<KnowledgeCard>()
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const modal = useRef<HTMLDialogElement>(null)
  const courses = useMemo(() => [...new Set(cards.map((card) => card.course).filter(Boolean))].sort(), [cards])
  const tags = useMemo(() => [...new Set(cards.filter((card) => !course || card.course === course).flatMap((card) => card.tags))].sort(), [cards, course])
  const filtered = cards.filter((card) => (!course || card.course === course) && (!tag || card.tags.includes(tag)) && [card.title, card.body, card.course, card.knowledgePoint, ...card.tags].some((value) => value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))
  function openEditor(card?: KnowledgeCard) { setEditing(card); setAdding(!card); setError(''); modal.current?.showModal() }
  async function save(card: KnowledgeCard) { await onSave(card); modal.current?.close(); setAdding(false); setEditing(undefined) }
  async function toggleFavorite(card: KnowledgeCard) {
    try { await onSave({ ...card, favorite: !card.favorite, updatedAt: new Date().toISOString() }) }
    catch (reason) { setError(reason instanceof Error ? reason.message : '收藏状态保存失败。') }
  }
  async function remove(card: KnowledgeCard) {
    if (!window.confirm(`将“${card.title}”移入回收站？历史复习记录会保留。`)) return
    try { await onDelete(card.id) } catch (reason) { setError(reason instanceof Error ? reason.message : '删除失败。') }
  }
  function reset() { setQuery(''); setCourse(''); setTag('') }

  return <>
    <div className="page-heading heading-action"><div><h1>我的知识库</h1><p>卡片保存在此浏览器中，删除会移入回收站并保留复习历史。</p></div><button className="button primary" onClick={() => openEditor()}><Plus size={17} /> 新增知识卡</button></div>
    {error && <p role="alert" className="error-note">{error}</p>}
    <section className="panel section-panel library-filters" aria-label="知识卡筛选">
      <div className="search-field"><Search size={19} /><input type="search" aria-label="搜索知识卡" placeholder="搜索标题、正文、知识点或标签" value={query} onChange={(event) => setQuery(event.target.value)} />{query && <button type="button" className="icon-button" aria-label="清除搜索" onClick={() => setQuery('')}><X size={17} /></button>}</div>
      <div className="filters"><div className="chips" aria-label="课程"><button type="button" className="chip" aria-pressed={!course} onClick={() => { setCourse(''); setTag('') }}>全部课程</button>{courses.map((name) => <button type="button" key={name} className="chip" aria-pressed={name === course} onClick={() => { setCourse(name); setTag('') }}>{name}</button>)}</div><label className="select-field"><span>标签</span><select value={tag} onChange={(event) => setTag(event.target.value)}><option value="">所有标签</option>{tags.map((item) => <option key={item}>{item}</option>)}</select></label></div>
    </section>
    <p className="result-count" aria-live="polite">找到 {filtered.length} 张知识卡{cards.length !== filtered.length ? `（共 ${cards.length} 张）` : ''}</p>
    {filtered.length ? <div className="tile-grid">{filtered.map((card) => <div className="knowledge-item" key={card.id}><KnowledgeTile card={{ ...card, summary: card.body }} onOpen={onOpen} /><div className="knowledge-actions"><button type="button" className="button secondary" onClick={() => void toggleFavorite(card)}><Heart size={16} fill={card.favorite ? 'currentColor' : 'none'} />{card.favorite ? '已收藏' : '收藏'}</button><button type="button" className="button secondary" onClick={() => card.visual ? onOpen(card.id) : openEditor(card)}>{card.visual ? '查看图卡' : '编辑'}</button><button type="button" className="button danger" onClick={() => void remove(card)}>删除</button></div></div>)}</div>
      : <div className="panel"><EmptyState title={cards.length ? '没有找到匹配的知识卡' : '知识库还空着'} description={cards.length ? '试试缩短关键词或清除筛选。' : '可以手动新增卡片，或从文本生成知识卡。'} action={cards.length ? <button type="button" className="button secondary" onClick={reset}>重置筛选</button> : <button type="button" className="button primary" onClick={() => openEditor()}>新增第一张卡片</button>} /></div>}
    <dialog ref={modal} className="card-dialog editor-dialog" aria-labelledby="editor-title" onClose={() => { setEditing(undefined); setAdding(false) }}><h2 id="editor-title">{editing ? '编辑知识卡' : '新增知识卡'}</h2><KnowledgeEditor key={editing?.id ?? (adding ? 'new' : 'closed')} initial={editing} onSave={save} onCancel={() => modal.current?.close()} /></dialog>
  </>
}
