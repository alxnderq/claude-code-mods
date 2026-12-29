import type { Elements, EngineInterface, RenderChildren } from 'claude-code'
import type { Theme } from '../look/theme'

const SHELL_LANGUAGES = new Set(['bash', 'sh', 'zsh', 'shell', 'console', 'fish', 'terminal', 'shellsession'])

// An untagged fence still counts as a command when it opens like one: the `!` that runs it
// in Claude Code, a `$` prompt, or sudo. Anything else (output, a config file) stays prose.
const LOOKS_LIKE_COMMAND = /^\s*(!|\$\s|sudo\s)/

// Asks for tagged fences at the source, so commands that open with none of those still get framed.
export const SHELL_FENCE_RULE = {
  id: 'quick-look:shell-fences',
  text:
    'When you give the person a shell command to run, put it in its own fenced code block tagged with ' +
    'its shell language (```bash), never an untagged fence or inline code, so the interface frames it as a command.',
  scope: 'session',
} as const

/** The engine's own gutter in front of a row it draws (its bullet column). */
export const ENGINE_GUTTER = 2

export type Segment = { kind: 'prose'; text: string } | { kind: 'command' | 'code'; code: string; language: string }

const OPENING_FENCE = /^( {0,3})(`{3,}|~{3,})[ \t]*([^\s`~]*)/

const isClosingFence = (line: string, fence: string) => {
  const match = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)

  return match !== null && match[1]![0] === fence[0] && match[1]!.length >= fence.length
}

const stripIndent = (line: string, indent: number) => line.replace(new RegExp(`^ {0,${indent}}`), '')

/**
 * Splits a reply's markdown into prose and shell commands. Only closed fences whose
 * language is a shell become commands. With `withCode`, the other fences become code, but for an
 * empty one and an indented one, which may belong to a list; the rest stays in the prose as written.
 */
export const splitCommands = (text: string, withCode = false): Segment[] => {
  const lines = text.split('\n')
  const segments: Segment[] = []
  let prose: string[] = []

  const flushProse = () => {
    const chunk = prose.join('\n').trim()
    if (chunk) segments.push({ kind: 'prose', text: chunk })
    prose = []
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const open = OPENING_FENCE.exec(line)
    const close = open ? lines.findIndex((next, j) => j > i && isClosingFence(next, open[2]!)) : -1

    if (!open || close === -1) {
      prose.push(line)
      continue
    }

    const language = open[3]!.toLowerCase()
    const body = lines.slice(i + 1, close)
    const isUntaggedCommand = language === '' && LOOKS_LIKE_COMMAND.test(body.find(l => l.trim()) ?? '')

    const isCommand = SHELL_LANGUAGES.has(language) || isUntaggedCommand
    const isCode = withCode && open[1] === '' && body.some(l => l.trim())

    if (isCommand || isCode) {
      flushProse()
      segments.push({
        kind: isCommand ? 'command' : 'code',
        code: body.map(l => stripIndent(l, open[1]!.length)).join('\n'),
        language: language || (isCommand ? 'bash' : 'text'),
      })
    } else {
      prose.push(line, ...body, lines[close]!)
    }
    i = close
  }

  flushProse()
  return segments
}

type CommandUi = Pick<Elements['terminal'], 'Box' | 'Text' | 'Code' | 'Button'>

/** How long a button reads `copied` after it took the command. */
export const COPIED_MS = 1500

/** The engine calls a copy button makes. */
type CopyEngine = Pick<EngineInterface, 'ui' | 'clock'>

/** What the copy buttons of one session remember: the commands copied a moment ago, by address. */
export type CopyState = { copied: Set<string> }

/**
 * What a command's `[copy]` button needs besides the engine (`$` travels as an argument, never
 * inside an object): the session's memory, the row it is drawn
 * in and whether the layout reports clicks (`RenderViewport.isFullscreen`: false on the main
 * screen, where a Button is never pressed; absent means the surface did not say, so it is drawn).
 */
export type CopyContext = {
  state: CopyState
  requestId: string
  isClickable: boolean
}

