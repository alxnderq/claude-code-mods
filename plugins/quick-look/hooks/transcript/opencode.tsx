import type { Elements, EngineInterface, On, RenderChildren } from 'claude-code'
import { drawDelegation, drawMemoryCall, drawMemoryResult, footerSpeed, isDelegation, memoryAction, waitingText } from './activity'
import { drawFence, ENGINE_GUTTER, type CopyContext, type Segment } from './commands'
import { drawGroup } from './groups'
import { drawResult, isFolded, longResult } from './results'
import { drawTable, splitTables } from './tables'
import { paint, type Theme, tint } from '../look/theme'
import { registerNotices } from './notices'

/** The origins of a user row that are the person's own prompt: typed, sent from a phone, or a host app's. */
const OWN_PROMPT_ORIGINS = new Set(['composer', 'bridge', 'sdk'])

/** The origins of a user row another Claude session sent. */
const PEER_ORIGINS = new Set(['peer', 'peer-send-message'])

/**
 * A model id as a person reads it: `claude-opus-5-5` is `Opus 5.5`, a dated or
 * provider-prefixed id loses the date and prefix. An id of another shape is kept as given.
 */
export const formatModel = (id: string): string => {
  const raw = id.trim()
  if (!raw || /\s/.test(raw)) return raw

  const tokens = raw
    .replace(/\[[^\]]*\]$/, '')
    .replace(/^.*?claude-/i, '')
    .split('-')
    .filter(token => !/^\d{8}$/.test(token) && !/^v\d+(:\d+)?$/.test(token))
  const families = tokens.filter(token => /^[a-z]+$/i.test(token))
  const versions = tokens.filter(token => /^\d+$/.test(token))

  if (families.length !== 1 || families.length + versions.length !== tokens.length) return raw

  const family = families[0]!
  return [family[0]!.toUpperCase() + family.slice(1).toLowerCase(), versions.join('.')].filter(Boolean).join(' ')
}

/** A turn's length: `6.7s` under ten seconds, `45s` under a minute, then `1m 12s`, then `1h 2m`. */
export const formatDuration = (ms: number): string => {
  const tenths = Math.round(ms / 100)
  if (tenths < 100) return `${(tenths / 10).toFixed(1)}s`

  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}s`

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`

  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

export type Ui = Pick<Elements['terminal'], 'Box' | 'Text' | 'Markdown' | 'Code' | 'Button'>

/**
 * `above`: clear rows over the block, outside it. Every piece (block, reply, footer) keeps
 * its gap above itself and none below, so any two neighbours sit exactly one row apart.
 * `top`, `bottom`: rows of air inside the block, on its surface.
 */
export type Air = { above: number; top: number; bottom: number }

/** Columns kept clear on both sides of the window, so nothing touches its edges. */
const GUTTER = 2

/** Where a block's text starts (gutter, bar, content padding); replies and the footer start there too. */
export const TEXT_INDENT = GUTTER + 1 + 2

/**
 * A full-width block: a one-column bar in `bar` down the left edge (it stretches to
 * the block's height) and the content on `surface`, `air` rows above and below. `indent` is the
 * columns between the bar and the content: none for one that brings its own gutter.
 */
export const drawBlock = ({ Box }: Pick<Ui, 'Box'>, surface: string, bar: string, air: Air, content: RenderChildren, indent = 2) => (
  <Box flexDirection="row" alignItems="stretch" marginX={GUTTER} marginTop={air.above}>
    <Box width={1} flexShrink={0} backgroundColor={bar} />
    <Box
      flexDirection="column"
      flexGrow={1}
      flexShrink={1}
      backgroundColor={paint(surface)}
      paddingLeft={indent}
      paddingRight={2}
      paddingTop={air.top}
      paddingBottom={air.bottom}
    >
      {content}
    </Box>
  </Box>
)

const ROOMY: Air = { above: 1, top: 1, bottom: 1 }

