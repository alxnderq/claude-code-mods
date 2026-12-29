import { atom, read, update } from 'claude-code'
import type { Elements, EngineInterface } from 'claude-code'
import type { HelperRow, HelperView } from '../../types'
import { formatDuration } from '../transcript/opencode'
import { isSame } from '../same'
import type { Theme } from '../look/theme'

/**
 * The agents this terminal started with `hc run` (herdr-core), in the AGENTS card: programs of their
 * own that `$.agent.list()` knows nothing about. `hc` is only asked, on the panel's timer, and only
 * inside one of its terminals; the state is written when it changed.
 */
const helpers = atom({ plugin: 'quick-look', key: 'helpers' } as const, { rows: [], hidden: 0 } as { rows: HelperRow[]; hidden: number })
const opened = atom({ plugin: 'quick-look', key: 'helperView' } as const, null as HelperView | null)

/** The agents listed, those at work first, and the rows of screen an open one shows. */
const SHOWN = 6
const TAIL = 8
/** Rows of history read above the screen, for a tail once its blank rows are left out. */
const HISTORY = 40
const KEPT = 200
/** How long a closed agent can still be read before `hc` is told to remove it. */
const EXPIRES_MS = 30 * 60_000

/** Agents a wrapper (`env`, a script) may start: named by the command line rather than the wrapper. */
const KNOWN = new Set(['agy', 'aider', 'claude', 'codex', 'copilot', 'crush', 'cursor-agent', 'gemini', 'gentle-shell', 'goose', 'opencode', 'pi', 'qwen'])

/** A terminal of `hc ls --all`, the fields read here. */
export type Terminal = {
  address: string
  agent?: string
  name?: string
  parent?: string
  state?: string
  status?: string
  reason?: string
  exit_code?: number
  signal?: number
  turn?: number
}

type Details = { argv?: unknown; created_ms?: unknown; finished_ms?: unknown; title?: unknown }

/** Closing an agent once it is done kills its program, so only one that left by itself with an error failed. */
export const markOf = ({ state, status, reason, exit_code }: Terminal): HelperRow['mark'] => {
  if (state === 'finished') return reason === 'exited' && exit_code ? 'failed' : 'closed'
  if (status === 'working' || status === 'blocked') return status

  return status === 'error' ? 'failed' : 'waiting'
}

export const programOf = (argv: unknown, fallback: string): string => {
  const names = (Array.isArray(argv) ? argv : []).flatMap(arg => (typeof arg === 'string' && !arg.includes('=') ? [arg.split('/').at(-1)!] : []))

  return names.find(name => KNOWN.has(name)) ?? fallback
}

/** The last `count` rows of a screen that say something. */
export const tailOf = (screen: string, count: number): string[] =>
  screen
    .replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '')
    .split('\n')
    .map(line => line.trimEnd().slice(0, KEPT))
    .filter(line => /[^\s\u2500-\u259f]/.test(line) && !line.startsWith('[hc] '))
    .slice(-count)

async function runHc($: EngineInterface, args: string[]): Promise<string | null> {
  const run = await $.process.run(['hc', ...args], { timeoutMs: 3000 }).catch(() => null)

  return run?.exitCode === 0 ? run.stdout : null
}

async function askHc<T>($: EngineInterface, args: string[]): Promise<T | null> {
  const text = await runHc($, [...args, '--json'])
  try {
    return text ? (JSON.parse(text) as T) : null
  } catch {
    return null
  }
}

async function readTail($: EngineInterface, id: string) {
  const screen = await runHc($, ['read', '--lines', `${HISTORY}`, id])

  return screen === null ? null : tailOf(screen, TAIL)
}

// What each terminal said of itself, asked again when it moved on.
const details = new Map<string, { at: string; said: Details }>()
let isBusy = false

async function detailsOf($: EngineInterface, terminal: Terminal): Promise<Details> {
  const at = [terminal.state, terminal.status, terminal.turn].join()
  const known = details.get(terminal.address)
  if (known?.at === at) return known.said
  const said = await askHc<Details>($, ['get', terminal.address])
  if (said) details.set(terminal.address, { at, said })

  return said ?? known?.said ?? {}
}

/** Ended on purpose or cleanly. A crash or a lost host shows as closed in the card, but is kept. */
const endedWell = ({ state, reason, exit_code }: Terminal) =>
  state === 'finished' && (reason === 'killed' || (reason === 'exited' && exit_code === 0))

const isExpired = ({ finished_ms }: Details, now: number) => typeof finished_ms === 'number' && now - finished_ms >= EXPIRES_MS

/**
 * Removes from `hc` the agents that ended well `EXPIRES_MS` ago, their screen and history with
 * them, and gives those left. Those of another machine and the one open in the card stay.
 */
