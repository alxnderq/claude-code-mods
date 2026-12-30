import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { BacklogView } from '../../types'
import { isSame } from '../same'
import type { Section, Span } from './rows'
import type { Theme } from '../look/theme'

/**
 * The BACKLOG card: a project's Backlog.md tasks, read from its files and never written. The
 * columns between the first and the last are listed, those two only counted, under the names the
 * project gave them; while the middle ones are empty, the first is listed in their place.
 */
export const BACKLOG_MS = 5000
/** Tasks listed of one column. */
const SHOWN = 4

const backlog = atom({ plugin: 'quick-look', key: 'backlog' } as const, null as BacklogView | null)

const unquote = (value: string) => {
  const text = value.trim()
  if (text.startsWith("'") && text.endsWith("'")) return text.slice(1, -1).replace(/''/g, "'")
  if (text.startsWith('"') && text.endsWith('"')) return text.slice(1, -1).replace(/\\"/g, '"')
  return text
}

/** A frontmatter value of one line, or a block (`>-`) folded into one. */
const field = (lines: string[], key: string): string => {
  const at = lines.findIndex(line => line.startsWith(`${key}:`))
  if (at < 0) return ''
  const value = lines[at]!.slice(key.length + 1).trim()
  if (!/^[>|]/.test(value)) return unquote(value)

  const rest = lines.slice(at + 1)
  const end = rest.findIndex(line => !line.startsWith(' '))
  return rest.slice(0, end < 0 ? rest.length : end).map(line => line.trim()).join(' ')
}

/** The id, title and status in a task file's frontmatter; null for any other file. */
export const parseTask = (text: string): { id: string; title: string; status: string } | null => {
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1]?.split(/\r?\n/)
  if (!front) return null
  const [id, title, status] = [field(front, 'id'), field(front, 'title'), field(front, 'status')]

  return id && status ? { id: id.toUpperCase(), title, status } : null
}

/** The column names of `backlog/config.yml`, in board order. */
export const parseStatuses = (config: string): string[] =>
  (/^statuses:\s*\[(.*)\]/m.exec(config)?.[1] ?? '').split(',').map(unquote).filter(Boolean)

const number = (id: string) => Number(/\d+(\.\d+)?$/.exec(id)?.[0] ?? 0)

/** The column names and the tasks by number of the backlog at `root`; null where there is none. */
async function readTasks($: EngineInterface, root: string) {
  const dir = `${root}/backlog`
  const statuses = parseStatuses(await $.fs.read(`${dir}/config.yml`).then(String, () => ''))
  if (statuses.length < 3) return null

  const entries = await $.fs.list(`${dir}/tasks`).catch(() => null)
  const files = (entries ?? []).map(entry => entry.name).filter(name => name.endsWith('.md'))
  const parsed = await Promise.all(
    files.map(async file => {
      const task = parseTask(await $.fs.read(`${dir}/tasks/${file}`).then(String, () => ''))
      return task && { ...task, file }
    }),
  )
  return { statuses, isListed: entries !== null, files: new Set(files), tasks: parsed.filter(task => task !== null).sort((a, b) => number(a.id) - number(b.id)) }
}

/** The board of the project at `root`; null where it has no backlog. */
async function readBoard($: EngineInterface, root: string): Promise<BacklogView | null> {
  const read = await readTasks($, root)
  if (!read) return null

  const { statuses, tasks } = read
  const inColumn = (status: string) => tasks.filter(task => task.status === status)

  const [first, last] = [statuses[0]!, statuses.at(-1)!]
  const column = (status: string) => ({ status, tasks: inColumn(status).map(({ id, title }) => ({ id, title })) })
  const isIdle = statuses.slice(1, -1).every(status => inColumn(status).length === 0)

  return {
    columns: (isIdle ? [first] : statuses.slice(1, -1)).map(column),
    counts: (isIdle ? [last] : [first, last]).map(status => ({ status, count: inColumn(status).length })),
  }
}

/** (A function declaration: the engine follows `$` past an import only into one.) */
export async function pollBacklog($: EngineInterface, root: string) {
  const next = await readBoard($, root)
  if (!isSame(await read($, backlog), next)) await update($, backlog, () => next)
}

/** The statuses as last looked at, and the moves since that no backlog command of Claude's made. */
let seen: { root: string; tasks: Map<string, { status: string; file: string }> } | null = null
const moved = new Map<string, { title: string; from: string; to: string }>()

/** Looks at the board again; `isOwn` takes what changed as Claude's own doing. */
export async function trackBacklog($: EngineInterface, root: string, isOwn = false) {
  const read = await readTasks($, root)
  // A listing that failed says nothing of the tasks: it counts as no look, and what is held stays.
  if (!read?.isListed) return

  const held = seen?.root === root ? seen.tasks : null
  if (!held) moved.clear()
  else {
    for (const { id, title, status } of read.tasks) {
      const before = held.get(id)?.status
      if (before === undefined || before === status) continue
      // Claude moved it again: what was waiting to be said is no longer where the task is.
      if (isOwn) {
        moved.delete(id)
        continue
      }

      const from = moved.get(id)?.from ?? before
      if (from === status) moved.delete(id)
      else moved.set(id, { title, from, to: status })
    }
  }
  // A task whose file is still there but could not be read is kept, to be compared at the next look;
  // one that left the board is forgotten, so its number reused is no move.
  const unread = [...(held ?? [])].filter(([, task]) => read.files.has(task.file))
  seen = { root, tasks: new Map([...unread, ...read.tasks.map(({ id, status, file }) => [id, { status, file }] as const)]) }
}

/** What to say beside a prompt of the tasks moved, once; nothing when none were. */
export function takeBacklogMoves(): string | null {
  if (moved.size === 0) return null

  const list = [...moved].map(([id, { title, from, to }]) => `${id} "${title}" (${from} → ${to})`).join(', ')
  moved.clear()

  return `Backlog tasks moved since your last look, not by you: ${list}. Tell the user you saw it; do not check criteria or change statuses on this alone.`
}

/** The card's rows, each column's name over its tasks; null where there is no backlog. */
export async function backlogSection($: EngineInterface, theme: Theme): Promise<Section | null> {
  const board = await read($, backlog)
  if (!board) return null

  const listed = board.columns.filter(column => column.tasks.length > 0)
  const counts = board.counts.map(({ status, count }) => `${count} ${status}`).join(' · ')
  const rows: Span[][] = listed
    .flatMap(({ status, tasks }) => [
      [{ text: `${status} ${tasks.length}`, color: theme.accent }],
      ...tasks.slice(0, SHOWN).map(task => [{ text: `  ${task.id} ${task.title}` }]),
      ...(tasks.length > SHOWN ? [[{ text: `  … ${tasks.length - SHOWN} more`, color: theme.muted }]] : []),
    ])
  rows.push([{ text: counts, color: theme.muted }])
  const foldedNote = listed.map(({ status, tasks }) => `${tasks.length} ${status}`).join(' · ') || counts

  return { heading: 'BACKLOG', foldedNote, rows }
}

/** The board as last read; null where there is no backlog. */
export async function boardNow($: EngineInterface) {
  return read($, backlog)
}
