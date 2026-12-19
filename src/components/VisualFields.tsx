import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { newId } from '../data/models'
import type { VisualCard } from '../data/visualLayout'
import type { VisualModule } from '../data/visualTypes'
import katex from 'katex'
import 'katex/dist/katex.min.css'

export function VisualFields({ card, onChange, disabled }: {
  card: VisualCard
  onChange: (card: VisualCard) => void
  disabled: boolean
}) {
  const { visual } = card
  const setModules = (modules: VisualModule[]) => onChange({ ...card, visual: { ...visual, modules } })
  function updateModule(index: number, patch: Partial<VisualModule>) {
    const previous = visual.modules[index].teaching
    if (patch.teaching && previous?.mathChecks) {
      const next = patch.teaching
      next.mathChecks = {
        example: next.originalExercise === previous.originalExercise && next.standardAnswer === previous.standardAnswer ? previous.mathChecks.example : 'review',
        practice: next.practiceQuestion === previous.practiceQuestion && next.practiceAnswer === previous.practiceAnswer ? previous.mathChecks.practice : 'review',
      }
    }
    setModules(visual.modules.map((module, i) => i === index ? { ...module, ...patch } : module))
  }
  function moveModule(index: number, direction: -1 | 1) {
    const modules = [...visual.modules]
    const next = index + direction
    if (!modules[next]) return
    ;[modules[index], modules[next]] = [modules[next], modules[index]]
    setModules(modules)
  }

  return <fieldset className="visual-fields" disabled={disabled}>
    <label className="field"><span>标题</span><input value={card.title} maxLength={120} onChange={(event) => onChange({ ...card, title: event.target.value })} /></label>
    <label className="field"><span>副标题</span><input value={visual.subtitle} maxLength={250} onChange={(event) => onChange({ ...card, visual: { ...visual, subtitle: event.target.value } })} /></label>
    <div className="visual-field-pair">
      <label className="field"><span>课程</span><input value={card.course} maxLength={100} onChange={(event) => onChange({ ...card, course: event.target.value })} /></label>
      <label className="field"><span>标签</span><input key={card.id} defaultValue={card.tags.join('，')} maxLength={400} placeholder="用逗号分隔" onChange={(event) => onChange({ ...card, tags: [...new Set(event.target.value.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean))] })} /></label>
    </div>
    <div className="visual-field-heading"><h3>知识模块</h3><span className="count-pill">{visual.modules.length} 个</span></div>
    {visual.modules.map((module, index) => <section className="visual-module" key={module.id} aria-label={'知识模块 ' + (index + 1)}>
      <div className="visual-module-actions"><strong>模块 {index + 1}</strong><div>
        <button type="button" className="icon-button" aria-label={'上移模块 ' + (index + 1)} disabled={!index} onClick={() => moveModule(index, -1)}><ArrowUp size={16} /></button>
        <button type="button" className="icon-button" aria-label={'下移模块 ' + (index + 1)} disabled={index === visual.modules.length - 1} onClick={() => moveModule(index, 1)}><ArrowDown size={16} /></button>
        <button type="button" className="icon-button" aria-label={'删除模块 ' + (index + 1)} disabled={visual.modules.length < 2} onClick={() => setModules(visual.modules.filter((other) => other.id !== module.id))}><Trash2 size={16} /></button>
      </div></div>
      <label className="field"><span>教学卡片类型</span><select value={module.cardType ?? 'core'} onChange={(event) => updateModule(index, { cardType: event.target.value as NonNullable<VisualModule['cardType']> })}><option value="core">核心知识卡</option><option value="formula">公式速记卡</option><option value="example">例题解析卡</option><option value="steps">解题步骤卡</option><option value="pitfall">易错点卡</option><option value="extension">知识拓展卡</option><option value="practice">举一反三练习卡</option></select></label>
      <label className="field"><span>模块标题</span><input value={module.title} maxLength={120} onChange={(event) => updateModule(index, { title: event.target.value })} /></label>
      <label className="field"><span>核心内容</span><textarea rows={3} value={module.content} maxLength={12000} onChange={(event) => updateModule(index, { content: event.target.value })} /></label>
      <label className="field"><span>解释说明</span><textarea rows={2} value={module.explanation} maxLength={2000} onChange={(event) => updateModule(index, { explanation: event.target.value })} /></label>
      <label className="field"><span>关键术语</span><input defaultValue={module.terms.join('，')} maxLength={400} placeholder="用逗号分隔" onChange={(event) => updateModule(index, { terms: event.target.value.split(/[,，、]/).map((term) => term.trim()).filter(Boolean) })} /></label>
      <label className="field"><span>公式（每行一条）</span><textarea rows={2} value={(module.formulas ?? []).map((item) => item.text).join('\n')} onChange={(event) => {
        const lines = event.target.value.split(/\r?\n/).filter(Boolean)
        updateModule(index, { formulas: lines.map((text, i) => ({ text, latex: module.formulas?.[i]?.latex ?? text, symbols: module.formulas?.[i]?.symbols ?? [], segmentId: module.formulas?.[i]?.segmentId ?? module.evidence?.[0]?.segmentId ?? '' })) })
      }} /></label>
      {module.formulas?.map((formula, i) => <div key={i}>
        <label className="field"><span>公式 {i + 1} · LaTeX</span><input value={formula.latex} onChange={(event) => updateModule(index, { formulas: module.formulas?.map((item, j) => i === j ? { ...item, latex: event.target.value } : item) })} /></label>
        <div className="formula-preview" dangerouslySetInnerHTML={{ __html: katex.renderToString((formula.latex || formula.text).replace(/^\$\$?|\$\$?$/g, ''), { throwOnError: false, strict: 'ignore', output: 'html' }) }} />
      </div>)}
      {!!module.formulas?.length && <label className="field"><span>公式符号说明</span><textarea rows={2} value={module.formulas.map((item) => item.symbols.join('；')).join('\n')} onChange={(event) => {
        const rows = event.target.value.split(/\r?\n/)
        updateModule(index, { formulas: module.formulas?.map((item, i) => ({ ...item, symbols: (rows[i] ?? '').split(/[；;]/).map((part) => part.trim()).filter(Boolean) })) })
      }} /></label>}
      <label className="field"><span>案例（每行一条）</span><textarea rows={2} value={(module.examples ?? []).map((item) => item.text).join('\n')} onChange={(event) => updateModule(index, {
        examples: event.target.value.split(/\r?\n/).filter(Boolean).map((text, i) => ({ text, segmentId: module.examples?.[i]?.segmentId ?? module.evidence?.[0]?.segmentId ?? '' })),
      })} /></label>
      <label className="field"><span>易错点（每行一条）</span><textarea rows={2} value={(module.commonMistakes ?? []).join('\n')} onChange={(event) => updateModule(index, { commonMistakes: event.target.value.split(/\r?\n/).filter(Boolean) })} /></label>
      <label className="field"><span>复习问题</span><textarea rows={2} value={module.question ?? ''} onChange={(event) => updateModule(index, { question: event.target.value })} /></label>
      <label className="field"><span>标准答案</span><textarea rows={3} value={module.answer ?? ''} onChange={(event) => updateModule(index, { answer: event.target.value })} /></label>
      {module.teaching && <div className="teaching-details">
        {module.teaching.mathChecks && (module.teaching.originalExercise || module.teaching.practiceQuestion) && <p className="studio-hint">
          {([['例题', 'example', module.teaching.originalExercise], ['练习', 'practice', module.teaching.practiceQuestion]] as const).filter(([, , prompt]) => prompt).map(([label, key]) =>
            <span key={key}>{label} · {{ verified: '简单算术已核对', mismatch: '计算结果不一致，请修改答案', review: '请人工核对答案' }[module.teaching!.mathChecks![key]]}。 </span>
          )}
        </p>}
        <label className="field"><span>适用条件</span><textarea rows={2} value={module.teaching.conditions.join('\n')} onChange={(event) => updateModule(index, { teaching: { ...module.teaching!, conditions: event.target.value.split(/\r?\n/).filter(Boolean) } })} /></label>
        <label className="field"><span>原始例题（教材）</span><textarea rows={3} value={module.teaching.originalExercise} onChange={(event) => updateModule(index, { teaching: { ...module.teaching!, originalExercise: event.target.value } })} /></label>
        <label className="field"><span>例题标准答案</span><textarea rows={2} value={module.teaching.standardAnswer} onChange={(event) => updateModule(index, { teaching: { ...module.teaching!, standardAnswer: event.target.value } })} /></label>
        <label className="field"><span>解题思路</span><textarea rows={2} value={module.teaching.reasoning} onChange={(event) => updateModule(index, { teaching: { ...module.teaching!, reasoning: event.target.value } })} /></label>
        <label className="field"><span>详细步骤（每行一步）</span><textarea rows={3} value={module.teaching.solutionSteps.join('\n')} onChange={(event) => updateModule(index, { teaching: { ...module.teaching!, solutionSteps: event.target.value.split(/\r?\n/).filter(Boolean) } })} /></label>
        <label className="field"><span>知识拓展 · AI 补充</span><textarea rows={2} value={module.teaching.extension} onChange={(event) => updateModule(index, { teaching: { ...module.teaching!, extension: event.target.value } })} /></label>
        <label className="field"><span>举一反三练习题 {module.teaching.practiceIsAiExtension ? '· AI 拓展' : ''}</span><textarea rows={2} value={module.teaching.practiceQuestion} onChange={(event) => updateModule(index, { teaching: { ...module.teaching!, practiceQuestion: event.target.value } })} /></label>
        <label className="field"><span>练习答案与解析</span><textarea rows={3} value={[module.teaching.practiceAnswer, module.teaching.practiceExplanation].filter(Boolean).join('\n')} onChange={(event) => { const [practiceAnswer, ...rest] = event.target.value.split(/\r?\n/); updateModule(index, { teaching: { ...module.teaching!, practiceAnswer, practiceExplanation: rest.join('\n') } }) }} /></label>
      </div>}
      {!!module.evidence?.length && <div className="source-evidence"><strong>原文依据（可校对摘录）</strong>{module.evidence.map((item, i) => <label key={item.segmentId + i} className="field"><span>来源 {i + 1} · {item.segmentId}</span><textarea rows={2} value={item.quote} onChange={(event) => updateModule(index, { evidence: module.evidence?.map((evidence, j) => j === i ? { ...evidence, quote: event.target.value } : evidence) })} /></label>)}</div>}
    </section>)}
    <button type="button" className="button secondary" onClick={() => setModules([...visual.modules, { id: newId(), title: '要点 ' + (visual.modules.length + 1), content: '', explanation: '', terms: [] }])}><Plus size={17} /> 添加模块</button>
    <label className="field"><span>总结</span><textarea rows={2} value={visual.summary} maxLength={2000} onChange={(event) => onChange({ ...card, visual: { ...visual, summary: event.target.value } })} /></label>
    <label className="field"><span>记忆提示</span><textarea rows={2} value={card.tip} maxLength={1000} onChange={(event) => onChange({ ...card, tip: event.target.value })} /></label>
  </fieldset>
}
