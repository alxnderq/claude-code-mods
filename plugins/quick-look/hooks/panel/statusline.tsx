import { atom, read, update } from 'claude-code'
import type { EngineInterface, On, PluginOptions } from 'claude-code'
import { agentsSection, countAgents, pollAgents } from './agents'
import { type BarData, barData, barSpans, noteEffort, pollBar, splitSpans } from '../bar/bar'
import { iconOn, ICONS, CARD_ICONS } from '../look/icons'
import { BACKLOG_MS, backlogSection, pollBacklog, takeBacklogMoves, trackBacklog } from './backlog'
import { integrationsSection } from './integrations'
import { contextSection, measureContext, readThresholds, startContextMeter, stopContextMeter } from '../bar/meters/context'
import { countFailure, countTool, countTurn, startStats, statsSection } from '../bar/meters/stats'
import { measureUsage, startUsageMeter, stopUsageMeter, syncFromStore, usageSection } from '../bar/meters/usage'
import {
  callDocsTool,
  createDocsStore,
  docsHintOf,
  docsTabState,
  drawDocsTab,
  DOCS_TOOL,
  DOCS_TOOL_DESCRIPTION,
  DOCS_TOOL_NAME,
  DOCS_TOOL_SCHEMA,
  startDocsView,
} from '../tabs/docs'
import { openChanges, refreshChanges, registerChanges } from '../tabs/changes'
import { cutStart, drawGitTab, gitTabState, startGitView } from '../tabs/git'
import { changesSection, GIT_EVERY, inputDir, noteTitle, pollTitle, projectStatus, sessionTitle, shortHome, startProject } from './project'
import { readSymbol } from '../look/prompt'
import { drawTabBar, drawTabKeys, showTab, shownTab, tabNamed, TABS } from '../tabs/tabs'
import { fileRows, noteFiles, pollFiles, staleFiles } from '../tabs/files'
import { helperRows, pollHelpers } from './helpers'
import { pollPrompts, promptRows, stalePrompts } from '../tabs/prompts'
import {
  callTodoTool,
  clearFinishedTodo,
  openTodo,
  remindTodo,
  TODO_TOOL,
  TODO_TOOL_DESCRIPTION,
  TODO_TOOL_NAME,
  TODO_TOOL_SCHEMA,
  todoHintOf,
  taskRows, todoRows,
} from '../tabs/todo'
import { readLeftAlone, paint, type Theme } from '../look/theme'
import type { PanelTab, StatusLines } from '../../types'

/**
 * The status panel docked beside the transcript in fullscreen. Claude Code runs the person's
 * `~/.claude/statusline.sh`, which keeps each session's latest input in SESSIONS; a timer
 * runs the script again on this session's input whenever it changes (with QUICK_LOOK_PANEL
 * set, so it prints) and keeps the output in `$.state`, which the panel draws from (a render
 * hook cannot write state itself). Once docked, the panel marks the session in DOCKED and the
 * script prints nothing for Claude Code's own status line, which would repeat the panel.
 * Under the project's name the panel draws its cards: the agents (`./agents`), the changes
 * (`./project`), the meters of `./meters/` (stats, context fill, subscription usage) and the MCP
 * servers (`./integrations`). Their hooks are registered here: a module takes one hook per event.
 * Over the cards runs a tab bar (`./tabs`): Panel holds the cards, Git the repository (`./git`),
 * Todo Claude's plan, which it keeps through a tool (`./todo`), Docs the project's docs index (`./docs`), which Claude keeps through
 * the `docs` tool.
 *
 * Each card is a thin line beside a padded surface, its title on the first row with a note at the
 * right edge, and a row clear under it. A press on a title in the Panel tab folds that card.
 */
const SESSIONS = '.cache/quick-look/sessions'
const DOCKED = '.cache/quick-look/docked'
const SCRIPT = '.claude/statusline.sh'
const REFRESH_MS = 1500
/** The tools after which the branch and the changes are read again at once. */
const MAY_CHANGE_GIT = new Set<string>(['Bash', 'PowerShell', 'Edit', 'Write', 'NotebookEdit', 'EnterWorktree', 'ExitWorktree', 'Agent'])
/** How often the Git tab reads git while it is shown; never while another tab is. */
const GIT_TAB_MS = 2500
/** How often the Docs tab reads the index and the open document while it is shown; never while another tab is. */
const DOCS_TAB_MS = 2500
const PANE = 'quick-look-status'
/** The fullscreen terminal's width from which the engine docks a pane beside the transcript. */
const DOCK_COLUMNS = 110
/** How long `/panel <tab>` waits after answering before it opens the panel with the keys. */
const OPEN_DELAY_MS = 100
const SEPARATOR = / \| /

const statusLines = atom({ plugin: 'quick-look', key: 'statusLines' } as const, [])

/** A run of text in one style, as the ANSI codes before it left the style. */
export type Span = {
  text: string
  color?: string
  backgroundColor?: string
  bold?: boolean
  dimColor?: boolean
  strikethrough?: boolean
}

type Style = Omit<Span, 'text'>

/**
 * A card of the panel: a heading, with a `note` at the right edge, over rows of styled spans, each row
 * cut at the panel's edge.
 */
export type Section = { heading: string; note?: string; rows: Span[][] }

/** The eight standard colors by name, so they follow the terminal's own palette. */
const STANDARD = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white']

