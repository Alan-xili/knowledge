import { providerNames, type ProviderId } from '../data/aiClient'
import { useAiSession } from '../data/aiSession'

export function AiModelPicker({ disabled = false }: { disabled?: boolean }) {
  const ai = useAiSession()
  return <div className="visual-field-pair">
    <label className="field"><span>服务商</span>
      <select aria-label="服务商" value={ai.provider} onChange={(event) => ai.setProvider(event.target.value as ProviderId)} disabled={disabled}>
        {Object.entries(providerNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
    {ai.provider === 'openai' && ai.openAiMode === 'compatible'
      ? <label className="field"><span>中转站模型（可从列表选择或手动输入）</span>
        <input aria-label="模型" list="compat-model-options" value={ai.model} disabled={disabled}
          onChange={(event) => ai.selectModel(event.target.value)} placeholder="先获取列表，或输入控制台中的模型名称" />
        <datalist id="compat-model-options">{ai.modelsFetched.map((id) => <option key={id} value={id} />)}</datalist>
      </label>
      : <label className="field"><span>模型</span>
        <select aria-label="模型" value={ai.model} disabled={disabled || !ai.catalog} onChange={(event) => ai.selectModel(event.target.value)}>
          {ai.catalog?.[ai.provider].models.map(({ id }) => <option key={id} value={id}>{id}</option>) ?? <option value={ai.model}>{ai.model}</option>}
        </select>
      </label>}
  </div>
}
