/**
 * Charts built on Arc UI's LineChart (animated, keyboard and screen-reader
 * friendly with a data table). Values are in minor units; `fmt` formats them.
 */
import { LineChart } from '~/components/arc/line-chart/line-chart'
import { messages } from '~/components/messages'
import { Tooltip, cx } from '~/components/ui'
import { common, useFormat, useT } from '~/i18n'
import type { LineChartSeries } from '~/components/arc/line-chart/line-chart'

export const CHART = {
  income: '#0a7a5a',
  expense: '#f5b53d',
  contributed: '#7fb5a2',
  value: '#0a7a5a',
}

type Fmt = (n: number, opts?: { compact?: boolean }) => string

export function TrendChart({
  data,
  fmt,
  height = 220,
}: {
  data: Array<{ month: string; income: number; expense: number }>
  fmt: Fmt
  height?: number
}) {
  const t = useT(messages).charts
  const c = useT(common)
  const f = useFormat()
  const series: Array<LineChartSeries> = [
    { key: 'income', label: c.incomes, color: CHART.income, area: true },
    { key: 'expense', label: c.expenses, color: CHART.expense, area: false },
  ]
  return (
    <LineChart
      label={t.incomeAndExpenses(data.length)}
      categoryLabel={t.month}
      height={height}
      series={series}
      data={data.map((d) => ({
        key: d.month,
        label: f.monthLabel(d.month),
        axisLabel: f.shortMonth(d.month),
        values: { income: d.income, expense: d.expense },
      }))}
      formatValue={(v) => fmt(v)}
      formatTick={(v) => fmt(v, { compact: true })}
    />
  )
}

/** Gridlines at a clean step of 1, 2, 3 or 5, four rows at most. */
function niceScale(max: number) {
  const safe = Math.max(max, 1)
  const magnitude = 10 ** Math.floor(Math.log10(safe / 4))
  for (const factor of [1, 2, 3, 5, 10]) {
    const step = factor * magnitude
    const rows = Math.ceil(safe / step)
    if (rows <= 4)
      return {
        top: rows * step,
        ticks: Array.from({ length: rows + 1 }, (_, i) => i * step),
      }
  }
  return { top: safe, ticks: [0, safe] }
}

/**
 * Income next to expense for each month. Bars read correctly even when only
 * one or two months have activity, where a line would spike out of nowhere.
 */
export function MonthlyBars({
  data,
  fmt,
  height = 200,
}: {
  data: Array<{ month: string; income: number; expense: number }>
  fmt: Fmt
  height?: number
}) {
  const t = useT(messages).charts
  const c = useT(common)
  const f = useFormat()
  const { top, ticks } = niceScale(
    Math.max(...data.flatMap((d) => [d.income, d.expense])),
  )
  const pct = (v: number) => `${(v / top) * 100}%`
  const last = data.length - 1
  return (
    <figure>
      <figcaption className="sr-only">
        {t.incomeAndExpenses(data.length)}
      </figcaption>
      <ul className="flex gap-5 text-[14px] text-ink-soft" aria-hidden>
        <li className="flex items-center gap-2">
          <span
            className="size-2.5 rounded-[3px]"
            style={{ background: CHART.income }}
          />
          {c.incomes}
        </li>
        <li className="flex items-center gap-2">
          <span
            className="size-2.5 rounded-[3px]"
            style={{ background: CHART.expense }}
          />
          {c.expenses}
        </li>
      </ul>

      <div className="relative mt-5 pr-14" style={{ height }}>
        {ticks.map((tick) => (
          <div
            key={tick}
            className="absolute inset-x-0 border-t border-line"
            style={{ bottom: pct(tick) }}
            aria-hidden
          >
            <span className="num absolute right-0 -translate-y-1/2 text-[12px] text-muted">
              {fmt(tick, { compact: true })}
            </span>
          </div>
        ))}
        <ol className="relative flex h-full">
          {data.map((d) => (
            <li key={d.month} className="h-full flex-1">
              <Tooltip
                content={
                  <span className="num">
                    {f.monthLabel(d.month)}
                    <br />
                    {c.incomes} {fmt(d.income)}
                    <br />
                    {c.expenses} {fmt(d.expense)}
                  </span>
                }
              >
                <button
                  type="button"
                  aria-label={t.monthBar(
                    f.monthLabel(d.month),
                    fmt(d.income),
                    fmt(d.expense),
                  )}
                  className="group flex h-full w-full items-end justify-center gap-1 rounded-lg focus-visible:outline-2"
                >
                  {(['income', 'expense'] as const).map((k) => (
                    <span
                      key={k}
                      className="w-[min(18px,32%)] rounded-t-[5px] transition-[height,opacity] duration-300 group-hover:opacity-80 motion-reduce:transition-none"
                      style={{
                        height: d[k] > 0 ? `max(2px, ${pct(d[k])})` : 0,
                        background: CHART[k],
                      }}
                    />
                  ))}
                </button>
              </Tooltip>
            </li>
          ))}
        </ol>
      </div>
      <ol className="mt-2 flex pr-14" aria-hidden>
        {data.map((d, i) => (
          <li
            key={d.month}
            className={cx(
              'flex-1 text-center text-[12px] capitalize',
              i === last ? 'font-semibold text-ink' : 'text-muted',
            )}
          >
            {f.shortMonth(d.month)}
          </li>
        ))}
      </ol>
    </figure>
  )
}

export function ProjectionChart({
  data,
  fmt,
  compare,
  height = 260,
}: {
  data: Array<{ year: number; contributed: number; value: number }>
  compare?: { name: string; data: Array<{ year: number; value: number }> }
  fmt: Fmt
  height?: number
}) {
  const t = useT(messages).charts
  const series: Array<LineChartSeries> = [
    { key: 'value', label: t.projectedValue, color: CHART.value, area: true },
    {
      key: 'contributed',
      label: t.contributed,
      color: CHART.contributed,
      area: true,
    },
    ...(compare
      ? [
          {
            key: 'compare',
            label: compare.name,
            color: CHART.expense,
            dashed: true,
            area: false,
          },
        ]
      : []),
  ]
  return (
    <LineChart
      label={t.projectionLabel}
      categoryLabel={t.year}
      height={height}
      series={series}
      curve="smooth"
      data={data.map((d) => ({
        key: String(d.year),
        label: t.yearN(d.year),
        axisLabel: t.yearAxis(d.year),
        values: {
          value: d.value,
          contributed: d.contributed,
          ...(compare
            ? { compare: compare.data.find((c) => c.year === d.year)?.value }
            : {}),
        },
      }))}
      formatValue={(v) => fmt(v)}
      formatTick={(v) => fmt(v, { compact: true })}
    />
  )
}