/** The eight bright colors, xterm's defaults. */
const BRIGHT = ['#7f7f7f', '#ff0000', '#00ff00', '#ffff00', '#5c5cff', '#ff00ff', '#00ffff', '#ffffff']

const hex = (...channels: number[]) =>
  `#${channels.map(c => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('')}`

/** A color of the 256-color palette: the 16 basic ones, the 6x6x6 cube, then 24 greys. */
export const color256 = (n: number): string | undefined => {
  if (!Number.isInteger(n) || n < 0 || n > 255) return undefined
  if (n < 8) return STANDARD[n]
  if (n < 16) return BRIGHT[n - 8]
  if (n < 232) {
    const level = (v: number) => (v === 0 ? 0 : 55 + v * 40)
    const i = n - 16
    return hex(level(Math.floor(i / 36)), level(Math.floor(i / 6) % 6), level(i % 6))
  }
  const grey = 8 + (n - 232) * 10
  return hex(grey, grey, grey)
}

/** Applies one SGR sequence's parameters to the style in force. */
const applySgr = (style: Style, params: number[]): Style => {
  const next = { ...style }
  for (let i = 0; i < params.length; i++) {
    const p = params[i]!
    if (p === 0) {
      for (const key of Object.keys(next) as (keyof Style)[]) delete next[key]
    } else if (p === 1) next.bold = true
    else if (p === 2) next.dimColor = true
    else if (p === 22) {
      delete next.bold
      delete next.dimColor
    } else if (p >= 30 && p <= 37) next.color = STANDARD[p - 30]
    else if (p >= 90 && p <= 97) next.color = BRIGHT[p - 90]
    else if (p === 39) delete next.color
    else if (p >= 40 && p <= 47) next.backgroundColor = STANDARD[p - 40]
    else if (p >= 100 && p <= 107) next.backgroundColor = BRIGHT[p - 100]
    else if (p === 49) delete next.backgroundColor
    else if (p === 38 || p === 48) {
      const key = p === 38 ? 'color' : 'backgroundColor'
      let value: string | undefined
      if (params[i + 1] === 5) {
        value = color256(params[i + 2] ?? -1)
        i += 2
      } else if (params[i + 1] === 2) {
        value = hex(params[i + 2] ?? 0, params[i + 3] ?? 0, params[i + 4] ?? 0)
        i += 4
      }
      if (value) next[key] = value
    }
  }
  return next
}

/** Every escape sequence: CSI (SGR and the rest), OSC, and two-character escapes. */
const ESCAPE = /\x1b(?:\[([0-9;:]*)([@-~])|\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-Z\\-_])/g

/**
 * One line of terminal output as styled spans: SGR codes become styles, any other
 * escape sequence or control character is dropped.
 */
export const parseAnsi = (line: string): Span[] => {
  const spans: Span[] = []
  let style: Style = {}
  let at = 0

  const push = (raw: string) => {
    const text = raw.replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '')
    if (!text) return
    const last = spans[spans.length - 1]
    const { text: _, ...lastStyle } = last ?? { text: '' }
    if (last && JSON.stringify(lastStyle) === JSON.stringify(style)) last.text += text
    else spans.push({ text, ...style })
  }

  for (const match of line.matchAll(ESCAPE)) {
    push(line.slice(at, match.index))
    at = match.index! + match[0].length
    if (match[2] === 'm') {
      const params = (match[1] ?? '').split(/[;:]/).map(p => (p === '' ? 0 : Number(p)))
      style = applySgr(style, params)
    }
  }
  push(line.slice(at))
  return spans
}

/** Columns a block adds around its text: both gutters, the bar and the content padding. */
const BLOCK_CHROME = 2 + 1 + 2 + 2 + 2

/** Columns a card of the panel adds around its rows: the bar and the padding on each side. */
const CARD_CHROME = 1 + 2

/** How far a card's rows are set in, to start under its title's text rather than its mark. */
const INDENT = 2

/** A blank that covers what it is drawn over: a plain space lets it through. */
const SOLID = '\u00a0'

// The cards folded to their title, by heading.
const folded = atom({ plugin: 'quick-look', key: 'folded' } as const, [] as string[])

// The columns the docked panel is drawn in, for the prompt to leave free; 0 with none docked.
const docked = atom({ plugin: 'quick-look', key: 'docked' } as const, 0)
// The bar's columns under the transcript, so its two halves break it at the same place; 0 until known.
const footer = atom({ plugin: 'quick-look', key: 'footer' } as const, 0)
const DOCKED_MS = 250

/** Columns left clear at the end of the bar under the panel, as the engine leaves at the status line's. */
const CELL_END = 2

/** Columns the bar may lose where it breaks: its longest run without a space. */
const BREAK = 9

/** The line down a card's left side: longer than any card, which cuts it. */
const LINE = Array.from({ length: 200 }, () => '▎').join('\n')

/** The clear column between the engine's divider and the cards. */
const GUTTER = 1

/**
 * Columns a status line takes on screen: its text without escape codes, an emoji
 * counted as two columns, joiners and variation selectors as none.
 */
export const displayWidth = (line: string): number =>
  [...parseAnsi(line).map(span => span.text).join('')].reduce(
    (width, char) =>
      width + (/[‍︎️]/.test(char) ? 0 : /\p{Extended_Pictographic}/u.test(char) ? 2 : 1),
    0,
  )

