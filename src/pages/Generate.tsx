import { ArrowDown, ArrowUp, Download, FileImage, FileText, LayoutTemplate, Plus, Save, Sparkles, Trash2, Type, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Cloud } from '../components/Cloud'
import { AiModelPicker } from '../components/AiModelPicker'
import { providerNames } from '../data/aiClient'
import { useAiSession } from '../data/aiSession'
import { SectionHead } from '../components/Shared'
import { VisualFields } from '../components/VisualFields'
import { VisualPoster } from '../components/VisualPoster'
import { exportVisualCard } from '../components/exportVisualCard'
import { cardsFromExtraction, chooseTemplate, generateFromText, paginateVisualCard, syncVisualCard } from '../data/generator'
import { extractCards, transcribeImage, validateTranscriptionInBrowser, type SourceSegment, type Transcription } from '../data/extractionApi'
import { newId, nowIso, validateCard } from '../data/models'
import { downloadPoster } from '../data/posterPng'
import { visualLayout, type VisualCard } from '../data/visualLayout'
import { repository, type GenerationJob } from '../data/repository'
import { ratios, templates, type Ratio, type Template } from '../data/visualTypes'
import './visualStudio.css'
import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import pdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = pdfWorker

const inputs = [
  { id: 'text', label: '文本', icon: Type, accept: '' },
  { id: 'image', label: '图片', icon: FileImage, accept: 'image/jpeg,image/png,image/webp' },
  { id: 'pdf', label: 'PDF', icon: FileText, accept: '.pdf,application/pdf' },
] as const
type Mode = (typeof inputs)[number]['id']
type Step = 'source' | 'edit' | 'preview'
type Task = 'generate' | 'transcribe' | 'extract' | 'png' | 'save'

