import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Engine as EngineFacts, Fill, Limit } from '../../types'
import { contextColor, contextFill, type Thresholds } from './meters/context'
import { money, sessionCost, short } from './meters/stats'
import { labelOf, readLimits, standing, until, usageColor } from './meters/usage'
import { formatModel } from '../transcript/opencode'
import type { Span } from '../panel/statusline'
import type { Theme } from '../look/theme'

/**
 * The bar under the prompt, in the status line's place: the model and its effort, the context
 * window, the cost and the subscription's windows. The person's status line command still runs; only
 * its text is not drawn. The model and the compaction threshold are read on the panel's timer, and
 * written only when they changed.
 */
const facts = atom({ plugin: 'quick-look', key: 'engine' } as const, { model: '', effort: '', compactAt: null } as EngineFacts)

export type BarData = {
  model: string
  effort: string
  fill: Fill
  /** The tokens at which the conversation is compacted by itself; null when that is off or not known. */
  compactAt: number | null
  usd: number | null
  limits: readonly Limit[]
  now: number
}

const CELLS = 8

/** What the bar gives up as the row narrows, one more thing at each step. */
const STEPS = ['reset', 'compact', 'meters', 'cost', 'week'] as const

/** A token count as the bar writes it: "120k", "1M". */
const compact = (n: number) => short(n).replace('.0', '')

const widthOf = (spans: readonly Span[]) => spans.reduce((sum, span) => sum + [...span.text].length, 0)

/** The bar as styled spans, with as much as `columns` holds. */
export const barSpans = (data: BarData, columns: number, { warnAt, dangerAt }: Thresholds, theme: Theme): Span[] => {
  const quiet = (text: string): Span => ({ text, color: theme.muted })

  const meter = (percent: number, color: string): Span[] => {
    const filled = Math.round((Math.min(Math.max(percent, 0), 100) / 100) * CELLS)

    return [
      ...(filled > 0 ? [{ text: '▰'.repeat(filled), color }] : []),
      ...(filled < CELLS ? [{ text: '▱'.repeat(CELLS - filled), color: theme.toolBar }] : []),
      { text: ' ' },
    ]
  }

  const build = (dropped: ReadonlySet<string>): Span[] => {
    const parts: Span[][] = []

    if (data.model) {
      parts.push([
        { text: data.model, bold: true },
        ...(data.effort ? [quiet(' · '), { text: data.effort, color: 'suggestion' }] : []),
      ])
    }

    if (data.fill) {
      const { value, isEstimate, tokens, window } = data.fill
      const left = data.compactAt === null || tokens === undefined ? null : data.compactAt - tokens
      parts.push([
        quiet('ctx '),
        ...(dropped.has('meters') ? [] : meter(value, contextColor(value, warnAt, dangerAt, theme))),
        { text: `${isEstimate ? '~' : ''}${Math.round(value)}%` },
        ...(tokens === undefined || window === undefined || dropped.has('meters') ? [] : [quiet(` · ${compact(tokens)}/${compact(window)}`)]),
        ...(left === null || dropped.has('compact') ? [] : [quiet(left > 0 ? ` (${short(left)} to compact)` : ' (compacts next)')]),
      ])
    }

    if (data.usd !== null && !dropped.has('cost')) parts.push([{ text: `≈ ${money(data.usd)}` }])

    const limits = dropped.has('week') ? data.limits.slice(0, 1) : data.limits
    if (limits.length > 0) {
      parts.push([
        quiet('usage '),
        ...limits.flatMap((limit, i) => {
          const { percent, resetsIn } = standing(limit, data.now)

          return [
            quiet(`${i > 0 ? ' · ' : ''}${labelOf(limit)} `),
            ...(dropped.has('meters') ? [] : meter(percent, usageColor(percent, theme))),
            { text: `${Math.round(percent)}%` },
            ...(resetsIn === null || dropped.has('reset') ? [] : [quiet(` ↻ ${until(resetsIn)}`)]),
          ]
        }),
      ])
    }

    return parts.flatMap((part, i) => (i > 0 ? [quiet(' │ '), ...part] : part))
  }

  let spans = build(new Set())
  for (let step = 1; step <= STEPS.length && widthOf(spans) > columns; step++) spans = build(new Set(STEPS.slice(0, step)))
  return spans
}

/**
 * The bar in two, for a row that something splits: broken at the space that leaves the longest right
 * part of at most `room` columns. A bar that fits whole goes right.
 */
export const splitSpans = (spans: readonly Span[], room: number): [left: Span[], right: Span[]] => {
  const cells = spans.flatMap(span => [...span.text].map(char => ({ char, span })))
  if (cells.length <= room) return [[], [...spans]]
  const at = cells.findIndex(({ char }, i) => char === ' ' && cells.length - i - 1 <= room)
  if (at < 0) return [[...spans], []]

  const join = (part: typeof cells) => {
    const joined: Span[] = []
    let last: Span | undefined
    for (const { char, span } of part) {
      const open = joined.at(-1)
      if (open && span === last) open.text += char
      else joined.push({ ...span, text: char })
      last = span
    }
    return joined
  }
  return [join(cells.slice(0, at)), join(cells.slice(at + 1))]
}

// The model and window the threshold was last counted for.
let countedFor = ''

/** On the panel's timer: the model, and the compaction threshold once for each model and window. */
export async function pollBar($: EngineInterface) {
  const id = await $.session.model().catch(() => '')
  const { context } = await $.session.usage()
  const key = `${id} ${context.window}`
  const held = (await $.state.get({ plugin: 'quick-look', key: 'engine' })).value

  if (key === countedFor && held?.model) return
  countedFor = key
  // `summary` is counted on this machine: it sends no request.
  const breakdown = (await $.session.usage({ breakdown: 'summary' }).catch(() => null))?.context.breakdown
  const compactAt = breakdown?.autoCompactThreshold ?? null
  await update($, facts, now => ({ ...now, model: formatModel(id), compactAt }))
}

/** The effort a request ran at, as the settings hooks carry it. */
export async function noteEffort($: EngineInterface, effort: { level: string } | undefined) {
  if (!effort) return
  const held = (await $.state.get({ plugin: 'quick-look', key: 'engine' })).value
  if (held?.effort !== effort.level) await update($, facts, now => ({ ...now, effort: effort.level }))
}

/** What the bar draws, read while drawing so a change draws it again. */
export async function barData($: EngineInterface): Promise<BarData> {
  const [held, fill, usd, limits, now] = await Promise.all([read($, facts), contextFill($), sessionCost($), readLimits($), $.clock.now()])

  return { ...held, fill, usd, limits, now }
}