/** The script's output as lines: trailing blank lines and carriage returns dropped. */
export const outputLines = (stdout: string): StatusLines => {
  const lines = stdout.replace(/\r/g, '').split('\n')
  while (lines.length && !lines[lines.length - 1]!.trim()) lines.pop()
  return lines
}

/**
 * The status line's parts the meter sections replace: its 5-hour and weekly windows
 * (Usage) and its context bar, `██░░ 27% (…)` (Context).
 */
const REPLACED_PART = /^(5h|7d):|^[█░]+\s+\d+%/

/** Text of a row with its escape codes gone. */
const plain = (row: string) => parseAnsi(row).map(span => span.text).join('')

/**
 * The panel's rows: one per part of the status line, as a sidebar reads (the script's ` | `
 * separators become line breaks), without the parts a meter section shows.
 */
export const panelRows = (lines: StatusLines): string[] =>
  lines
    .flatMap(line => line.split(SEPARATOR))
    .map(row => row.trim())
    .filter(row => row && !REPLACED_PART.test(plain(row).trim()))

/** The width the panel asks for when `panelWidth` names none. */
const PANEL_WIDTH = 48

/**
 * The columns the docked panel asks for: the `panelWidth` option. The engine keeps it between 24
 * columns and 45% of the terminal, and a width the person dragged the dock to wins over it.
 */
export const readPanelWidth = (options: PluginOptions): number => {
  const width = typeof options.panelWidth === 'number' ? Math.floor(options.panelWidth) : 0

  return width > 0 ? width : PANEL_WIDTH
}

