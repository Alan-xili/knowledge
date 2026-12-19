import { Database, Info, KeyRound } from 'lucide-react'
import { SectionHead } from '../components/Shared'
import { providerNames } from '../data/aiClient'
import { useAiSession } from '../data/aiSession'

export function Settings() {
  const ai = useAiSession()
  return <>
    <div className="page-heading"><h1>系统设置</h1><p>管理 AI 模型，查看本机数据与应用信息。</p></div>
    <div className="page-columns">
      <section className="panel section-panel">
        <SectionHead title="AI 配置" action={<span className="icon-tile lilac"><KeyRound size={19} /></span>} />
        <p>{providerNames[ai.provider]} · {ai.model}</p>
        <a className="button primary" href="#/ai-settings">AI 模型设置</a>
      </section>
      <div className="settings-stack">
        <section className="panel section-panel"><SectionHead title="数据管理" action={<span className="icon-tile mint"><Database size={19} /></span>} />
          <details className="data-details"><summary>本地数据与备份</summary><p>当前知识卡、课程、标签、复习历史、生成记录和图片保存在此浏览器的 IndexedDB。清除网站数据会删除这些本机记录。原始照片只在当前会话内处理，不会写入 IndexedDB。备份与恢复将在后续版本提供。</p></details>
        </section>
        <section className="panel section-panel"><SectionHead title="应用信息" action={<span className="icon-tile blue"><Info size={19} /></span>} /><h3>知忆 AI <span className="tag">v0.2.0</span></h3><p className="muted">ZHIYI AI · 本机学习版</p></section>
      </div>
    </div>
  </>
}
