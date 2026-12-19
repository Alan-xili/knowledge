import { Cloud } from './Cloud'
import { posterFont, visualLayout, type TextBlock, type VisualCard } from '../data/visualLayout'
import { templates } from '../data/visualTypes'

const palettes = {
  journal: { paper: '#fbf4e7', ink: '#3d3429', accent: '#986844', colors: ['#fffaf0', '#f6e7d1', '#e9eddf', '#f1e4e0', '#e6e8f2'] },
  grid: { paper: '#f3f7f0', ink: '#253e35', accent: '#426a56', colors: ['#dceee2', '#e6e4f5', '#f8e7dc', '#dcecf4'] },
  flow: { paper: '#eef5f7', ink: '#283e50', accent: '#3e6481', colors: ['#fcfefe', '#e2edf5'] },
  compare: { paper: '#f5f1fa', ink: '#362c47', accent: '#72538b', colors: ['#eadff4', '#e1efea'] },
}
const teachingFills = {
  definition: '#f6ebd8', explanation: '#edf2f7', formula: '#eae1f4',
  example: '#e7f0e7', warning: '#f6e3dd', practice: '#e2edf3', source: '#f4f0e9',
}

function Lines({ block, x, y, fill }: { block: TextBlock; x: number; y: number; fill?: string }) {
  if (block.graphic) return <image href={block.graphic.uri} x={x} y={y + 6} width={block.graphic.width} height={block.graphic.height} />
  return <text fontSize={block.size} fontWeight={block.bold ? 700 : 400} fill={fill} xmlSpace="preserve">
    {block.lines.map((line, i) => <tspan x={x} y={y + block.size + i * block.leading} key={i}>{line}</tspan>)}
  </text>
}

export function VisualPoster({ card }: { card: VisualCard }) {
  const { template } = card.visual
  const { width, height, badges, title, subtitle, headerBottom, cells, summary, tip, footerY, footerHeight } = visualLayout(card)
  const { paper, ink, accent, colors } = palettes[template]
  const count = cells.length
  return <svg data-poster="" viewBox={'0 0 ' + width + ' ' + height} width={width} height={height} role="img"
    aria-label={card.title + ' · ' + templates[template].label} xmlns="http://www.w3.org/2000/svg" fontFamily={posterFont} fill={ink}>
    <title>{card.title}</title>
    <desc>{card.body}</desc>
    <rect width={width} height={height} fill={paper} />
    <rect x="15" y="15" width={width - 30} height={height - 30} rx="23" fill="none" stroke={accent} strokeOpacity=".34" strokeDasharray={template === 'journal' ? '5 7' : undefined} />
    <path d="M40 43h28" stroke={accent} strokeWidth="3" strokeLinecap="round" />
    <text x="79" y="49" fontSize="17" fontWeight="700" fill={accent}>{templates[template].label}</text>
    <g transform="translate(599 46) scale(.48)" aria-hidden="true"><svg width="158" height="128"><Cloud small /></svg></g>
    <Lines block={badges} x={40} y={64} fill={accent} />
    <Lines block={title} x={40} y={66 + badges.height} />
    <Lines block={subtitle} x={41} y={68 + badges.height + title.height} fill={accent} />
    <path d={'M40 ' + (headerBottom + 12) + 'H680'} stroke={accent} strokeOpacity=".28" />

    {template === 'flow' && count > 1 && <path d={'M65 ' + (cells[0].y + 34) + 'V' + (cells[count - 1].y + 34)} stroke={accent} strokeWidth="2.5" />}
    {cells.map((cell, index) => {
      const { x, y, width: w, height: h, blocks, textOffset } = cell
      let textY = y + 11
      const next = cells[index + 1]
      const paired = next && next.y === y
      const stepY = y + 34
      return <g key={card.visual.modules[index].id}>
        {template === 'flow' && <>
          {next && <path d={'M59 ' + (stepY + (next.y - y) / 2 - 4) + 'l6 7 6-7'} stroke={accent} strokeWidth="2.5" fill="none" strokeLinecap="round" />}
          <circle cx="65" cy={stepY} r="19" fill={accent} />
          <text x="65" y={stepY + 6} textAnchor="middle" fill="#fff" fontSize="18" fontWeight="700">{index + 1}</text>
          {(index === 0 || index === count - 1) && <text x="43" y={stepY + 5} fontSize="12" textAnchor="end" fill={accent}>{count === 1 ? '节点' : index === 0 ? '起点' : '终点'}</text>}
        </>}
        <rect x={x} y={y + 3} width={w} height={h} rx={template === 'journal' ? 10 : 17} fill={accent} opacity=".12" />
        <rect x={x} y={y} width={w} height={h} rx={template === 'journal' ? 10 : 17} fill={colors[index % colors.length]} stroke={accent} strokeOpacity=".24" />
        {template === 'journal' && <>
          <path d={'M' + (x + 50) + ' ' + (y + 10) + 'v' + (h - 20)} stroke={accent} strokeOpacity=".35" strokeDasharray="3 4" />
          <text x={x + 25} y={y + 30} textAnchor="middle" fill={accent} fontWeight="700" fontSize="18">{String(index + 1).padStart(2, '0')}</text>
          {next && <path d={'M' + (x + 24) + ' ' + (y + h + 4) + 'v9m-4-4 4 4 4-4'} fill="none" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />}
        </>}
        {template === 'grid' && <path d={'M' + (x + 19) + ' ' + (y + h - 9) + 'h16'} stroke={accent} strokeOpacity=".6" strokeWidth="2.5" strokeLinecap="round" />}
        {paired && (template === 'compare' ?
          <text x={x + w + 17} y={y + h / 2 + 5} fontSize="14" textAnchor="middle" fontWeight="700" fill={accent}>对照</text> :
          <path d={'M' + (x + w + 6) + ' ' + (y + h / 2) + 'h20m-5-5 5 5-5 5'} stroke={accent} strokeWidth="1.7" fill="none" strokeLinecap="round" />)}
        {blocks.map((item, i) => {
          const node = <g key={i}>
            {card.conceptId && item.kind && <rect x={x + textOffset - 6} y={textY - 1} width={w - textOffset - 5} height={item.height + 2} rx="5" fill={teachingFills[item.kind]} />}
            <Lines block={item} x={x + textOffset} y={textY} fill={i === 0 ? accent : undefined} />
          </g>
          textY += item.height + 4
          return node
        })}
      </g>
    })}
    {footerHeight > 0 && <g>
      <rect x="40" y={footerY} width="640" height={footerHeight + 19} rx="14" fill="#fffdf8" fillOpacity=".83" stroke={accent} strokeOpacity=".25" />
      {summary.height > 0 && <><text x="60" y={footerY + 25} fontSize="16" fontWeight="700" fill={accent}>{template === 'compare' ? '异同与总结' : '总结'}</text><Lines block={summary} x={60} y={footerY + 33} /></>}
      {tip.height > 0 && <><text x="60" y={footerY + (summary.height ? summary.height + 27 : 0) + 25} fontSize="16" fontWeight="700" fill={accent}>记忆提示</text><Lines block={tip} x={60} y={footerY + (summary.height ? summary.height + 27 : 0) + 33} /></>}
    </g>}
    <path d={'M40 ' + (height - 47) + 'H680'} stroke={accent} strokeOpacity=".25" />
    <text x="41" y={height - 29} fontSize="14" fontWeight="700" fill={accent}>知忆 AI · ZHIYI AI</text>
  </svg>
}
