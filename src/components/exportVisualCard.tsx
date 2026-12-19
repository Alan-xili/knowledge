import { renderToStaticMarkup } from 'react-dom/server'
import { posterPng } from '../data/posterPng'
import { visualLayout, type VisualCard } from '../data/visualLayout'
import { VisualPoster } from './VisualPoster'

export async function exportVisualCard(card: VisualCard) {
  await document.fonts.ready
  const { width, height, fits } = visualLayout(card)
  if (!fits) throw new Error('当前内容超出画幅。请先重新排版，再生成图片。')
  return posterPng(renderToStaticMarkup(<VisualPoster card={card} />), width, height)
}