export const registerStatusPanel = (on: On, theme: Theme, options: PluginOptions) => {
  const thresholds = readThresholds(options)
  const width = readPanelWidth(options)
  const hasBar = options.statusBar !== false
  const symbol = readSymbol(options)
  const isPromptNarrow = options.narrowPrompt !== false
  const isLeftAlone = readLeftAlone(options)
  const isDividerHidden = options.hideDivider === true
  // The width the panel was last drawn in beside the transcript: a render hook cannot write state, so a timer does.
  let drawnWidth = 0
  // The most the engine lets a cell beside the prompt take, as it last said.
  let mostBeside = 0
  // The columns the bar has under the transcript, as the status line last said.
  let lastFooter = 0

  /** The bar whole, or in two where the panel's columns part its row: under the transcript, then under the panel. */
  const cutBar = (data: BarData, width: number, columns: number) => {
    const under = Math.max(0, Math.min(width, mostBeside) - CELL_END)
    if (under === 0) return { left: barSpans(data, columns, thresholds, theme), right: [] }
    const [left, right] = splitSpans(barSpans(data, columns + under - BREAK, thresholds, theme), under)

    return { left, right }
  }
  // What every opening of the panel asks for. A color of the person's own is painted by the panel itself.
  const seat = {
    id: PANE,
    title: 'Status',
    columns: width,
    ...(theme.panelBackground.toLowerCase() === 'transparent' ? { backgroundColor: 'transparent' } : {}),
  }
  // This session's mark in DOCKED, known once session.start has read the home and session id.
  let dockedMark = ''
  let isMarked = false
  // The home directory, which the Status card writes as `~`.
  let homeDir = ''
  // The Git tab's reader, known once session.start has run.
  let gitView: ReturnType<typeof startGitView> | null = null
  // Where it reads, for the changes viewer.
  let gitDir = ''
  let pollProject: ReturnType<typeof startProject> = async () => undefined
  const pollGit = async () => {
    await gitView?.poll()
  }
  // The project's docs index, kept by Claude through the docs tool, and the Docs tab's reader.
  const docsStore = createDocsStore()
  let pollDocsView: (() => Promise<void>) | null = null
  const pollDocs = async () => {
    await pollDocsView?.()
  }
  // A tab shown by a press or /panel: the Git tab reads git at once, the Docs tab the index.
  const onShow = async (tab: PanelTab) => {
    if (tab === 'git') await pollGit()
    if (tab === 'docs') await pollDocs()
  }

  on('session.start', async ($, e, next) => {
    // The meters drawn under the status line; one that fails leaves the others and the status line be.
    await Promise.allSettled([startContextMeter($), startStats($), startUsageMeter($, e.isInteractive), pollAgents($)])
    // Counting the compaction threshold takes a moment: the start does not wait for it.
    if (hasBar) void pollBar($).catch(() => undefined)
    if (e.isInteractive) {
      void pollTitle($).catch(() => undefined)
      stalePrompts()
      staleFiles()
      void pollPrompts($).catch(() => undefined)
      void pollFiles($).catch(() => undefined)
      $.clock.every(REFRESH_MS, () => {
        void pollPrompts($).catch(() => undefined)
        void pollFiles($).catch(() => undefined)
        void pollAgents($)
        void pollHelpers($).catch(() => undefined)
        void pollTitle($).catch(() => undefined)
        if (hasBar) void pollBar($).catch(() => undefined)
      })
    }

    // A session whose host takes no tools keeps the rest of the panel.
    await $.tool.register({ name: DOCS_TOOL_NAME, description: DOCS_TOOL_DESCRIPTION, inputSchema: DOCS_TOOL_SCHEMA }).catch(() => undefined)
    await $.tool.register({ name: TODO_TOOL_NAME, description: TODO_TOOL_DESCRIPTION, inputSchema: TODO_TOOL_SCHEMA }).catch(() => undefined)

    const [home, projectDir] = await Promise.all([$.env.get('HOME'), readProjectDir($, e.cwd)])
    if (home) {
      Object.assign(docsStore, { home, cwd: projectDir })
      pollDocsView = startDocsView($, home, projectDir)
    }
    let id = await $.session.id().catch(() => '')
    if (!home || !id) return next(e)
    homeDir = home

    let source = `${home}/${SESSIONS}/${id}.json`
    const script = `${home}/${SCRIPT}`
    dockedMark = `${home}/${DOCKED}/${id}`
    let seenMtime = -1
    let seenJson = ''
    let isBusy = false
    pollProject = startProject($, e.cwd)
    gitDir = e.cwd
    gitView = startGitView($, e.cwd)
    let ticks = 0

    // The script rewrites SOURCE on every run, so a new mtime alone is not new input:
    // the text decides.
    const refresh = async () => {
      if (isBusy) return
      isBusy = true
      try {
        const { mtimeMs } = await $.fs.stat(source)
        if (mtimeMs === seenMtime) return
        seenMtime = mtimeMs

        const json = await $.fs.read(source)
        if (json === seenJson) return
        seenJson = json
        // New input (a turn ended, or the session moved): git is read again, in the directory it names.
        const dir = inputDir(json, e.cwd)
        void pollProject(dir)
        gitDir = dir
        gitView?.moveTo(dir)

        const { exitCode, stdout } = await $.process.run([script], {
          stdin: json,
          env: { QUICK_LOOK_PANEL: '1' },
          timeoutMs: 10_000,
        })
        if (exitCode !== 0) return

        const lines = outputLines(stdout)
        await update($, statusLines, () => lines)
      } catch {
        // No input yet, or the script failed: the band keeps what it last drew.
      } finally {
        isBusy = false
      }
    }

    // `/clear` and a resume put another conversation in this process, with every value empty and no
    // `session.start`: the files named after the session are the new one's from here on.
    const followSession = async () => {
      const now = await $.session.id().catch(() => '')
      if (!now || now === id) return
      id = now
      source = `${home}/${SESSIONS}/${id}.json`
      dockedMark = `${home}/${DOCKED}/${id}`
      isMarked = false
      seenMtime = -1
      seenJson = ''
      void pollProject()
      await Promise.allSettled([startStats($), syncFromStore($)])
    }

    void refresh()
    // The backlog is the project's: it is read once the project's root is known.
    const readBacklog = async () => {
      const root = (await projectStatus($))?.root
      if (root) await pollBacklog($, root)
    }
    void pollProject().then(readBacklog).then(() => lookAtBacklog($)).catch(() => undefined)
    // Cards moved elsewhere (the browser, another session) show up while the Panel tab is shown.
    $.clock.every(BACKLOG_MS, () => {
      void shownPaneTab($).then(tab => (tab === 'panel' ? readBacklog() : undefined)).catch(() => undefined)
    })
    $.clock.every(REFRESH_MS, async () => {
      await followSession()
      void refresh()
      // Edits made outside the session change no input: git is read anyway every GIT_EVERY ticks.
      if (++ticks % GIT_EVERY === 0) void pollProject()
    })
    // The prompt ends where the panel starts, and takes the width back once the panel is gone.
    if (isPromptNarrow) {
      await Promise.all([update($, docked, () => 0), update($, footer, () => 0)])
      $.clock.every(DOCKED_MS, async () => {
        const isShown = drawnWidth > 0 && (await $.ui.panes().catch(() => [])).some(pane => pane.id === PANE && pane.isPlaced && pane.isShown)
        const width = isShown ? drawnWidth : 0
        const columns = lastFooter
        if ((await read($, footer)) !== columns) await update($, footer, () => columns)
        if ((await read($, docked)) !== width) await update($, docked, () => width)
      })
    }
    // The Git tab follows the repository while it is shown: edits made anywhere show up within GIT_TAB_MS.
    $.clock.every(GIT_TAB_MS, () => {
      void shownPaneTab($).then(tab => (tab === 'git' ? pollGit() : undefined))
    })
    // The Docs tab follows the index and the open document while it is shown.
    $.clock.every(DOCS_TAB_MS, () => {
      void shownPaneTab($).then(tab => (tab === 'docs' ? pollDocs() : undefined))
    })

    await $.command.register({
      name: 'panel',
      description: 'Open the status panel beside the transcript; /panel panel, prompts, files, git, todo or docs opens it on that tab',
    })
    await $.command.register({ name: 'changes', description: 'See what is not committed over the whole window: the files and their diffs' })

    return next(e)
  })

  on('session.end', ($, e, next) => {
    // `/clear` and a resume end the conversation, not the process: the meters go on with the next one.
    if (e.reason !== 'clear' && e.reason !== 'resume') {
      stopContextMeter()
      stopUsageMeter()
    }
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await Promise.all([measureContext($, e), measureUsage($, e.rateLimits)])
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    stalePrompts()
    void clearFinishedTodo($).catch(() => undefined)
    if (e.command) return next(e)
    await lookAtBacklog($).catch(() => undefined)
    const moves = takeBacklogMoves()
    return next(moves ? { ...e, context: [...(e.context ?? []), moves] } : e)
  })

  on('turn.complete', async ($, e, next) => {
    stalePrompts()
    await countTurn($, e)
    return next(e)
  })

  // The settings hooks carry the effort a request ran at, which the bar shows: known from the first tool
  // call, or the turn's end. A call is also when Claude can be reminded of a todo list left alone.
  on('classic.PostToolUse', async ($, e, next) => {
    if (e.agent_id !== undefined) return next(e)
    if (hasBar) await noteEffort($, e.effort)
    const [result, reminder] = await Promise.all([next(e), remindTodo($, e.tool_name).catch(() => [])])
    return reminder.length > 0 ? { ...result, additionalContext: [...(result.additionalContext ?? []), ...reminder] } : result
  }).catch(($, e, next) => next(e))

  // MCP tools may wait behind ToolSearch, where the model sees the name alone: one line says when to use it.
  if (hasBar) {
    on('classic.Stop', async ($, e, next) => {
      await noteEffort($, e.effort)
      return next(e)
    }).catch(($, e, next) => next(e))

    // The bar takes the status line's row: the branch at the left, the rest at the right.
    on('ui.render', { component: 'StatusLine' }, async ($, e) => {
      const { Box, Text } = $.ui.resolve(e)
      const project = await projectStatus($)
      const branch = project?.branch ? `${ICONS.branch} ${project.branch}` : ''
      lastFooter = e.props.columns - (branch ? [...branch].length + 2 : 0)
      const known = await read($, footer)
      const { left } = cutBar(await barData($), known > 0 ? await read($, docked) : 0, known > 0 ? known : lastFooter)

      return (
        <Box flexDirection="row" justifyContent="space-between" width={e.props.columns} gap={2}>
          <Text bold wrap="truncate-end">
            {branch}
          </Text>
          <Text wrap="truncate-end">
            {left.map(({ text, ...style }) => (
              <Text {...style}>{text}</Text>
            ))}
          </Text>
        </Box>
      )
    }).catch(($, e, next) => next(e))
  }

  on('classic.UserPromptSubmit', async ($, e, next) => {
    await noteTitle($, e.session_title)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('classic.SessionStart', async ($, e, next) => {
    stalePrompts()
    staleFiles()
    await noteTitle($, e.session_title)
    const result = await next(e)
    return { ...result, additionalContext: [...(result.additionalContext ?? []), docsHintOf(DOCS_TOOL), todoHintOf(TODO_TOOL), ...(await openTodo($).catch(() => []))] }
  }).catch(($, e, next) => next(e))

  // The docs and todo tools are answered here: a module takes one hook per event. A tool call that completed may
  // have changed the repository, the index or a document: the tab shown reads again at once, without
  // holding the call's result. Should this hook fail, the call settles as it would without it.
  on('tool.call', async ($, e, next) => {
    void countTool($).catch(() => undefined)
    const input = e as Record<string, unknown>
    // What Claude moves is its own doing: the board is looked at on both sides of a call that can move a task.
    const isBacklog = mayMoveTasks(e.tool, input)
    if (isBacklog) await lookAtBacklog($).catch(() => undefined)
    const result =
      e.tool === DOCS_TOOL
        ? { result: await callDocsTool($, docsStore, input) }
        : e.tool === TODO_TOOL
          ? { result: await callTodoTool($, input) }
          : await next(e)
    if (isBacklog) await lookAtBacklog($, true).catch(() => undefined)
    if ((result as { isError?: boolean }).isError) void countFailure($).catch(() => undefined)
    void noteFiles($, e.tool_use_id, (result as { result?: unknown }).result).catch(() => undefined)
    if (MAY_CHANGE_GIT.has(e.tool)) {
      void pollProject()
      void refreshChanges($, gitDir).catch(() => undefined)
    }
    const tab = await shownPaneTab($)
    if (tab === 'git') void pollGit()
    if (tab === 'docs') void pollDocs()
    return result
  }).catch(($, e, next) => next(e))

  registerChanges(on, theme, () => gitDir)

  // Narrow, there is no dock: the panel takes the whole window, asked inside the person's own act.
  const whole = () => ({ ...seat, placement: 'full' as const, focus: true, closeOnEscape: true })
  const isNarrow = () => lastColumns > 0 && lastColumns < DOCK_COLUMNS

  on('command.run', { command: 'panel' }, async ($, e) => {
    if (!e.args.trim()) {
      await $.ui.open(isNarrow() ? whole() : seat)

      return { text: 'Status panel opened.' }
    }

    const tab = tabNamed(e.args)
    if (tab === null) {
      return { text: `No tab "${e.args.trim()}": /panel opens the panel, /panel panel, /panel prompts, /panel files, /panel git, /panel todo or /panel docs opens it on that tab.` }
    }

    await showTab($, tab)
    void onShow(tab)
    if (isNarrow()) {
      await $.ui.open(whole())

      return { text: `Status panel opened on ${TABS.find(each => each.id === tab)!.label}.` }
    }
    // The surface grants the keys only while the composer is idle, which it is not while this
    // command runs: open once it has returned.
    $.clock.after(OPEN_DELAY_MS, () => {
      void openFocused($, seat)
    })
    const label = TABS.find(each => each.id === tab)!.label

    const keys = TABS.map(each => each.hotkey)

    return { text: `Status panel opened on ${label}: ${keys.slice(0, -1).join(', ')} and ${keys.at(-1)} switch tabs while it has the keys.` }
  })

  // Only the fullscreen layout docks a pane beside the transcript; elsewhere a pane
  // would take rows above the prompt, so the status line stays where it is.
  let isOpened = false
  // Hidden by a terminal narrowed under the dock, until the engine docks the panel again.
  let isHidden = false
  let isBusy = false
  let lastColumns = 0
  // Closed for being boxed over the prompt: opened again once there is room to dock.
  let isClosedBoxed = false
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    // Left alone, a surface gets no panel unasked: /panel still opens it.
    if (isLeftAlone(e.surface)) return next(e)

    const columns = e.viewport?.isFullscreen === true ? e.viewport.columns : 0
    const wasDocked = lastColumns >= DOCK_COLUMNS
    if (columns > 0) lastColumns = columns

    if (columns > 0 && !isOpened) {
      isOpened = true
      void $.ui.open(seat)
    }

    // Under the dock's width the engine seats an open pane over the prompt, the whole panel
    // taller than the room. Closed and opened again unasked, it waits undrawn until the terminal
    // is wide enough; the mark goes, so the script prints Claude Code's whole status line again.
    // A panel the person opened on a narrow terminal had no dock to leave, and one they closed
    // is gone: both stay as they are.
    if (isOpened && !isBusy && wasDocked && columns > 0 && columns < DOCK_COLUMNS) {
      isBusy = true
      void (async () => {
        const panes = await $.ui.panes().catch(() => [])
        if (!panes.some(pane => pane.id === PANE && pane.isPlaced)) return
        isHidden = true
        await $.ui.close({ id: PANE }).catch(() => undefined)
        await $.ui.open(seat).catch(() => undefined)
        if (dockedMark) await $.process.run(['rm', '-f', dockedMark], { timeoutMs: 5000 }).catch(() => null)
        isMarked = false
      })().finally(() => {
        isBusy = false
      })
    } else if (isClosedBoxed && columns >= DOCK_COLUMNS) {
      isClosedBoxed = false
      isHidden = false
      void $.ui.open(seat)
    } else if (isHidden && !isBusy && columns >= DOCK_COLUMNS) {
      // An unasked pane waits for 144 columns (110 once the person opened it): marked once drawn.
      const panes = await $.ui.panes().catch(() => [])
      if (panes.some(pane => pane.id === PANE && pane.isPlaced)) isHidden = false
    }

    // The panel shows the status line now: the script leaves Claude Code's own one empty.
    // The first draws can come before session.start knows the mark, so a later one writes it.
    if (isOpened && !isHidden && !isBusy && dockedMark && !isMarked) {
      isMarked = true
      void $.fs.write(dockedMark, '').catch(() => {
        isMarked = false
      })
    }

    // Too narrow for the dock: a button over the prompt opens the panel whole. Only fullscreen
    // hears a click.
    if (columns === 0 || columns >= DOCK_COLUMNS) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        {await next(e)}
        <Box flexDirection="row" justifyContent="flex-end" paddingRight={1}>
          <Button key="panel:open" plain onPress={() => void $.ui.open(whole())}>
            <Text color={theme.accent}>[ Panel ]</Text>
          </Button>
        </Box>
      </Box>
    )
  })

  // The tab bar, then the tab shown. Panel: the project, then a card per section that has something
  // to show. Todo: a row per step of Claude's plan. Prompts: a row per prompt sent. Files: a row per file changed. Docs: the index's list,
  // then the picked document.
  // A cell beside the prompt, which gives up its columns: empty but for the end of the bar, on the status line's row.
  if (isPromptNarrow) {
    on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
      if (isLeftAlone(e.surface)) return next(e)

      mostBeside = e.props.maxColumns
      const width = Math.min(await read($, docked), e.props.maxColumns)
      if (width <= 0) return next(e)
      const { Box, Text } = $.ui.resolve(e)
      if (!hasBar) return <Box width={width} height={1} />
      const known = await read($, footer)
      const { right } = known > 0 ? cutBar(await barData($), width, known) : { right: [] }

      return (
        <Box width={width} height={2}>
          <Text wrap="truncate-end">
            {right.map(({ text, ...style }) => (
              <Text {...style}>{text}</Text>
            ))}
          </Text>
        </Box>
      )
    }).catch(($, e, next) => next(e))
  }

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    // One column less than the panel: the prompt's lines then end under the divider, closing the corner.
    drawnWidth = e.props.placement === 'dock' ? e.props.bodyColumns - 1 : 0
    // Fullscreen boxes a pane over the prompt only for want of room, as when a terminal docked wide
    // is picked up on a phone: it closes, and the Panel button opens it whole.
    if (e.props.placement === 'inline' && e.viewport?.isFullscreen === true && !isClosedBoxed) {
      isClosedBoxed = true
      isHidden = true
      $.clock.after(0, () => void closeBoxed($, dockedMark))
      isMarked = false
    }
    const { Box, Button, Text } = $.ui.resolve(e)
    // The body less each card's bar, padding and indent, and the gutter.
    const columns = Math.max(1, e.props.bodyColumns - CARD_CHROME - INDENT - GUTTER)
    const [lines, project, title, closed, tab, plan, git, docs, agents, stats, context, usage, integrations, backlogCard, sent, started, atWork] = await Promise.all([
      read($, statusLines),
      projectStatus($),
      sessionTitle($),
      read($, folded),
      shownTab($),
      todoRows({ Box, Button, Text }, $, theme),
      gitTabState($),
      docsTabState($),
      agentsSection($, theme),
      statsSection($, theme),
      contextSection($, thresholds, theme),
      usageSection($, columns, theme),
      integrationsSection($, theme),
      backlogSection($, theme),
      promptRows({ Button, Text }, $, theme, columns),
      helperRows({ Button, Text }, $, theme, columns),
      countAgents($),
    ])
    const rows = panelRows(lines)
    const changed = changesSection(project, theme, e.surface)
    const sections = [agents, changed, stats, ...(hasBar ? [] : [context, usage]), integrations].filter(
      (section): section is Section => section !== null,
    )

    const drawRow = (spans: Span[]) => (
      <Text wrap="truncate-end">
        {spans.map(({ text, ...style }) => (
          <Text {...style}>{text}</Text>
        ))}
      </Text>
    )
    // Every card of every tab. A press on its title folds it to that row, another opens it; without a
    // title it is its rows alone, which start where the titles' marks do.
    const card = (heading: string | null, body: JSX.Element[], note = '') => {
      const isClosed = heading !== null && closed.includes(heading)
      const onPress = () =>
        heading === null
          ? undefined
          : update($, folded, now => (now.includes(heading) ? now.filter(name => name !== heading) : [...now, heading]))

      const icon = heading === null ? '' : iconOn(e.surface, CARD_ICONS[heading] ?? '')
      // Columns the title leaves to the mark, the icon and the note.
      const taken = (note ? [...note].length + 1 : 0) + (icon ? 2 : 0)

      return (
        <Box flexDirection="row" alignItems="stretch" marginBottom={1}>
          {e.surface === 'terminal' ? (
            <Box width={1} flexShrink={0} backgroundColor={paint(theme.surface)}>
              <Box position="absolute" top={0} bottom={0} left={0} width={1} overflow="hidden">
                <Text color={theme.toolBar}>{LINE}</Text>
              </Box>
            </Box>
          ) : (
            // An app leaves space between lines, which would cut a bar made of glyphs.
            <Box width={1} flexShrink={0} backgroundColor={theme.toolBar} />
          )}
          <Box flexDirection="column" flexGrow={1} flexShrink={1} backgroundColor={paint(theme.surface)} paddingX={1} paddingY={1}>
            {heading === null ? (
              body
            ) : (
              <Box flexDirection="row" justifyContent="space-between">
                <Button key={`fold:${heading}`} plain onPress={onPress}>
                  <Text wrap="truncate-end">
                    <Text color={theme.muted}>{isClosed ? '▸' : '▾'}</Text> {icon ? <Text color={theme.accent}>{icon}</Text> : null}
                    {icon ? ' ' : null}
                    <Text bold>{cutStart(heading, columns - taken)}</Text>
                  </Text>
                </Button>
                {note ? <Text color={theme.muted}>{note}</Text> : null}
              </Box>
            )}
            {heading === null || isClosed ? null : (
              <Box flexDirection="column" paddingLeft={INDENT}>
                {body}
              </Box>
            )}
          </Box>
        </Box>
      )
    }
    const drawSection = ({ heading, note, rows: body }: Section, more: JSX.Element[] = []) => card(heading, [...body.map(row => drawRow(row)), ...more], note)
    const viewChanges = (
      <Button key="changes:open" plain onPress={() => openChanges($, gitDir)}>
        <Text color={theme.muted}>▸ view changes</Text>
      </Button>
    )

    // Claude's own agents, then those started with `hc`; its own alone while there are none.
    const drawAgents = (section: Section) => {
      if (started.rows.length === 0) return drawSection(section)
      const count = atWork + started.atWork

      return card(section.heading, [...(atWork > 0 ? section.rows.map(row => drawRow(row)) : []), ...started.rows], count > 0 ? `${count} at work` : 'idle')
    }

    // The PROJECT card, first in the Panel tab, a row each: the project, the worktree when in one, the directory and
    // the session's title, then the status line's rows, one per part.
    const fact = (glyph: string, color: string, text: JSX.Element, wrap: 'wrap' | 'truncate-end' | 'truncate-start' = 'truncate-end') => {
      const icon = iconOn(e.surface, glyph)

      return (
        <Text wrap={wrap}>
          {icon ? <Text color={color}>{icon}</Text> : null}
          {icon ? ' ' : null}
          {text}
        </Text>
      )
    }
    const engine = (await $.session.version().catch(() => null))?.version
    const header = [
      project ? fact(symbol, theme.accent, <Text bold>{project.name}</Text>) : null,
      project?.worktree ? fact(ICONS.worktree, theme.accent, <Text>{project.worktree}</Text>) : null,
      project ? fact(ICONS.folder, theme.muted, <Text color={theme.muted}>{shortHome(project.root, homeDir)}</Text>, 'truncate-start') : null,
      project?.remote ? fact(ICONS.remote, theme.muted, <Text color={theme.muted}>{project.remote}</Text>) : null,
      engine ? fact(ICONS.version, theme.muted, <Text color={theme.muted}>Claude Code v{engine}</Text>) : null,
      title ? fact(ICONS.title, theme.accent, <Text>{title}</Text>, 'wrap') : null,
      ...rows.map(row => drawRow(parseAnsi(row))),
    ].filter((row): row is JSX.Element => row !== null)

    // On the terminal only what is under the tabs scrolls; an app scrolls the whole panel.
    const isTerminal = e.surface === 'terminal'
    // A color in `panelBackground` paints the whole body, at least as tall as the pane shows.
    const background = paint(theme.panelBackground)
    const fill = background === undefined ? {} : { backgroundColor: background, minHeight: e.props.scroll.bodyRows }

    let body: JSX.Element[]
    if (tab === 'todo') {
      body = [plan ? card('TODO', plan.rows, plan.note) : card(null, [<Text dimColor>No tasks yet: Claude lists the steps of longer work here.</Text>])]
    } else if (tab === 'prompts') {
      body = [sent ? card('PROMPTS', sent.rows, sent.note) : card(null, [<Text dimColor>No prompts yet.</Text>])]
    } else if (tab === 'files') {
      const files = await fileRows({ Text }, $, theme, columns, project?.root ?? '', homeDir)
      body = [files ? card('CHANGED THIS SESSION', files.rows, files.note) : card(null, [<Text dimColor>No files changed yet.</Text>])]
    } else if (tab === 'git') {
      // The pane's body less the tab bar's two rows and the clear one under them.
      body = drawGitTab({ Box, Button, Text }, $, theme, git, e.props.scroll.bodyRows - 3, columns, homeDir, card, pollGit)
    } else if (tab === 'docs') {
      // The pane's body less the tab bar's two rows and the clear one under them.
      body = drawDocsTab({ Box, Button, Text }, $, theme, docs, e.props.scroll.bodyRows - 3, columns, card, pollDocs)
    } else {
      // The plan's step at work, whole in the Todo tab.
      const tasks = await taskRows({ Box, Button, Text }, $, theme, () => showTab($, 'todo'))
      body = [...(header.length > 0 ? [card('PROJECT', header)] : []), ...(backlogCard ? [drawSection(backlogCard)] : []), ...(tasks ? [card('TASKS', tasks.rows, tasks.note)] : []), ...sections.map(section => (section === agents ? drawAgents(section) : drawSection(section, section === changed && project?.files ? [viewChanges] : [])))]
    }

    return (
      <Box flexDirection="row" paddingLeft={GUTTER} {...fill}>
        {isDividerHidden && e.props.placement === 'dock' ? (
          <Box position="absolute" top={isTerminal ? 0 : e.props.scroll.offset} left={-1} width={1} height={e.props.scroll.bodyRows}>
            <Text>{Array.from({ length: e.props.scroll.bodyRows }, () => SOLID).join('\n')}</Text>
          </Box>
        ) : null}
        <Box flexDirection="column" flexGrow={1} flexShrink={1}>
          {drawTabBar({ Box, Button, Text }, $, tab, onShow, {
            isFocused: e.props.isFocused,
            width: Math.max(1, e.props.bodyColumns - GUTTER),
            color: theme.accent,
            idleColor: theme.muted,
            lineColor: theme.toolBar,
          })}
          {isTerminal ? <Box height={1} flexShrink={0} /> : null}
          <Box flexDirection="column" {...(isTerminal ? { overflowY: 'scroll' as const } : { marginTop: 1 })}>
            {body}
          </Box>
          {drawTabKeys({ Box, Button, Text }, $, onShow)}
        </Box>
      </Box>
    )
  })
}