async function removeExpired($: EngineInterface, terminals: Terminal[], now: number): Promise<Terminal[]> {
  const kept = await Promise.all(
    terminals.map(async terminal => {
      const { address } = terminal
      if (!endedWell(terminal) || address.includes('/') || !isExpired(await detailsOf($, terminal), now)) return terminal
      // Asked again: what was kept may be from before the terminal was recovered.
      const said = await askHc<Details>($, ['get', address])
      if (!said || !isExpired(said, now) || (await read($, opened))?.id === address) return terminal
      if ((await runHc($, ['rm', address])) === null) return terminal
      details.delete(address)

      return null
    }),
  )

  return kept.filter(terminal => terminal !== null)
}

async function readHelpers($: EngineInterface) {
  const own = await $.env.get('HC_TERMINAL_ID')
  if (!own || !/^t\w+$/.test(own)) return
  const [list, now] = await Promise.all([askHc<{ terminals?: Terminal[] }>($, ['ls', '--all']), $.clock.now()])
  if (!Array.isArray(list?.terminals)) return

  // `hc` lists the oldest first.
  const children = list.terminals.filter(({ parent }) => parent === own).reverse()
  const all = await removeExpired($, children, now)
  const ordered = [...all.filter(({ state }) => state !== 'finished'), ...all.filter(({ state }) => state === 'finished')]
  const rows = await Promise.all(
    ordered.slice(0, SHOWN).map(async (terminal): Promise<HelperRow> => {
      const { argv, created_ms, finished_ms, title } = await detailsOf($, terminal)
      const end = typeof finished_ms === 'number' ? finished_ms : now

      return {
        id: terminal.address,
        name: terminal.name ?? terminal.address,
        program: programOf(argv, terminal.agent ?? ''),
        mark: markOf(terminal),
        elapsed: typeof created_ms === 'number' ? formatDuration(Math.max(0, end - created_ms)) : '',
        // An agent's own mark before its title is left out.
        title: typeof title === 'string' ? title.replace(/^[^\p{L}\p{N}]*(?:π\s*-\s*)?/u, '').trim().slice(0, KEPT) : '',
      }
    }),
  )
  const next = { rows, hidden: Math.max(0, all.length - SHOWN) }
  if (!isSame(await read($, helpers), next)) await update($, helpers, () => next)

  // An open one that is still going is read again.
  const view = await read($, opened)
  if (!view || !rows.some(({ id, mark }) => id === view.id && mark !== 'closed')) return
  const lines = await readTail($, view.id)
  if (lines && lines.join('\n') !== view.lines.join('\n')) await update($, opened, was => (was?.id === view.id ? { id: view.id, lines } : was))
}

export async function pollHelpers($: EngineInterface) {
  if (isBusy) return
  isBusy = true
  try {
    await readHelpers($)
  } finally {
    isBusy = false
  }
}

async function toggle($: EngineInterface, id: string) {
  if ((await read($, opened))?.id === id) return update($, opened, () => null)
  // Open before its screen is read, so it is not removed as expired meanwhile.
  await update($, opened, () => ({ id, lines: [] }))
  const lines = await readTail($, id)

  return update($, opened, was => (was?.id === id ? { id, lines: lines ?? ['hc has no screen of it any more'] } : was))
}

const MARKS: Record<HelperRow['mark'], string> = { working: '◐', blocked: '!', waiting: '●', failed: '✗', closed: '■' }

/** The card's rows, `columns` wide, and how many are at work; none for a terminal that started none. */
export async function helperRows({ Button, Text }: Pick<Elements['terminal'], 'Button' | 'Text'>, $: EngineInterface, theme: Theme, columns: number) {
  const [{ rows, hidden }, view] = await Promise.all([read($, helpers), read($, opened)])
  const colors = { working: theme.accent, blocked: theme.error, waiting: 'green', failed: theme.error, closed: theme.muted }

  const drawn = rows.flatMap(({ id, name, program, mark, elapsed, title }) => {
    const end = mark === 'blocked' ? 'needs you' : elapsed
    const room = Math.max(1, columns - 3 - end.length)
    const [who, what] = [name.slice(0, room), `  ${program}`]
    const isOpen = view?.id === id

    return [
      <Button key={`helper:${id}`} plain onPress={() => toggle($, id)}>
        <Text wrap="truncate-end">
          <Text color={colors[mark]}>{`${MARKS[mark]} `}</Text>
          <Text bold={mark !== 'closed'}>{who}</Text>
          <Text color={theme.muted}>{`${what.slice(0, room - who.length).padEnd(room - who.length)} ${end}`}</Text>
        </Text>
      </Button>,
      ...(isOpen && title ? [<Text key={`title:${id}`} wrap="truncate-end">{'  '}<Text>{title}</Text></Text>] : []),
      ...(isOpen
        ? view.lines.map((line, i) => <Text key={`tail:${id}:${i}`} wrap="truncate-end" color={theme.muted}>{'  '}<Text>{line}</Text></Text>)
        : []),
    ]
  })
  if (hidden > 0) drawn.push(<Text key="helpers:hidden" color={theme.muted}>{`… ${hidden} earlier`}</Text>)

  return { rows: drawn, atWork: rows.filter(({ mark }) => mark === 'working' || mark === 'blocked').length }
}
