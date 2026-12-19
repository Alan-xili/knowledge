import { mathjax } from 'mathjax-full/js/mathjax.js'
import { TeX } from 'mathjax-full/js/input/tex.js'
import 'mathjax-full/js/input/tex/ams/AmsConfiguration.js'
import { SVG } from 'mathjax-full/js/output/svg.js'
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js'
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js'

const adaptor = liteAdaptor()
RegisterHTMLHandler(adaptor)
const renderer = mathjax.document('', {
  InputJax: new TeX({ packages: ['base', 'ams'], maxBuffer: 4096 }),
  OutputJax: new SVG({ fontCache: 'none' }),
})
type Graphic = { uri: string; width: number; height: number }
const cache = new Map<string, Graphic>()

export function formulaGraphic(latex: string): Graphic | undefined {
  const cached = cache.get(latex)
  if (cached) return cached
  if (!latex.trim() || latex.length > 1000) return
  try {
    const svg = adaptor.tags(renderer.convert(latex.replace(/^\$\$?|\$\$?$/g, ''), { display: true }), 'svg')[0]
    const viewBox = adaptor.getAttribute(svg, 'viewBox').split(/\s+/).map(Number)
    if (!(viewBox[2] > 0 && viewBox[3] > 0)) return
    const markup = adaptor.outerHTML(svg)
    if (markup.includes('data-mml-node="merror"')) return
    const graphic = { uri: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup), width: viewBox[2] * 0.024, height: viewBox[3] * 0.024 }
    if (cache.size >= 150) cache.delete(cache.keys().next().value!)
    cache.set(latex, graphic)
    return graphic
  } catch { return undefined }
}