/** A backlog or git command, an edit of a backlog file, or a Backlog MCP tool. */
function mayMoveTasks(tool: string, input: Record<string, unknown>) {
  if (tool === 'Bash') return /\b(backlog|git)\b/.test(String(input.command))
  if (tool === 'Edit' || tool === 'Write') return String(input.file_path).includes('/backlog/')

  return tool.startsWith('mcp__backlog__')
}

/** Looks for tasks moved on the project's board; `isOwn` takes them as Claude's own. */
async function lookAtBacklog($: EngineInterface, isOwn = false) {
  const root = (await projectStatus($))?.root
  if (root) await trackBacklog($, root, isOwn)
}

/** (A function declaration: the engine follows `$` only into one.) Closes the panel, and the mark that empties the status line. */
async function closeBoxed($: EngineInterface, mark: string): Promise<void> {
  await $.ui.close({ id: PANE }).catch(() => undefined)
  if (mark) await $.process.run(['rm', '-f', mark], { timeoutMs: 5000 }).catch(() => null)
}

/**
 * (A function declaration: the engine follows `$` past an import only into one.)
 * The directory the session was started in, which the project's docs index and notes are kept under.
 * `cwd` is where the session stands: a subdirectory when the plugin is reloaded from one.
 */
async function readProjectDir($: EngineInterface, cwd: string): Promise<string> {
  const env = await $.process.hookEnv().catch((): Record<string, string> => ({}))

  return env.CLAUDE_PROJECT_DIR || cwd
}

/**
 * (A function declaration: the engine follows `$` past an import only into one.)
 * Opens the panel with the keys. Opening an id that is already open only retitles it and does not
 * grant them: close it first.
 */
async function openFocused($: EngineInterface, seat: Parameters<EngineInterface['ui']['open']>[0]) {
  if ((await $.ui.panes()).some(pane => pane.id === PANE)) await $.ui.close({ id: PANE })
  await $.ui.open({ ...seat, focus: true })
}

/**
 * (A function declaration: the engine follows `$` past an import only into one.)
 * The tab on screen: the tab picked while the panel is open and shown, else null. A closed panel,
 * or one fullscreen no longer shows, keeps its tab but its Git and Docs tabs read nothing.
 */
async function shownPaneTab($: EngineInterface): Promise<PanelTab | null> {
  const tab = await shownTab($)
  if (tab !== 'panel' && tab !== 'git' && tab !== 'docs') return null
  const panes = await $.ui.panes().catch(() => [])

  return panes.some(pane => pane.id === PANE && pane.isShown) ? tab : null
}
