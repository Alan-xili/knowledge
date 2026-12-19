import { useId } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ActivityPoint } from '../data/analytics'

export default function TrendChart({ data }: { data: ActivityPoint[] }) {
  const fill = useId()
  return (
    <div className="chart" role="img" aria-label="演示学习趋势，周一至周日知识卡 8、13、10、18、15、22、20 张，复习 4、8、6、11、9、14、12 张">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height: 210 }}>
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 3 }} accessibilityLayer={false}>
          <defs><linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#72b79c" stopOpacity={0.27} /><stop offset="100%" stopColor="#72b79c" stopOpacity={0.025} />
          </linearGradient></defs>
          <CartesianGrid vertical={false} stroke="#eceee8" strokeDasharray="4 4" />
          <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={10} tick={{ fill: '#626c64', fontSize: 11 }} />
          <YAxis width={30} tickLine={false} axisLine={false} tick={{ fill: '#626c64', fontSize: 11 }} ticks={[0, 6, 12, 18, 24]} domain={[0, 24]} />
          <Tooltip cursor={{ stroke: '#c5d1c9' }} contentStyle={{ borderRadius: 12, borderColor: '#e4e9e2', fontSize: 12 }} />
          <Area type="monotone" dataKey="cards" name="知识卡" stroke="#4f9c7f" strokeWidth={2.5} fill={'url(#' + fill + ')'} isAnimationActive={false} />
          <Area type="monotone" dataKey="reviews" name="完成复习" stroke="#9e88cd" strokeWidth={2.3} strokeDasharray="5 3" fill="none" isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
