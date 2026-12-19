import { ArrowUpRight, BookOpen, SearchX } from 'lucide-react'
import type { ReactNode } from 'react'
import type { KnowledgeCard } from '../data/models'

export function SectionHead({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="section-head">
      <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
      {action}
    </div>
  )
}

export function KnowledgeTile({ card, onOpen }: { card: KnowledgeCard & { summary?: string }; onOpen: (id: string) => void }) {
  return (
    <button type="button" className="knowledge-tile panel" onClick={() => onOpen(card.id)}>
      <span className="tile-top"><span className={'icon-tile ' + card.color}><BookOpen size={17} /></span><ArrowUpRight size={17} className="tile-arrow" /></span>
      <span className="tile-course">{card.course}</span>
      <strong>{card.title}</strong>
      <span className="tile-summary">{card.body}</span>
      <span className="tag-list">{card.tags.map((tag) => <span key={tag} className="tag">{tag}</span>)}</span>
    </button>
  )
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="icon-tile lilac"><SearchX size={23} /></span><h3>{title}</h3><p>{description}</p>{action}</div>
}
