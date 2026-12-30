import { atom, read, update, type Elements, type EngineInterface, type On, type TurnUsage } from 'claude-code'
import type { TurnSpeed } from '../../types'
import type { Theme } from '../look/theme'

/** What the turn did, in one line each: its speed, its memory calls, the agents it delegates to. */

type Ui = Pick<Elements['terminal'], 'Box' | 'Text'>

// A decimal under 100k, then whole thousands, then millions; a trailing ".0" is left out.
const count = (n: number) => {
  if (n < 1000) return `${n}`
  const [value, unit] = n < 999_500 ? [n / 1000, 'k'] : [n / 1_000_000, 'M']

  return `${value.toFixed(unit === 'k' && value >= 99.95 ? 0 : 1).replace(/\.0$/, '')}${unit}`
}

/** A turn's speed and tokens, for its footer; null for a turn that generated nothing. */
export const speedText = (usage: TurnUsage | undefined, durationMs: number): string | null => {
  if (!usage || usage.output_tokens <= 0 || durationMs <= 0) return null

  const { input_tokens: input, output_tokens: output } = usage
  const read = usage.cache_read_input_tokens ?? 0
  const written = usage.cache_creation_input_tokens ?? 0

  return `${(output / (durationMs / 1000)).toFixed(0)} tok/s · out ${count(output)} · in ${count(input)} · cache ${count(read)}/${count(written)} · total ${count(input + output + read + written)}`
}

const speeds = atom({ plugin: 'quick-look', key: 'speeds' } as const, [] as TurnSpeed[])

/** Turns whose speed is kept for their footers. */
const KEPT_TURNS = 50

/**
 * Nothing names the turn a footer closes: it is the one at work when the footer is first drawn,
 * which the engine may do before or after that turn is counted.
 */
let turnAtWork = ''
const footers = new Map<string, string>()

export const registerTurnStats = (on: On) => {
  on('turn.start', ($, e, next) => {
    turnAtWork = e.turnId
    return next(e)
  })

  on('turn.complete', { reason: 'answer' }, async ($, e, next) => {
    const text = e.agentId === undefined ? speedText(e.usage, e.durationMs) : null
    if (text) await update($, speeds, held => [...held, { turnId: e.turnId, text }].slice(-KEPT_TURNS))
    return next(e)
  })
}

/** The speed of the turn the footer `requestId` closes; null when it is not known. */
export async function footerSpeed($: EngineInterface, requestId: string): Promise<string | null> {
  const held = await read($, speeds)
  const turnId = footers.get(requestId) ?? turnAtWork
  footers.set(requestId, turnId)

  return held.find(speed => speed.turnId === turnId)?.text ?? null
}

const field = (value: unknown, key: string): string => {
  const found = typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined

  return typeof found === 'string' || typeof found === 'number' ? String(found).replace(/\s+/g, ' ').trim() : ''
}

const MEMORY_TOOL = /^mcp__(?:plugin_engram_)?engram__mem_(.+)$/

/** The memory action a tool name stands for (`search`, `get observation`); null for any other tool. */
export const memoryAction = (tool: string): string | null => MEMORY_TOOL.exec(tool)?.[1]?.replace(/_/g, ' ') ?? null

/** What a memory call is about: its query, its title or the observation's number. */
export const memoryTarget = (input: unknown): string => {
  const quoted = field(input, 'query') || field(input, 'title')
  if (quoted) return `“${quoted}”`

  const id = field(input, 'id') || field(input, 'observation_id')
  return /^\d+$/.test(id) ? `#${id}` : ''
}

const memoryOutcome = (action: string, output: unknown): string => {
  const found = action === 'search' ? /Found (\d+) memor/.exec(JSON.stringify(output) ?? '')?.[1] : undefined
  if (found !== undefined) return `${found} result${found === '1' ? '' : 's'}`

  return action
}

export const drawMemoryCall = ({ Box, Text }: Ui, theme: Theme, action: string, input: unknown, indent: number) => (
  <Box paddingLeft={indent} marginTop={1}>
    <Text wrap="truncate-end" color={theme.muted}>{`🧠 ${action} ${memoryTarget(input)}`.trimEnd()}</Text>
  </Box>
)

export const drawMemoryResult = ({ Box, Text }: Ui, theme: Theme, action: string, output: unknown, indent: number) => (
  <Box paddingLeft={indent}>
    <Text wrap="truncate-end" color={theme.muted}>{`↳ ✓ ${memoryOutcome(action, output)}`}</Text>
  </Box>
)

/** What the turn waits on: each agent's task, or its type once it is no longer listed. */
export async function waitingText($: EngineInterface, waiting: ReadonlyArray<{ id: string; agentType: string }>): Promise<string> {
  const listed = await $.agent.list().catch(() => [])
  const tasks = waiting.map(agent => listed.find(info => info.id === agent.id)?.description || agent.agentType)

  return `waiting for ${waiting.length} agent${waiting.length === 1 ? '' : 's'} · ${tasks.join(', ')}`
}

/** The tool that starts an agent. */
export const isDelegation = (tool: string) => tool === 'Agent' || tool === 'Task'

/** The card of a delegated agent: its type, model and effort where the call names them, and its task. */
export const drawDelegation = (
  { Box, Text }: Ui,
  theme: Theme,
  call: { input: unknown; isRunning: boolean; isErrored: boolean },
) => {
  const verb = call.isRunning ? 'Delegating' : call.isErrored ? 'Delegation failed' : 'Delegated'
  const facts = [field(call.input, 'subagent_type') || 'general-purpose', field(call.input, 'model'), field(call.input, 'effort')]
  const task = field(call.input, 'description')

  return (
    <Box flexDirection="column">
      <Text wrap="truncate-end">
        <Text color={theme.accent} bold>{`→ ${verb}`}</Text>
        <Text color={theme.muted}>{` · ${facts.filter(Boolean).join(' · ')}`}</Text>
      </Text>
      {task ? <Text wrap="truncate-end" color={theme.muted}>{task}</Text> : null}
    </Box>
  )
}
