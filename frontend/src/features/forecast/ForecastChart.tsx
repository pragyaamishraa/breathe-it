import { useReducedMotion } from 'framer-motion'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'

export type Series = { key: string; name: string }
export type Row = Record<string, string | number | null>

const COLORS = ['#97427a', '#bf7a2c']
const tick = { fontSize: 11, fill: '#5c4033' }
const tooltip = { borderRadius: 16, border: '1px solid #e7e1f1', background: '#fffdf9', color: '#5c4033', fontSize: 12 }

export function ForecastChart({ rows, series, kind }: { rows: Row[]; series: Series[]; kind: 'area' | 'bar' }) {
  const animate = !useReducedMotion()
  const common = (
    <>
      <CartesianGrid vertical={false} stroke="#5c40331a" />
      <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} minTickGap={28} />
      <YAxis tick={tick} tickLine={false} axisLine={false} width={40} />
      <Tooltip contentStyle={tooltip} itemStyle={{ color: '#5c4033' }} labelFormatter={(_, p) => p?.[0]?.payload?.full ?? ''} />
      {series.length > 1 && <Legend formatter={(v) => <span style={{ color: '#5c4033', fontSize: 12 }}>{v}</span>} />}
    </>
  )
  return (
    <div className="h-72 w-full sm:h-96">
      <ResponsiveContainer width="100%" height="100%">
        {kind === 'area' ? (
          <AreaChart data={rows}>
            {common}
            {series.map((s, i) => (
              // gaps stay gaps: missing values are never joined or drawn as zero
              <Area key={s.key} dataKey={s.key} name={s.name} type="monotone" connectNulls={false} stroke={COLORS[i]} strokeWidth={2} fill={COLORS[i]} fillOpacity={0.12} isAnimationActive={animate} />
            ))}
          </AreaChart>
        ) : (
          <BarChart data={rows} barGap={2}>
            {common}
            {series.map((s, i) => (
              <Bar key={s.key} dataKey={s.key} name={s.name} fill={COLORS[i]} radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={animate} />
            ))}
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}
