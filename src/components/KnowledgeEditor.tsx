import { useState } from 'react'
import { newId, nowIso, validateCard } from '../data/models'
import type { KnowledgeCard } from '../data/models'

export function KnowledgeEditor({ initial, onSave, onCancel, compact = false, saveLabel = '保存知识卡' }: { initial?: KnowledgeCard; onSave: (card: KnowledgeCard) => Promise<void>; onCancel: () => void; compact?: boolean; saveLabel?: string }) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [body, setBody] = useState(initial?.body ?? '')
  const [course, setCourse] = useState(initial?.course ?? '')
  const [tags, setTags] = useState(initial?.tags.join(', ') ?? '')
  const [point, setPoint] = useState(initial?.knowledgePoint ?? '')
  const [tip, setTip] = useState(initial?.tip ?? '')
  const [question, setQuestion] = useState(initial?.question ?? '')
  const [answer, setAnswer] = useState(initial?.answer ?? '')
  const [explanation, setExplanation] = useState(initial?.explanation ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const now = nowIso()
    const card: KnowledgeCard = {
      id: initial?.id ?? newId(), title: title.trim(), body: body.trim(), course: course.trim() || '未分类',
      tags: [...new Set(tags.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean))],
      knowledgePoint: point.trim() || title.trim(), tip: tip.trim(), question: question.trim(), answer: answer.trim(),
      explanation: explanation.trim(), createdAt: initial?.createdAt ?? now, updatedAt: now,
      mastery: initial?.mastery ?? 'new', deletedAt: null, favorite: initial?.favorite ?? false, color: initial?.color ?? 'mint',
    }
    const validation = validateCard(card)
    if (validation) { setError(validation); return }
    setSaving(true); setError('')
    try { await onSave(card) } catch (reason) { setError(reason instanceof Error ? reason.message : '保存失败，请重试。') }
    finally { setSaving(false) }
  }
  const field = (label: string, value: string, set: (value: string) => void, placeholder = '') => (
    <label className="field"><span>{label}</span><input value={value} maxLength={label === '标题' ? 120 : 400} onChange={(event) => set(event.target.value)} placeholder={placeholder} /></label>
  )
  return <form className="editor-form" onSubmit={submit}>
    {field('标题', title, setTitle, '例如：哈希冲突的处理方式')}
    <label className="field"><span>正文</span><textarea value={body} maxLength={12000} onChange={(event) => setBody(event.target.value)} placeholder="写下这个知识点的主要内容" /></label>
    {field('课程', course, setCourse, '未填写时归入未分类')}
    {field('标签', tags, setTags, '用逗号分隔多个标签')}
    {!compact && <>{field('知识点', point, setPoint)}{field('记忆提示', tip, setTip)}</>}
    {field('自测问题', question, setQuestion)}
    <label className="field"><span>参考答案</span><textarea value={answer} onChange={(event) => setAnswer(event.target.value)} /></label>
    {!compact && field('解析', explanation, setExplanation)}
    {error && <p className="error-note" role="alert">{error}</p>}
    <div className="form-footer"><button className="button primary" disabled={saving}>{saving ? '保存中…' : saveLabel}</button><button type="button" className="button secondary" onClick={onCancel}>取消</button></div>
  </form>
}
