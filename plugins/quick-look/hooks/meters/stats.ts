/*
 * Ported from better-claude's token-meter:
 * https://github.com/midudev/better-claude/blob/main/plugins/token-meter/hooks/register.tsx
 * Copyright (c) 2026 Miguel Ángel Durán (midudev), MIT License (see ../../NOTICE).
 *
 * Changed for openskin, then for quick-look: the meter is the STATS card of the status panel instead
 * of a suffix of the hint line. It counts turns, tool calls and cost too, and is kept with the
 * conversation.
 */
import { atom, read, update } from 'claude-code'
import type { EngineInterface, TurnCompleteInput } from 'claude-code'
import type { Stats } from '../../types'
import { formatDuration } from '../opencode'
import type { Section, Span } from '../statusline'
import type { Theme } from '../theme'

export const ZERO: Stats = { session: '', turns: 0, durationMs: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, tools: 0, usd: null }
const STATS = { plugin: 'quick-look', key: 'stats' } as const
const stats = atom(STATS, ZERO)

/** "340", "1.2k", "2.5M": a count as the panel writes it. */
export const short = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${n}`)

export const money = (usd: number) => `$${usd.toFixed(2)}`

/** The part of the input the prompt cache served, as a whole percentage. */
export const hitRate = ({ input, cacheRead, cacheWrite }: Stats) => {
  const all = input + cacheRead + cacheWrite

  return all === 0 ? 0 : Math.round((cacheRead / all) * 100)
}

/** The counts so far, or none when they are another session's. */
const own = (held: Stats, session: string): Stats => (held.session === session ? held : { ...ZERO, session })

/** The cost so far, as /cost totals it: an estimate at API prices, not the subscription's bill. */
async function syncCost($: EngineInterface) {
  const usd = (await $.session.usage()).cost?.usd ?? null
  if ((await $.state.get(STATS)).value?.usd !== usd) await update($, stats, held => ({ ...held, usd }))
}

/** At `session.start`: a session already counted (a reload, a resume) goes on, any other starts over. */
export async function startStats($: EngineInterface) {
  const session = await $.session.id().catch(() => '')
  await update($, stats, held => own(held, session))
  await syncCost($)
}

/** At `turn.complete`: an agent's run adds its tokens, the main conversation's also a turn. */
export async function countTurn($: EngineInterface, { agentId, durationMs, usage }: Pick<TurnCompleteInput, 'agentId' | 'durationMs' | 'usage'>) {
  const session = await $.session.id().catch(() => '')
  const isTurn = agentId === undefined
  await update($, stats, before => {
    const held = own(before, session)

    return {
      ...held,
      turns: held.turns + (isTurn ? 1 : 0),
      durationMs: held.durationMs + (isTurn ? durationMs : 0),
      input: held.input + (usage?.input_tokens ?? 0),
      output: held.output + (usage?.output_tokens ?? 0),
      cacheRead: held.cacheRead + (usage?.cache_read_input_tokens ?? 0),
      cacheWrite: held.cacheWrite + (usage?.cache_creation_input_tokens ?? 0),
    }
  })
  await syncCost($)
  // Kept with the conversation, so a resumed session finds its counts.
  const { value, version } = await $.state.get(STATS)
  if (value) await $.state.set(STATS, value, { ifVersion: version, lasts: 'transcript' })
}

/** At `tool.call`. */
export async function countTool($: EngineInterface) {
  await update($, stats, held => ({ ...held, tools: held.tools + 1 }))
}

export const statsRows = (held: Stats, theme: Theme): Span[][] => {
  const row = (label: string, text: string): Span[] => [{ text: label.padEnd(7), color: theme.muted }, { text }]

  return [
    row('turns', `${held.turns} · ${formatDuration(held.durationMs)}`),
    row('tokens', `in ${short(held.input)} · out ${short(held.output)}`),
    row('cache', `${hitRate(held)}% hit · ${short(held.cacheRead)} read`),
    row('tools', `${held.tools} ${held.tools === 1 ? 'call' : 'calls'}`),
  ]
}

export async function statsSection($: EngineInterface, theme: Theme): Promise<Section> {
  const held = await read($, stats)

  return { heading: 'STATS', ...(held.usd === null ? {} : { note: `≈ ${money(held.usd)}` }), rows: statsRows(held, theme) }
}

/** The cost so far, for the bar under the prompt; null where the host keeps none. */
export async function sessionCost($: EngineInterface): Promise<number | null> {
  return (await read($, stats)).usd
}