/**
 * (A function declaration: the engine follows `$` past an import only into one.)
 * Copies a command to the surface the press came from. A copy that took shows `copied` for a
 * moment; one that did not is a toast naming why.
 */
export async function pressCopy(
  $: CopyEngine,
  state: CopyState,
  address: string,
  text: string,
  surface: Parameters<EngineInterface['ui']['copy']>[0]['surface'],
  what: 'command' | 'code' = 'command',
) {
  let reason = 'the clipboard did not answer'
  try {
    const result = await $.ui.copy({ text, surface })
    if (result.isCopied) {
      state.copied.add(address)
      $.ui.invalidate('ui.render')
      $.clock.after(COPIED_MS, () => {
        state.copied.delete(address)
        $.ui.invalidate('ui.render')
      })
      return
    }
    reason = result.reason
  } catch {
    // Keep the generic reason.
  }
  $.ui.toast(`Could not copy the ${what}: ${reason}`)
}

/**
 * A shell command in its round frame, labelled `❯ command`, highlighted in its language; other code
 * has a quieter one, labelled with the language, so a command still stands out. With a
 * `copy` context, a `[copy]` button sits over the right end of the top border: an absolutely
 * positioned sibling after the bordered Box (a Box clips its children to its inside, see the
 * panel's cards), so it paints over the border without moving the frame's content. An app frames
 * code and copies it itself, so there a command has a bar at its side and nothing else.
 */
export function drawFence(
  { Box, Text, Code, Button }: CommandUi,
  $: CopyEngine,
  theme: Theme,
  block: Exclude<Segment, { kind: 'prose' }>,
  key?: string,
  copy?: CopyContext,
  isTerminal = true,
) {
  if (!isTerminal) {
    return (
      <Box key={key} flexDirection="row" alignItems="stretch" gap={1}>
        <Box width={1} flexShrink={0} backgroundColor={theme.command} />
        <Box flexDirection="column" flexGrow={1} flexShrink={1}>
          <Code source={block.code} language={block.language} />
        </Box>
      </Box>
    )
  }

  const address = `copy:${key ?? block.kind}`
  const memory = copy && `${copy.requestId}:${address}`
  const isCopied = memory !== undefined && copy!.state.copied.has(memory)

  const isCommand = block.kind === 'command'

  return (
    <Box key={key} flexDirection="column">
      <Box flexDirection="column" borderStyle="round" borderColor={isCommand ? theme.command : theme.toolBar} paddingX={1}>
        <Text color={isCommand ? theme.command : theme.muted} bold={isCommand}>
          {isCommand ? '❯ command' : block.language}
        </Text>
        <Code source={block.code} language={block.language} />
      </Box>
      {copy?.isClickable && (
        <Box position="absolute" top={0} right={2}>
          <Button
            key={address}
            plain
            onPress={press => pressCopy($, copy.state, memory!, block.code, press.surface, block.kind)}
          >
            <Text color={isCopied ? theme.accent : theme.muted}>{isCopied ? 'copied' : '[copy]'}</Text>
          </Button>
        </Box>
      )}
    </Box>
  )
}

/**
 * A reply left to the engine's drawing but for its shell commands: each prose piece is
 * drawn by `drawProse` (the engine), each command framed behind the engine's bullet
 * gutter so it lines up with the text, with a row clear above it as the engine's rows have.
 */
export async function drawFramedCommands(
  ui: CommandUi,
  $: CopyEngine,
  theme: Theme,
  segments: Segment[],
  drawProse: (text: string, index: number) => Promise<RenderChildren>,
  copy?: CopyContext,
  isTerminal = true,
) {
  const { Box } = ui
  const rows = await Promise.all(
    segments.map(async (segment, i) =>
      segment.kind === 'prose' ? (
        <Box key={`prose:${i}`} flexDirection="column">
          {await drawProse(segment.text, i)}
        </Box>
      ) : (
        <Box key={`command:${i}`} flexDirection="column" paddingLeft={ENGINE_GUTTER} marginTop={1}>
          {drawFence(ui, $, theme, segment, `command:${i}`, copy, isTerminal)}
        </Box>
      ),
    ),
  )

  return <Box flexDirection="column">{rows}</Box>
}
