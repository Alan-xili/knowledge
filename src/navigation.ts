import { BookOpen, ChartNoAxesCombined, House, Layers3, Settings, Sparkles } from 'lucide-react'

export const pages = [
  { id: 'dashboard', title: '学习工作台', short: '工作台', icon: House },
  { id: 'generate', title: 'AI 知识生成', short: '生成', icon: Sparkles },
  { id: 'knowledge', title: '我的知识库', short: '知识库', icon: BookOpen },
  { id: 'review', title: '智能复习', short: '复习', icon: Layers3 },
  { id: 'statistics', title: '学习统计', short: '统计', icon: ChartNoAxesCombined },
  { id: 'settings', title: '系统设置', short: '设置', icon: Settings },
] as const

const aiSettings = { id: 'ai-settings', title: 'AI 模型设置' } as const

export type Page = (typeof pages)[number]['id'] | typeof aiSettings.id | 'account'

export function getPage() {
  if (location.hash === '#/ai-settings') return aiSettings
  if (location.hash === '#/account') return { id: 'account', title: '个人中心' }
  return pages.find(({ id }) => location.hash === `#/${id}`) ?? pages[0]
}