export function Generate({ initial, onSave, active }: {
  initial?: VisualCard
  active: boolean
  onSave: (entries: { card: VisualCard; png: Blob }[], job: GenerationJob) => Promise<void>
}) {
  const [mode, setMode] = useState<Mode>('text')
  const [file, setFile] = useState<File>()
  const [imageUrl, setImageUrl] = useState('')
  const [imageZoom, setImageZoom] = useState(1)
  const [imagePan, setImagePan] = useState({ x: 0, y: 0 })
  const [imageDragging, setImageDragging] = useState(false)
  const [consent, setConsent] = useState(false)
  const consentProvider = useRef<keyof typeof providerNames | undefined>(undefined)
  const [transcription, setTranscription] = useState<Transcription>()
  const [source, setSource] = useState('')
  const [segments, setSegments] = useState<SourceSegment[]>([])
  const [course, setCourse] = useState('')
  const [cards, setCards] = useState<VisualCard[]>(initial ? [initial] : [])
  const [index, setIndex] = useState(0)
  const [step, setStep] = useState<Step>(initial ? 'edit' : 'source')
  const [task, setTask] = useState<Task>()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(Boolean(initial))
  const ai = useAiSession()
  const providerName = providerNames[ai.provider]
  const hasCredential = Boolean(ai.request.key || ai.request.saved)
  const [job, setJob] = useState<GenerationJob>(() => ({
    generationId: newId(), sourceName: initial?.visual.subtitle || '手动编辑', status: initial ? 'review' : 'proofreading', updatedAt: nowIso(),
  }))
  const [draftJob, setDraftJob] = useState(job)
  const [suggestion, setSuggestion] = useState<{ cardId: string; cards: VisualCard[]; model: string }>()
  const [textAttempt, setTextAttempt] = useState<GenerationJob>()
  const [generatedImage, setGeneratedImage] = useState<{ blob: Blob; url: string }>()
  const picker = useRef<HTMLInputElement>(null)
  const cameraPicker = useRef<HTMLInputElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const aborter = useRef<AbortController | undefined>(undefined)
  const workspace = useRef<HTMLDivElement>(null)
  const card = cards[index]
  const layout = card && visualLayout(card)
  const busy = Boolean(task)

  useEffect(() => {
    if (!initial?.sourceId) return
    let active = true
    void Promise.all([repository.getSource(initial.sourceId), repository.getGeneration(initial.sourceId)]).then(([sourceRecord, receipt]) => {
      if (active && sourceRecord) {
        if (sourceRecord.image) { setFile(new File([sourceRecord.image], sourceRecord.sourceName, { type: sourceRecord.image.type })); setMode('image') }
        setSegments(sourceRecord.segments)
        if (sourceRecord.originalSegments) setTranscription({ segments: sourceRecord.originalSegments, warnings: [] })
        setDraftJob((current) => ({ ...current, sourceName: sourceRecord.sourceName, segments: sourceRecord.segments,
          originalSegments: sourceRecord.originalSegments, sourceImage: sourceRecord.image, updatedAt: nowIso(), ai: receipt?.ai, transcription: receipt?.transcription }))
      }
    }).catch((reason) => { if (active) setError(errorText(reason)) })
    return () => { active = false }
  }, [initial?.id, initial?.sourceId])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => () => aborter.current?.abort(), [])
  useEffect(() => { if (!active) aborter.current?.abort() }, [active])
  useEffect(() => () => { if (generatedImage) URL.revokeObjectURL(generatedImage.url) }, [generatedImage])
  useEffect(() => {
    if (!file) { setImageUrl(''); return }
    const url = URL.createObjectURL(file)
    setImageUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  function goTo(next: Step) {
    setStep(next)
    if (window.matchMedia('(max-width: 760px)').matches) workspace.current?.scrollIntoView({ block: 'start' })
  }
  function clearFeedback() { setError(''); setMessage('') }

  function selectImage(next?: File) {
    clearFeedback()
    // The browser MIME and filename are advisory. The server validates the
    // actual image signature, which also handles screenshots with blank MIME.
    if (next && (!next.size || next.size > 12 * 1024 * 1024)) { setError('图片为空或超过 12 MB，请裁剪或压缩后重试。'); return }
    if (!next) { setFile(undefined); setConsent(false); return }
    if (cards.length && !saved && !window.confirm('切换资料会清除当前未保存的知识卡草稿。是否继续？')) return
    setTranscription(undefined)
    setSegments([])
    setConsent(false)
    setFile(next)
    setStep('source')
    setCards([])
    setSaved(false)
    const nextJob = { generationId: newId(), sourceName: next.name, sourceImage: next, status: 'proofreading' as const, updatedAt: nowIso() }
    setJob(nextJob)
  }

  function textSegments(text: string): SourceSegment[] {
    return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line, i) => ({
      id: 't' + (i + 1), kind: /[=Δ∑√πμΣ]/u.test(line) ? 'formula' : 'text', text: line, uncertain: false,
    }))
  }

  function generateText() {
    clearFeedback()
    setTask('generate')
    timer.current = window.setTimeout(() => {
      try {
        const nextSegments = textSegments(source)
        const nextCards = generateFromText(source, course)
        setCards(nextCards)
        setDraftJob({ generationId: newId(), sourceName: '用户粘贴文本', status: 'review', segments: nextSegments, updatedAt: nowIso() })
        setIndex(0); setSaved(false); setGeneratedImage(undefined); goTo('edit')
      } catch (reason) { setError(errorText(reason)) }
      finally { setTask(undefined) }
    }, 120)
  }

  async function transcribe() {
    if (!file || !consent || consentProvider.current !== ai.provider || busy || aborter.current || ai.capability?.vision === false || !ai.capability) return
    clearFeedback()
    const controller = new AbortController()
    aborter.current = controller
    setTask('transcribe')
    const startedAt = nowIso()
    const base = job.status === 'saved' ? { generationId: newId(), sourceName: file.name, sourceImage: file } : { ...job, sourceImage: file }
    const selection = { provider: ai.provider, model: ai.model, ...(ai.provider === 'openai' ? { mode: ai.openAiMode, ...(ai.openAiMode === 'compatible' ? { protocol: ai.protocol } : {}) } : {}) }
    const nextJob = { ...base, status: 'transcribing' as const, updatedAt: startedAt, error: undefined, transcription: { ...selection, startedAt } }
    setJob(nextJob)
    try {
      await persistJob(nextJob)
      const response = await transcribeImage(file, ai.request, controller.signal)
      controller.signal.throwIfAborted()
      const result = validateTranscriptionInBrowser(response.result)
      setTranscription(result)
      setSegments(result.segments)
      const reviewed = { ...nextJob, status: 'proofreading' as const, segments: result.segments, originalSegments: result.segments, updatedAt: nowIso(), transcription: { ...nextJob.transcription, usage: response.usage } }
      setJob(reviewed); await persistJob(reviewed)
      setMessage('识别到 ' + result.segments.length + ' 个文字片段。请对照原图校对，尤其检查标记为待确认的片段和公式。')
    } catch (reason) {
      if (isAbort(reason) || controller.signal.aborted) {
        const cancelled = { ...nextJob, status: 'cancelled' as const, updatedAt: nowIso(), error: '已取消。已发送的请求可能已产生 API 用量。' }
        setJob(cancelled); await persistJob(cancelled); setMessage(cancelled.error!)
      } else {
        setError(errorText(reason))
        const failed = { ...nextJob, status: 'failed' as const, updatedAt: nowIso(), error: errorText(reason) }
        setJob(failed); await persistJob(failed)
      }
    } finally { aborter.current = undefined; setTask(undefined) }
  }

  async function extract(fromText = false) {
    const reviewedSegments = fromText ? textSegments(source) : segments
    if (!reviewedSegments.length || busy || aborter.current || !ai.capability?.text) return
    if (reviewedSegments.length > 250 || reviewedSegments.some((item) => item.text.length > 3000)) {
      setError('资料须在 250 段以内，每段最多 3000 字符。请缩短资料或将长段落换行。'); return
    }
    if (cards.length && !saved && !window.confirm('新的提取结果将替换未保存的知识卡草稿。是否继续？')) return
    clearFeedback()
    const controller = new AbortController()
    aborter.current = controller
    setTask('extract')
    const startedAt = nowIso()
    const sameFailedText = textAttempt?.status === 'failed' && JSON.stringify(textAttempt.segments) === JSON.stringify(reviewedSegments)
    const base = fromText
      ? sameFailedText ? textAttempt : { generationId: newId(), sourceName: '用户粘贴文本' }
      : job.status === 'saved' || (job.generationId === draftJob.generationId && cards.length > 0)
        ? { ...job, generationId: newId() }
        : job
    const setAttempt = fromText ? setTextAttempt : setJob
    const selection = { provider: ai.provider, model: ai.model, ...(ai.provider === 'openai' ? { mode: ai.openAiMode, ...(ai.openAiMode === 'compatible' ? { protocol: ai.protocol } : {}) } : {}) }
    const extracting: GenerationJob = { ...base, status: 'extracting', segments: reviewedSegments, updatedAt: startedAt, error: undefined, ai: { ...selection, startedAt } }
    let attempt = extracting
    setAttempt(extracting)
    try {
      await persistJob(extracting)
      const response = await extractCards(reviewedSegments, course, ai.request, controller.signal)
      controller.signal.throwIfAborted()
      attempt = { ...extracting, ai: { ...extracting.ai!, usage: response.usage, knowledgeCount: response.result.cards.length, analysis: response.result.analysis } }
      const nextCards = cardsFromExtraction(response.result.cards, course, extracting.sourceName).flatMap((visual) => {
        if (visualLayout(visual).fits) return [visual]
        const tall = { ...visual, visual: { ...visual.visual, ratio: '9:16' as const } }
        try { return paginateVisualCard(tall) } catch { return [tall] }
      })
      setCards(nextCards); setIndex(0); setSaved(false); setGeneratedImage(undefined); goTo('edit')
      const review = { ...attempt, status: 'review' as const, updatedAt: nowIso() }
      setAttempt(review); setDraftJob(review); await persistJob(review)
      setMessage('已从校对资料提取 ' + nextCards.length + ' 张知识卡。请逐项检查公式、来源依据和问答，再确认保存。')
    } catch (reason) {
      if (isAbort(reason) || controller.signal.aborted) {
        const cancelled = { ...attempt, status: 'cancelled' as const, updatedAt: nowIso(), error: '已取消。已发送的请求可能已产生 API 用量。' }
        setAttempt(cancelled); await persistJob(cancelled); setMessage(cancelled.error!)
      } else {
        setError(errorText(reason))
        const failed = { ...attempt, status: 'failed' as const, updatedAt: nowIso(), error: errorText(reason) }
        setAttempt(failed); await persistJob(failed)
      }
    } finally { aborter.current = undefined; setTask(undefined) }
  }

  function cancelRemote() { aborter.current?.abort() }

  async function regenerate(scope: 'concept' | 'card') {
    const reviewed = draftJob.segments
    if (!card || !reviewed?.length || busy || aborter.current || !hasCredential) return
    const controller = new AbortController()
    aborter.current = controller
    setTask('extract')
    setSuggestion(undefined)
    clearFeedback()
    try {
      const type = card.visual.modules[0]?.cardType ?? 'core'
      const focus = (card.conceptId ? card.title.split(' · ')[0] : card.title) + (scope === 'card' ? ' / ' + type : '')
      const { result } = await extractCards(reviewed, card.course, ai.request, controller.signal, focus)
      controller.signal.throwIfAborted()
      let generated = cardsFromExtraction(result.cards, card.course, draftJob.sourceName)
      if (scope === 'card') generated = generated.filter((item) => item.visual.modules[0]?.cardType === type)
      if (!generated.length) throw new Error('校对资料没有生成所选类型的卡片。')
      const drafts = generated.flatMap((item) => paginateVisualCard({
        ...item, conceptId: card.conceptId ?? item.conceptId,
        visual: { ...item.visual, ratio: '9:16', modules: item.visual.modules.map((module) => ({ ...module, conceptId: card.conceptId ?? module.conceptId })) },
      }))
      setSuggestion({ cardId: card.id, cards: drafts, model: providerName + ' · ' + ai.model })
    } catch (reason) {
      if (!controller.signal.aborted) setError(errorText(reason))
    } finally { aborter.current = undefined; setTask(undefined) }
  }

  function changeSegments(next: SourceSegment[]) {
    setSegments(next)
    clearFeedback()
  }

  async function selectPdf(next?: File) {
    clearFeedback()
    if (!next) return
    if (next.type !== 'application/pdf' && !next.name.toLowerCase().endsWith('.pdf')) { setError('请选择 PDF 文件。'); return }
    if (!next.size || next.size > 20 * 1024 * 1024) { setError('PDF 为空或超过 20 MB。'); return }
    try {
      const document = await getDocument({ data: await next.arrayBuffer() }).promise
      const lines: string[] = []
      for (let page = 1; page <= document.numPages; page++) {
        const content = await (await document.getPage(page)).getTextContent()
        const line = content.items.flatMap((item) => 'str' in item ? [item.str] : []).join(' ').trim()
        if (line) lines.push(line)
      }
      if (!lines.length) throw new Error('此 PDF 没有可直接读取的文字层。请先复制文字，或将页面转为图片后识别。')
      const extracted = lines.join('\n')
      const nextSegments = textSegments(extracted)
      setMode('text'); setSource(extracted); setFile(undefined); setSegments(nextSegments); setTranscription(undefined)
      const nextJob = { generationId: newId(), sourceName: next.name, status: 'proofreading' as const, segments: nextSegments, updatedAt: nowIso() }
      setJob(nextJob); setDraftJob(nextJob)
      setMessage(`已从 PDF 文字层读取 ${lines.length} 页内容。请校对后再进行知识提取。`)
    } catch (reason) { setError(errorText(reason)) }
  }

  function changeCard(next: VisualCard) {
    setCards((items) => items.map((item, i) => i === index ? syncVisualCard(next) : item))
    if (saved) setDraftJob((current) => ({ ...current, generationId: newId(), status: 'review', updatedAt: nowIso() }))
    setSaved(false)
    setGeneratedImage(undefined)
    clearFeedback()
  }

  function repaginate() {
    clearFeedback()
    try {
      const parts = paginateVisualCard(card)
      setCards([...cards.slice(0, index), ...parts, ...cards.slice(index + 1)])
      if (saved) setDraftJob((current) => ({ ...current, generationId: newId(), status: 'review', updatedAt: nowIso() }))
      setSaved(false); setGeneratedImage(undefined)
      setMessage(parts.length > 1 ? '已拆成 ' + parts.length + ' 张卡片，可以逐张检查题目和答案。' : '版式已更新，内容适合当前画幅。')
    } catch (reason) { setError(errorText(reason)) }
  }

  function addKnowledgeCard() {
    const stamp = nowIso()
    const added: VisualCard = { ...card, id: newId(), conceptId: newId(), title: '新知识点', body: '', knowledgePoint: '新知识点', question: '', answer: '', explanation: '', tip: '', createdAt: stamp, updatedAt: stamp,
      visual: { ...card.visual, subtitle: '核心知识', summary: '', modules: [{ id: newId(), cardType: 'core', title: '新知识点', content: '', explanation: '', terms: [] }] } }
    setCards((items) => [...items, added]); setIndex(cards.length); setSaved(false); setGeneratedImage(undefined)
  }
  function removeCurrentCard() {
    if (cards.length <= 1) return
    setCards((items) => items.filter((_, i) => i !== index)); setIndex(Math.max(0, index - 1)); setSaved(false); setGeneratedImage(undefined)
  }
  function moveCurrentCard(direction: -1 | 1) {
    const next = index + direction
    if (next < 0 || next >= cards.length) return
    const items = [...cards]; [items[index], items[next]] = [items[next], items[index]]
    setCards(items); setIndex(next); setSaved(false); setGeneratedImage(undefined)
  }

  function validated(item: VisualCard): VisualCard {
    if (!item.visual.modules.length || item.visual.modules.some((module) => !module.title.trim() || !module.content.trim())) throw new Error('「' + item.title + '」的每个模块都需要标题和核心内容。')
    if (!item.question.trim() || !item.answer.trim()) throw new Error('请为「' + item.title + '」补充复习问题和标准答案。')
    const sources = new Map((draftJob.segments ?? []).map((segment) => [segment.id, segment.text]))
    for (const module of item.visual.modules) {
      for (const evidence of module.evidence ?? []) {
        if (!sources.get(evidence.segmentId)?.includes(evidence.quote)) throw new Error('「' + item.title + '」的来源摘录与校对文字不匹配，请先校正或恢复原文。')
      }
      for (const formula of module.formulas ?? []) {
        if (sources.size && !sources.has(formula.segmentId)) throw new Error('「' + item.title + '」的公式来源不存在，请检查公式来源标注。')
      }
    }
    const normalized = syncVisualCard({ ...item, title: item.title.trim(), course: item.course.trim() || '未分类', updatedAt: nowIso() })
    const invalid = validateCard(normalized)
    if (invalid) throw new Error(invalid)
    if (!visualLayout(normalized).fits) throw new Error('「' + item.title + '」超出画幅，请先重新排版。')
    return normalized
  }

  async function makeImage(download = false) {
    clearFeedback(); setTask('png')
    try {
      const png = generatedImage?.blob ?? await exportVisualCard(validated(card))
      if (download) downloadPoster(png, card.title)
      else { if (!generatedImage) setGeneratedImage({ blob: png, url: URL.createObjectURL(png) }); setMessage('高清 PNG 已生成。') }
    } catch (reason) { setError(errorText(reason)) }
    finally { setTask(undefined) }
  }

  async function save() {
    clearFeedback(); setTask('save')
    try {
      const normalized = cards.map((item) => ({ ...validated(item), sourceId: draftJob.generationId }))
      const entries: { card: VisualCard; png: Blob }[] = []
      for (const item of normalized) entries.push({ card: item, png: await exportVisualCard(item) })
      const finalJob = { ...draftJob, status: 'review' as const, updatedAt: nowIso() }
      await onSave(entries, finalJob)
      setDraftJob({ ...finalJob, status: 'saved', updatedAt: nowIso() })
      if (job.generationId === finalJob.generationId) setJob({ ...finalJob, status: 'saved', updatedAt: nowIso() })
      setCards(normalized); setSaved(true)
      setMessage('已保存 ' + entries.length + ' 张知识卡、PNG 和来源记录，可在知识库重新编辑或导出。')
    } catch (reason) { setError(errorText(reason)) }
    finally { setTask(undefined) }
  }

  const sourceText = draftJob.segments?.map((item) => item.text).join('\n')
  const canExtract = segments.length > 0 && segments.every((item) => item.text.trim())
  return <>
    <div className="page-heading"><h1>AI 知识生成</h1><p>上传照片后校对转写，或直接粘贴文字，再提取结构化知识卡。</p></div>
    <div className="studio" ref={workspace} data-step={step}>
      <nav className="studio-steps" aria-label="制作步骤">{([['source', '导入'], ['edit', '编辑'], ['preview', '预览']] as const).map(([id, label], i) =>
        <button key={id} type="button" className="chip" aria-current={step === id ? 'step' : undefined} aria-pressed={step === id}
          disabled={busy || (id !== 'source' && !card)} onClick={() => goTo(id)}>{i + 1}. {label}</button>)}</nav>
      {(message || error) && <p className={'studio-feedback ' + (error ? 'error-note' : 'success-note')} role={error ? 'alert' : 'status'}>{error || message}</p>}

      <section className="panel section-panel studio-source">
        <SectionHead title="导入学习资料" />
        <div className="ai-generation-config">
          <div className="ai-generation-heading"><strong>{providerName} · {ai.model || '未选择模型'}{ai.provider === 'openai' ? ' · ' + (ai.openAiMode === 'compatible' ? ai.protocol === 'responses' ? '中转 Responses API' : '中转 Chat Completions' : '官方 Responses API') : ''}</strong><a href="#/ai-settings">AI 模型设置</a></div>
          <AiModelPicker disabled={busy} />
          <small className="muted">{hasCredential ? '已配置当前服务商的密钥。' : '请在 AI 模型设置中填写当前服务商的密钥。'}</small>
        </div>
        <div className="import-options" aria-label="资料类型">{inputs.map(({ id, label, icon: Icon }) =>
          <button type="button" className="import-option" key={id} aria-pressed={mode === id} disabled={busy}
            onClick={() => { setMode(id); clearFeedback() }}><Icon size={20} /><strong>{label}</strong></button>)}</div>
        {mode === 'text' ? <>
          <label className="field"><span>课程（可选）</span><input value={course} maxLength={100} disabled={busy} placeholder="例如：生态学" onChange={(event) => setCourse(event.target.value)} /></label>
          <label className="field"><span>笔记内容</span><textarea value={source} maxLength={12000} disabled={busy}
            onChange={(event) => setSource(event.target.value)} placeholder={'首行可以写主题\n每行写一个小标题：具体知识内容'} /><small>{source.length.toLocaleString('zh-CN')} / 12,000</small></label>
          <div className="form-footer">{task === 'generate' ? <><button type="button" className="button secondary" onClick={() => { window.clearTimeout(timer.current); setTask(undefined); setMessage('已取消本地排版。') }}>取消生成</button><span className="loading-note">正在整理…</span></>
            : task === 'extract' ? <><button type="button" className="button secondary" onClick={cancelRemote}>取消提取</button><span role="status">正在提取知识卡…</span></>
            : <><button type="button" className="button primary" onClick={() => void extract(true)} disabled={busy || !source.trim() || !hasCredential || !ai.capability?.text}><Sparkles size={17} /> AI 提取文字知识卡</button>
              <button type="button" className="button ai" onClick={generateText} disabled={busy || !source.trim()}>本地规则生成草稿</button></>}</div>
          <small className="muted">点击 AI 提取会将输入文字发送给 {providerName}。</small>
        </> : mode === 'image' ? <>
          <input type="file" ref={picker} accept={inputs[1].accept} hidden onChange={(event) => { const next = event.target.files?.[0]; event.target.value = ''; selectImage(next) }} />
          <input type="file" ref={cameraPicker} accept={inputs[1].accept} capture="environment" hidden onChange={(event) => { const next = event.target.files?.[0]; event.target.value = ''; selectImage(next) }} />
          <div className="image-source-actions"><button type="button" className="button secondary" disabled={busy || !ai.capability || ai.capability.vision === false} onClick={() => picker.current?.click()}><Upload size={17} /> 选择照片或相册</button><button type="button" className="button secondary" disabled={busy || !ai.capability || ai.capability.vision === false} onClick={() => cameraPicker.current?.click()}><FileImage size={17} /> 拍摄照片</button></div>
          <p className="studio-hint">{ai.capability?.vision === true ? '模型目录标示支持图片；仍需核对实际识别效果。' : ai.capability?.vision === 'unknown' ? '中转模型图片能力未知。可尝试实际图片调用验证；不支持时后端会如实返回服务商错误。' : '当前模型不支持图片。请切换模型，或粘贴已有的校对文字。'} 支持 JPG、PNG、WebP，单张不超过 12 MB。</p>
          {file && ai.capability && ai.capability.vision !== false && <label className="upload-consent"><input type="checkbox" checked={consent && consentProvider.current === ai.provider} disabled={busy} onChange={(event) => { consentProvider.current = ai.provider; setConsent(event.target.checked) }} /><span>我确认此图片可以发送给 {providerName} 识别。</span></label>}
          {task === 'transcribe' ? <div className="form-footer"><button type="button" className="button secondary" onClick={cancelRemote}>取消转写</button><span role="status">正在发送照片并识别…</span></div>
            : <button type="button" className="button ai" onClick={() => void transcribe()} disabled={!file || !consent || consentProvider.current !== ai.provider || busy || ai.capability?.vision === false || !ai.capability || !hasCredential || !ai.model || (ai.provider === 'openai' && ai.openAiMode === 'compatible' && !ai.baseUrl)}><Sparkles size={17} /> {job.status === 'failed' && !transcription ? '重试图片转写' : '开始图片转写'}</button>}
        </> : <>
          <label className="field"><span>导入 PDF</span><input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={(event) => { const next = event.target.files?.[0]; event.target.value = ''; void selectPdf(next) }} /></label>
          <p className="studio-hint">本机读取 PDF 内嵌文字层，不上传 PDF。扫描版或纯图片 PDF 请导出页面图片后使用视觉模型识别。</p>
        </>}

        {mode === 'image' && (file || transcription) && <div className="image-review-grid">
          {file && <div className="image-proof"><div className="image-proof-toolbar"><strong>原始资料 · {(file.size / 1024 / 1024).toFixed(2)} MB</strong><label>缩放 <input aria-label="原图缩放" type="range" min="1" max="3" step="0.1" value={imageZoom} onChange={(event) => setImageZoom(Number(event.target.value))} /></label><button className="icon-button" disabled={busy} aria-label="移除照片" onClick={() => selectImage(undefined)}><X size={17} /></button></div><div className="image-proof-canvas" onPointerDown={(event) => { if (imageZoom > 1) { event.currentTarget.setPointerCapture(event.pointerId); setImageDragging(true) } }} onPointerMove={(event) => { if (imageDragging) setImagePan((point) => ({ x: point.x + event.movementX, y: point.y + event.movementY })) }} onPointerUp={() => setImageDragging(false)} onPointerCancel={() => setImageDragging(false)}><img src={imageUrl} alt="待识别的学习资料原图" draggable={false} style={{ transform: `translate(${imagePan.x}px, ${imagePan.y}px) scale(${imageZoom})`, cursor: imageZoom > 1 ? imageDragging ? 'grabbing' : 'grab' : 'default' }} /></div></div>}
        {mode === 'image' && transcription && <div className="transcription-panel">
          <div className="transcription-heading"><h3>校对识别文字</h3><span className="count-pill">{segments.length} 段</span></div>
          {!!transcription.warnings.length && <ul className="transcription-warnings">{transcription.warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul>}
          {segments.map((segment, i) => <div className={'transcription-row ' + (segment.uncertain ? 'uncertain' : '')} key={segment.id}>
            <label className="field"><span>{i + 1}. {segment.kind === 'formula' ? '公式（需核对上下标与条件）' : segment.kind === 'diagram_label' ? '图表标签' : segment.kind === 'question' ? '教材题目' : segment.kind === 'knowledge' ? '知识点' : '文字'}</span><select aria-label={'片段 ' + (i + 1) + ' 类型'} value={segment.kind} disabled={busy} onChange={(event) => changeSegments(segments.map((item, j) => j === i ? { ...item, kind: event.target.value as SourceSegment['kind'] } : item))}><option value="text">普通文字</option><option value="knowledge">知识点</option><option value="question">教材题目</option><option value="formula">公式</option><option value="diagram_label">图表标签</option></select><textarea rows={2} disabled={busy} value={segment.text} onChange={(event) => changeSegments(segments.map((item, j) => j === i ? { ...item, text: event.target.value } : item))} /></label>
            <label className="uncertain-confirm"><input type="checkbox" checked={!segment.uncertain} disabled={busy} onChange={(event) => changeSegments(segments.map((item, j) => j === i ? { ...item, uncertain: !event.target.checked } : item))} />{segment.uncertain ? '我已对照原图校对并确认此片段' : '已人工确认'}</label>
          </div>)}
          <label className="field"><span>课程（可选）</span><input value={course} maxLength={100} disabled={busy} onChange={(event) => setCourse(event.target.value)} placeholder="例如：微观经济学" /></label>
          <div className="form-footer">{task === 'extract' ? <><button type="button" className="button secondary" onClick={cancelRemote}>取消提取</button><span role="status">正在提取知识卡…</span></>
            : <button type="button" className="button primary" disabled={!hasCredential || !ai.capability?.text || !canExtract || busy || segments.some((item) => item.uncertain)} onClick={() => void extract()}><Sparkles size={16} /> {job.status === 'failed' ? '重试知识提取' : '从校对文字提取知识卡'}</button>}</div>
          {segments.some((item) => item.uncertain) && <p className="studio-hint">请先修正所有标记为“需要确认”的片段，再提取知识卡。</p>}
          <small className="muted">点击提取会将校对文字发送给 {providerName}。</small>
        </div>}
        </div>}
      </section>

      <section className="panel section-panel studio-edit">
        <SectionHead title="编辑知识结构" />
        {card && draftJob.ai && <p className="studio-hint">知识提取 · {providerNames[draftJob.ai.provider]} · {draftJob.ai.model}</p>}
        {draftJob.ai?.analysis && <div className="learning-analysis"><strong>资料理解 · 仅为 AI 分析</strong><p>学科：{draftJob.ai.analysis.subject || '未识别'} · 章节：{draftJob.ai.analysis.chapter || '未识别'}</p><p>主题：{draftJob.ai.analysis.theme || '未识别'}</p>{draftJob.ai.analysis.relations.map((item, i) => <small key={i}>{item.from} —{item.relation}→ {item.to}</small>)}</div>}
        {card ? <><div className="knowledge-card-actions"><label className="field"><span>当前卡片</span><select value={index} disabled={busy} onChange={(event) => { setIndex(Number(event.target.value)); clearFeedback(); setGeneratedImage(undefined) }}>
          {cards.map((item, i) => <option key={item.id} value={i}>{i + 1} / {cards.length} · {item.title}</option>)}</select></label>
          <button type="button" className="icon-button" aria-label="上移当前卡片" disabled={busy || index === 0} onClick={() => moveCurrentCard(-1)}><ArrowUp size={16} /></button><button type="button" className="icon-button" aria-label="下移当前卡片" disabled={busy || index === cards.length - 1} onClick={() => moveCurrentCard(1)}><ArrowDown size={16} /></button><button type="button" className="icon-button" aria-label="删除当前卡片" disabled={busy || cards.length <= 1} onClick={removeCurrentCard}><Trash2 size={16} /></button></div>
          <VisualFields key={card.id} card={card} onChange={changeCard} disabled={busy} />
          <button type="button" className="button secondary" disabled={busy} onClick={addKnowledgeCard}><Plus size={16} /> 新增知识点卡片</button>
          {draftJob.segments?.length ? <div className="studio-layout-actions">
            <button type="button" className="button secondary" disabled={busy || !hasCredential} onClick={() => void regenerate('concept')}>重新生成此知识点</button>
            <button type="button" className="button secondary" disabled={busy || !hasCredential} onClick={() => void regenerate('card')}>重新生成此卡片</button>
            {task === 'extract' && <button type="button" className="button secondary" onClick={cancelRemote}>取消 AI 请求</button>}
          </div> : null}
          {suggestion?.cardId === card.id && <div className="learning-analysis">
            <strong>重新生成的草稿 · {suggestion.model}</strong>
            {suggestion.cards.map((item) => <p key={item.id}>{item.title} · {item.visual.modules[0]?.content}</p>)}
            <button type="button" className="button secondary" onClick={() => {
              if (saved) setDraftJob((current) => ({ ...current, generationId: newId(), status: 'review' }))
              setIndex(cards.length); setCards([...cards, ...suggestion.cards]); setSaved(false); setGeneratedImage(undefined); setSuggestion(undefined)
            }}>添加为新草稿</button>
            <button type="button" className="button ghost" onClick={() => setSuggestion(undefined)}>关闭草稿</button>
          </div>}
          <button type="button" className="button primary studio-mobile-next" onClick={() => goTo('preview')} disabled={busy}>查看卡片预览</button>
        </> : <p className="studio-hint">{transcription ? '完成转写校对并提取知识卡后，即可编辑结构化内容。' : '导入资料生成草稿后，即可编辑知识内容和复习问答。'}</p>}
      </section>

      <section className="panel section-panel studio-preview">
        <SectionHead title="知识卡片预览" />
        {card ? <>
          <div className="visual-field-pair">
            <label className="field"><span>版式模板</span><select disabled={busy} value={card.visual.template} onChange={(event) => changeCard({ ...card, visual: { ...card.visual, template: event.target.value as Template } })}>{Object.entries(templates).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}</select></label>
            <label className="field"><span>画幅</span><select disabled={busy} value={card.visual.ratio} onChange={(event) => changeCard({ ...card, visual: { ...card.visual, ratio: event.target.value as Ratio } })}>{Object.keys(ratios).map((ratio) => <option key={ratio}>{ratio}</option>)}</select></label>
          </div>
          <div className="studio-layout-actions">
            <button type="button" className="button secondary" disabled={busy} onClick={() => changeCard({ ...card, visual: { ...card.visual, template: chooseTemplate(sourceText || card.title + '\n' + card.body) } })}><Sparkles size={16} /> 自动选版式</button>
            <button type="button" className="button secondary" disabled={busy} onClick={repaginate}><LayoutTemplate size={16} /> 重新排版</button>
          </div>
          {layout && !layout.fits ? <div className="poster-overflow" role="status"><strong>内容超出当前画幅</strong><p>重新排版拆分内容，或选择更长的画幅；知识点、公式和问答字号不会被压缩。</p></div>
            : <div className="poster-frame">{generatedImage ? <img src={generatedImage.url} alt={card.title + ' 高清 PNG 预览'} /> : <VisualPoster card={card} />}</div>}
          <p className="studio-hint">{layout && layout.width * 2} × {layout && layout.height * 2} px · {templates[card.visual.template].description}</p>
          <div className="studio-output-actions">
            <button type="button" className="button secondary" disabled={busy || !layout?.fits} onClick={() => void makeImage()}>{task === 'png' ? '处理中…' : '生成图片'}</button>
            <button type="button" className="button secondary" disabled={busy || !layout?.fits} onClick={() => void makeImage(true)}><Download size={17} /> 导出 PNG</button>
            <button type="button" className="button primary" disabled={busy || saved || cards.some((item) => !visualLayout(item).fits)} onClick={() => void save()}><Save size={17} /> {task === 'save' ? '保存中…' : saved ? '已保存' : cards.length > 1 ? '保存全部 ' + cards.length + ' 张' : '确认并保存知识库'}</button>
          </div>
        </> : <div className="empty-state preview-empty"><Cloud /><h3>等待生成</h3><p>完成文字校对和 AI 提取后，图文知识卡会在这里预览。</p></div>}
      </section>
    </div>
  </>
}

async function persistJob(job: GenerationJob) {
  await repository.saveGeneration(job)
}
function isAbort(reason: unknown) { return reason instanceof Error && reason.name === 'AbortError' }
function errorText(reason: unknown) { return reason instanceof Error ? reason.message : '操作失败，请重试。' }
