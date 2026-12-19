import { lazy, Suspense } from 'react'
import { Cloud } from '../components/Cloud'
import { SectionHead } from '../components/Shared'
import { activityForWeek, summarize } from '../data/analytics'
import type { KnowledgeCard, ReviewRecord } from '../data/models'
const TrendChart = lazy(() => import('../components/TrendChart'))

export function Statistics({ cards, reviews }: { cards: KnowledgeCard[]; reviews: ReviewRecord[] }) {
  const stats = summarize(cards, reviews)
  const activity = activityForWeek(cards, reviews)
  return <>
    <div className="page-heading"><h1>学习统计</h1><p>根据当前浏览器保存的知识卡和复习记录计算。</p></div>
    <div className="statistics-grid">
      <section className="panel section-panel"><SectionHead title="累计复习次数" description="每次复习单独记录" /><strong className="big-value">{stats.reviews}</strong></section>
      <section className="panel section-panel"><SectionHead title="复习正确率" description="将“已掌握”作为正确反馈" /><strong className="big-value">{stats.accuracy}%</strong><progress className="progress blue-bar" aria-label="复习正确率" max="100" value={stats.accuracy} /></section>
      <section className="panel section-panel"><SectionHead title="知识掌握率" description="已掌握卡片 / 当前卡片" /><strong className="big-value">{stats.mastery}%</strong><progress className="progress" aria-label="知识掌握率" max="100" value={stats.mastery} /></section>
      <section className="panel section-panel"><SectionHead title="累计学习天数" description="至少完成一次复习的日期数" /><strong className="big-value">{stats.days}</strong></section>
    </div>
    <section className="panel section-panel statistics-chart"><SectionHead title="最近七天" description="本机新增知识卡与复习次数" /><div className="chart-legend"><span><i /> 新增知识卡</span><span><i /> 完成复习</span></div>{cards.length || reviews.length ? <Suspense fallback={<div className="chart chart-loading" role="status">正在加载学习趋势…</div>}><TrendChart data={activity} /></Suspense> : <div className="empty-state"><Cloud small /><h3>还没有可统计的数据</h3><p>新增知识卡或完成复习后，趋势图会自动更新。</p></div>}</section>
  </>
}