/**
 * A reply on a band of the theme's `background`: no bullet, no bar, the blocks' side
 * gutters, its text starting at TEXT_INDENT as a block's does, its shell commands framed.
 * A row clear above it (see Air) keeps it off a block; a row of air inside, top and
 * bottom, keeps the text off the band's edges. On the terminal the markdown
 * tables in the prose are drawn as columns that fit the band (see `tables.tsx`).
 */
export function drawReply(
  ui: Ui,
  $: Pick<EngineInterface, 'ui' | 'clock'>,
  theme: Theme,
  segments: Segment[],
  copy?: CopyContext,
  isTerminal = false,
) {
  return (
    <ui.Box
      flexDirection="column"
      marginX={GUTTER}
      marginTop={1}
      backgroundColor={paint(theme.background)}
      paddingLeft={TEXT_INDENT - GUTTER}
      paddingRight={2}
      paddingY={1}
      gap={1}
    >
      {segments.flatMap((segment, i) => {
        if (segment.kind !== 'prose') return [drawFence(ui, $, theme, segment, `${segment.kind}:${i}`, copy, isTerminal)]
        if (!isTerminal) return [<ui.Markdown key={`prose:${i}`} text={segment.text} />]

        return splitTables(segment.text).map((piece, j) =>
          piece.kind === 'prose' ? (
            <ui.Markdown key={`prose:${i}:${j}`} text={piece.text} />
          ) : (
            drawTable(ui, theme, piece.table, `table:${i}:${j}`)
          ),
        )
      })}
    </ui.Box>
  )
}

/**
 * A summary keeps the engine's drawing (`drawn`, asked for without the bullet), shifted
 * so its text starts where the replies' text does.
 */
export const drawSummary = ({ Box }: Pick<Ui, 'Box'>, drawn: RenderChildren) => (
  <Box paddingLeft={TEXT_INDENT - ENGINE_GUTTER}>{drawn}</Box>
)

/** How a tool row stands. */
type Standing = 'running' | 'failed' | 'done'

/** A call the person stopped did not fail. */
const didFail = (call: { isErrored: boolean; isInterrupted: boolean }) => call.isErrored && !call.isInterrupted

/** A tool row's block: its bar yellow at work and red once failed, over a surface a little red; else as any other. */
const drawTool = (ui: Pick<Ui, 'Box'>, theme: Theme, standing: Standing, air: Air, content: RenderChildren, indent?: number) =>
  drawBlock(
    ui,
    standing === 'failed' ? tint(theme.surface, theme.error) : theme.surface,
    { running: 'warning', failed: theme.error, done: theme.toolBar }[standing],
    air,
    content,
    indent,
  )

/**
 * Calls whose rows the engine leaves blank outside the ctrl+o view: a block around one would
 * be an empty box. SendMessage draws its result, which then opens the block.
 */
const SILENT_CALLS = new Set(['ListAgents', 'ToolSearch', 'SendMessage'])
const SILENT_RESULTS = new Set(['ListAgents', 'ToolSearch'])

/** What each step of a turn is called, in place of the engine's random word. */
const STEP_WORDS = {
  requesting: 'Thinking',
  thinking: 'Thinking',
  'tool-input': 'Preparing',
  'tool-use': 'Working',
  responding: 'Writing',
} as const

/**
 * The OpenCode look for every row but Claude's replies, which `register` draws itself
 * because one hook has to own them (see there). `isLeftAlone` surfaces keep their own drawing.
 * `startsFolded`: long results hide their code until a click.
 */
