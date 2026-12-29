import type { Elements, RenderChildren, ToolGroupCall } from 'claude-code'
import { memoryAction, memoryTarget } from './activity'
import { ENGINE_GUTTER } from './commands'
import type { Theme } from '../look/theme'

/**
 * The line of a run of tool calls the transcript folds. The engine's counts them (`Ran 1 shell
 * command`); here it also says which command or file it was.
 */
export type Said = { verb: string; target: string }

/** Characters kept of a command or a path: more than a wide terminal shows of it. */
const KEPT = 300

const text = (input: unknown, key: string): string => {
  const value = typeof input === 'object' && input !== null ? (input as Record<string, unknown>)[key] : undefined

  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, KEPT) : ''
}

/** What `call` did and to what, a path under `cwd` shown from there; null for a tool with no words here. */
export const sayCall = ({ tool, input }: ToolGroupCall, cwd: string): Said | null => {
  const short = (path: string) => (cwd && path.startsWith(`${cwd}/`) ? path.slice(cwd.length + 1) : path)
  const say = (verb: string, target: string): Said | null => (target ? { verb, target } : null)
  const pattern = text(input, 'pattern')

  switch (tool) {
    case 'Bash':
      return say('Ran', text(input, 'command'))
    case 'Read':
      return say('Read', short(text(input, 'file_path')))
    case 'Grep': {
      const path = short(text(input, 'path'))
      return say('Searched for', pattern && `"${pattern}"${path && ` in ${path}`}`)
    }
    case 'Glob':
      return say('Listed', pattern)
    default: {
      const action = memoryAction(tool)
      return action ? say(`🧠 ${action}`, memoryTarget(input)) : null
    }
  }
}

/** What goes after the engine's count: the last call that failed, else the last; null when it has no words. */
export const detailOf = (calls: readonly ToolGroupCall[], cwd: string): string | null => {
  const failed = calls.filter(call => call.isErrored).at(-1)
  const call = failed ?? calls.at(-1)
  const said = call ? sayCall(call, cwd) : null
  if (!said) return null
  if (calls.length === 1) return said.target

  return `${failed ? 'failed' : 'last'}: ${said.target}`
}

/**
 * A folded group's line around the engine's own, `line`. A single call that went well is said in
 * its place; anything else keeps it, since its counts may hold more than the calls.
 */
export function drawGroup(
  { Box, Text }: Pick<Elements['terminal'], 'Box' | 'Text'>,
  theme: Theme,
  group: { calls: readonly ToolGroupCall[]; isActive: boolean; isCallsOnly?: boolean },
  cwd: string,
  line: RenderChildren,
): RenderChildren {
  const { calls, isActive, isCallsOnly } = group
  if (isActive || calls.some(call => call.isRunning)) return line

  const only = calls.length === 1 && isCallsOnly && !calls[0]!.isErrored && !calls[0]!.isInterrupted ? sayCall(calls[0]!, cwd) : null
  if (only) {
    return (
      <Box marginTop={1} paddingLeft={ENGINE_GUTTER}>
        <Text wrap="truncate-end" color={theme.muted}>{`${only.verb} ${only.target}`}</Text>
      </Box>
    )
  }

  const detail = detailOf(calls, cwd)
  if (!detail) return line

  return (
    <Box flexDirection="row">
      <Box flexShrink={0}>{line}</Box>
      <Box flexShrink={1} marginTop={1}>
        <Text wrap="truncate-end" color={theme.muted}>{` · ${detail}`}</Text>
      </Box>
    </Box>
  )
}
