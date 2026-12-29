import { atom, read, update } from 'claude-code'
import type { AgentInfo, EngineInterface } from 'claude-code'
import type { AgentRow } from '../../types'
import { short } from '../bar/meters/stats'
import { formatDuration } from '../transcript/opencode'
import { isSame } from '../same'
import type { Section, Span } from './statusline'
import type { Theme } from '../look/theme'

/**
 * The AGENTS card: the session's agents at work, read on the status panel's timer. The list is
 * written to `$.state` only when it changed, so a session with none is not redrawn.
 */
const agents = atom({ plugin: 'quick-look', key: 'agents' } as const, [] as AgentRow[])

const AT_WORK = new Set<AgentInfo['status']>(['pending', 'running', 'waiting'])
const SHOWN = 4

/** Reads the agents at work; a host that lists none leaves the card idle. */
export async function pollAgents($: EngineInterface) {
  const [all, now] = await Promise.all([$.agent.list().catch(() => [] as AgentInfo[]), $.clock.now()])
  const rows = all
    .filter(agent => AT_WORK.has(agent.status))
    .map(agent => ({
      id: agent.id,
      name: agent.name ?? agent.type,
      label: agent.label,
      elapsed: formatDuration(Math.max(0, now - agent.startTime)),
      tokens: agent.tokenCount,
    }))
  if (!isSame(await read($, agents), rows)) await update($, agents, () => rows)
}

/** Two rows an agent: who and what on one line, then how long and how much. */
export const agentRows = (rows: readonly AgentRow[], theme: Theme): Span[][] => [
  ...rows.slice(0, SHOWN).flatMap(agent => [
    [{ text: '● ', color: theme.accent }, { text: agent.name, bold: true }, { text: `  ${agent.label.replace(/\s+/g, ' ').trim()}` }],
    [{ text: `  ${agent.elapsed} · ${short(agent.tokens)} tokens`, color: theme.muted }],
  ]),
  ...(rows.length > SHOWN ? [[{ text: `… ${rows.length - SHOWN} more`, color: theme.muted }]] : []),
]

/** How many are at work. */
export async function countAgents($: EngineInterface) {
  return (await read($, agents)).length
}

export async function agentsSection($: EngineInterface, theme: Theme): Promise<Section> {
  const rows = await read($, agents)
  if (rows.length === 0) return { heading: 'AGENTS', note: 'idle', rows: [[{ text: 'none running', color: theme.muted }]] }

  return { heading: 'AGENTS', note: `${rows.length} running`, rows: agentRows(rows, theme) }
}