export const registerOpencode = (on: On, theme: Theme, isLeftAlone: (surface: string) => boolean, startsFolded: boolean) => {
  registerNotices(on)

  // The person's prompt is drawn whole in every view, so an expanded row loses nothing.
  // A background task's notification is a tool-style block, red when the task failed; ctrl+o
  // shows it whole, as the engine draws it. Other parties' messages keep the engine's drawing.
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    if (isLeftAlone(e.surface)) return next(e)

    if (e.props.origin.kind === 'task-notification' && !e.props.isExpanded && e.props.text.trim()) {
      const ui = $.ui.resolve(e)
      const { Text } = ui
      const { status, durationMs } = e.props.task ?? {}
      const text = durationMs === undefined ? e.props.text : `${e.props.text} · ${formatDuration(durationMs)}`

      return drawBlock(ui, theme.surface, status === 'failed' ? theme.error : theme.toolBar, ROOMY, <Text color={theme.muted}>{text}</Text>)
    }

    // Another session's message keeps the engine's line, inside a block of its own.
    if (PEER_ORIGINS.has(e.props.origin.kind) && !e.props.isExpanded) {
      return drawBlock($.ui.resolve(e), theme.surface, theme.toolBar, { above: 1, top: 0, bottom: 1 }, await next(e))
    }

    if (!OWN_PROMPT_ORIGINS.has(e.props.origin.kind) || !e.props.text.trim()) return next(e)

    const ui = $.ui.resolve(e)
    const { Text } = ui
    return drawBlock(ui, theme.promptSurface, theme.accent, ROOMY, <Text>{e.props.text}</Text>)
  })

  // A standalone call is two adjacent rows, the call and its result: air above the
  // first and below the second makes them read as one block. A running call has no
  // result row yet, so it closes the block itself. No air over the call: the engine's own drawing
  // starts with a blank row. An app fits its tool rows in cards of its own, so it keeps them.
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.surface !== 'terminal') return next(e)
    if (!e.props.isExpanded && SILENT_CALLS.has(e.props.tool)) return next(e)

    const standing = e.props.isRunning ? 'running' : didFail(e.props) ? 'failed' : 'done'
    const air = { above: 1, top: 0, bottom: e.props.isRunning ? 1 : 0 }
    // The ctrl+o view shows every call as the engine draws it, and so does a failed memory call.
    const action = e.props.isExpanded || standing === 'failed' ? null : memoryAction(e.props.tool)
    if (action) return drawMemoryCall($.ui.resolve(e), theme, action, e.props.input, TEXT_INDENT)

    const ui = $.ui.resolve(e)
    if (!e.props.isExpanded && isDelegation(e.props.tool)) {
      return drawTool(ui, theme, standing, air, drawDelegation(ui, theme, e.props))
    }

    return drawTool(ui, theme, standing, air, await next(e))
  })

  on('ui.render', { component: 'ToolResult' }, async ($, e, next) => {
    if (e.surface !== 'terminal') return next(e)

    const ui = $.ui.resolve(e)
    const { tool_use_id: id, output, isErrored, isExpanded } = e.props
    const action = isErrored || isExpanded ? null : memoryAction(e.props.tool)
    if (action) return drawMemoryResult(ui, theme, action, output, TEXT_INDENT)

    const isBare = !isErrored && !isExpanded
    if (isBare && SILENT_RESULTS.has(e.props.tool)) return next(e)

    // With no block over it, the result keeps its own row clear.
    const above = isBare && SILENT_CALLS.has(e.props.tool) ? 1 : 0
    const draw = (content: RenderChildren) => drawTool(ui, theme, isErrored ? 'failed' : 'done', { above, top: above, bottom: 1 }, content)
    // An error is always whole, and so is the ctrl+o view.
    const long = isErrored || isExpanded ? null : longResult(id, output)
    // Outside fullscreen no click is heard.
    const isClickable = e.viewport?.isFullscreen !== false
    if (!long || (!isClickable && !startsFolded)) return draw(await next(e))

    const [folded, cwd] = await Promise.all([isFolded($, id, startsFolded), $.session.cwd().catch(() => '')])
    return draw(drawResult(ui, $, theme, id, long, cwd, folded ? null : await next(e), isClickable))
  })

  // `ctrl+b to run in background`, a row of its own under a running call: it goes on with that block.
  on('ui.render', { component: 'ToolProgress' }, async ($, e, next) => {
    const hint = e.props.hint.replace(/^\((.*)\)$/s, '$1')
    if (!hint.trim()) return next(e)

    const ui = $.ui.resolve(e)
    const { Text } = ui
    return drawTool(ui, theme, 'running', { above: 0, top: 0, bottom: 1 }, <Text color={theme.muted}>{hint}</Text>)
  })

  // An unfolded group draws each call as a ToolUse row, which gets its own block. The line keeps the
  // two columns of the mark it has while at work: once done, those are the block's padding.
  on('ui.render', { component: 'ToolGroup' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.isExpanded) return next(e)
    if (e.props.calls.every(call => SILENT_CALLS.has(call.tool) && !didFail(call))) return next(e)

    const ui = $.ui.resolve(e)
    const [line, cwd] = await Promise.all([next(e), $.session.cwd().catch(() => '')])
    const isAtWork = e.props.isActive || e.props.calls.some(call => call.isRunning)
    const standing = isAtWork ? 'running' : e.props.calls.some(didFail) ? 'failed' : 'done'
    return drawTool(ui, theme, standing, { ...ROOMY, top: 0 }, drawGroup(ui, theme, e.props, cwd, line), isAtWork ? ENGINE_GUTTER : 0)
  })

  // The header at the top of a session: the engine's own logo, which only it can draw, in a block.
  on('ui.render', { component: 'Welcome' }, async ($, e, next) => {
    if (isLeftAlone(e.surface)) return next(e)

    return drawBlock($.ui.resolve(e), theme.surface, theme.accent, { above: 0, top: 1, bottom: 1 }, await next(e))
  })

  // What a slash command printed, right under its echo, which the engine alone draws. One that
  // threw is an error block.
  on('ui.render', { component: 'CommandOutput' }, async ($, e, next) => {
    if (isLeftAlone(e.surface)) return next(e)

    const ui = $.ui.resolve(e)
    if (!e.props.isErrored) {
      if (!e.props.text.trim()) return next(e)
      return drawBlock(ui, theme.surface, theme.toolBar, { above: 0, top: 1, bottom: 1 }, await next(e))
    }

    const { Text } = ui
    return drawBlock(ui, theme.surface, theme.error, ROOMY, <Text color={theme.muted}>{e.props.text}</Text>)
  })

  // The line closing a turn becomes `▣ <duration>`, and `▣ waiting for …` while it waits on
  // background agents. One that waits on a workflow keeps the engine's text.
  on('ui.render', { component: 'TurnDuration' }, async ($, e, next) => {
    const { waitingFor } = e.props
    if (waitingFor) {
      if (waitingFor.workflows > 0 || waitingFor.agents.length === 0) return next(e)

      const { Box, Text } = $.ui.resolve(e)
      const said = await waitingText($, waitingFor.agents)

      return (
        <Box paddingLeft={TEXT_INDENT} marginTop={1}>
          <Text wrap="truncate-end">
            <Text color={theme.accent}>▣</Text> <Text color={theme.muted}>{said}</Text>
          </Text>
        </Box>
      )
    }

    const { Box, Text } = $.ui.resolve(e)
    const speed = await footerSpeed($, e.requestId)

    return (
      <Box paddingLeft={TEXT_INDENT} marginTop={1} marginBottom={1}>
        <Text>
          <Text color={theme.accent}>▣</Text>{' '}
          <Text color={theme.muted}>{[formatDuration(e.props.durationMs), speed].filter(Boolean).join(' · ')}</Text>
        </Text>
      </Box>
    )
  })

  // The spinner starts where the replies' text does and says what the turn is doing. The engine
  // keeps drawing the line: no prop carries its time, its tokens or its color.
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    if (e.surface !== 'terminal') return next(e)

    const { Box } = $.ui.resolve(e)
    const word = STEP_WORDS[e.props.mode] ?? e.props.word

    return <Box paddingLeft={TEXT_INDENT}>{await next({ ...e, props: { ...e.props, word } })}</Box>
  })
}
