import { ArrowDownRight, ArrowRight, BookOpen, CalendarDays, Percent, RotateCcw, Sparkles } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Cloud } from '../components/Cloud'
import { KnowledgeTile, SectionHead } from '../components/Shared'
import { activityForWeek, summarize } from '../data/analytics'
import type { KnowledgeCard, ReviewRecord } from '../data/models'

const TrendChart = lazy(() => import('../components/TrendChart'))
export function Dashboard({ cards, reviews, onOpen }: { cards: KnowledgeCard[]; reviews: ReviewRecord[]; onOpen: (id: string) => void }) {
  const summary = summarize(cards, reviews)
  const metrics = [
    { label: '知识卡总数', value: summary.cards, unit: '张', icon: BookOpen, color: 'mint' },
    { label: '累计学习天数', value: summary.days, unit: '天', icon: CalendarDays, color: 'blue' },
    { label: '今日复习数量', value: summary.todayReviews, unit: '次', icon: RotateCcw, color: 'lilac' },
    { label: '知识掌握率', value: summary.mastery, unit: '%', icon: Percent, color: 'peach' },
  ]
  const courses = [...new Set(cards.map((card) => card.course))]
  const activity = activityForWeek(cards, reviews)
  return <>
    <section className="welcome"><div className="welcome-copy"><span className="welcome-label"><Sparkles size={13} /> 知忆 AI 学习空间</span><h1>今天也来学一点<span>。</span></h1><p>知识卡、复习进度和统计都保存在本机浏览器。</p><a className="button primary" href="#/generate"><Sparkles size={17} /> 生成知识卡 <ArrowRight size={16} /></a></div><div className="welcome-art"><Cloud /></div></section>
    <section className="metrics" aria-label="学习概览">{metrics.map(({ label, value, unit, icon: Icon, color }) => <div className="metric panel" key={label}><span className={'icon-tile ' + color}><Icon size={19} /></span><div><span className="metric-label">{label}</span><div className="metric-value">{value}<small>{unit}</small></div></div></div>)}</section>
    <div className="dashboard-grid"><section className="panel section-panel"><SectionHead title="学习趋势" description="本机最近 7 天的新增卡片和复习记录" action={<a className="text-link" href="#/statistics">看统计 <ArrowDownRight size={15} /></a>} /><div className="chart-legend"><span><i /> 新增知识卡</span><span><i /> 完成复习</span></div>
      {cards.length || reviews.length ? <Suspense fallback={<div className="chart chart-loading" role="status">正在加载学习趋势…</div>}><TrendChart data={activity} /></Suspense> : <div className="empty-state"><Cloud small /><h3>还没有学习记录</h3><p>新增知识卡或完成复习后，这里会显示趋势。</p></div>}
    </section><section className="panel section-panel tasks"><SectionHead title="课程概览" action={<span className="count-pill">{summary.todayReviews} 次今日复习</span>} />{courses.length ? <div className="task-list">{courses.slice(0, 4).map((course) => <a key={course} href="#/knowledge" className="task-row"><span className="icon-tile mint"><BookOpen size={17} /></span><span><strong>{course}</strong><small>{cards.filter((card) => card.course === course).length} 张知识卡</small></span><span className="task-count">{reviews.filter((record) => cards.find((card) => card.id === record.cardId)?.course === course).length} 次复习</span></a>)}</div> : <div className="empty-state"><p>新增知识卡后会显示课程概览。</p></div>}<a href="#/review" className="button secondary">开始复习 <ArrowRight size={16} /></a></section></div>
    <section className="recent"><SectionHead title="最近更新的知识卡" action={<a href="#/knowledge" className="text-link">查看知识库 <ArrowRight size={15} /></a>} />{cards.length ? <div className="tile-grid">{cards.slice(0, 3).map((card) => <KnowledgeTile key={card.id} card={card} onOpen={onOpen} />)}</div> : <div className="panel"><div className="empty-state"><Cloud small /><h3>还没有知识卡</h3><p>从文本生成草稿，检查后确认保存。</p><a className="button primary" href="#/generate">创建第一张卡片</a></div></div>}</section>
  </>
}
