import { atom, read, update } from 'claude-code'
import type { Elements, EngineInterface } from 'claude-code'
import type { FileChange, FileChanges } from '../../types'
import { cutStart } from './git'
import { shortHome } from '../panel/project'
import type { Theme } from '../look/theme'

/**
 * The Files tab: the files Claude changed in this session, a commit or not. Every tool call that
 * changed one is kept by its id; those from before the mod loaded come from the conversation.
 * What a shell command changed is the engine's `bashEditDiff`, an internal field it fills with some
 * models only: without it, just the edit tools' changes are known.
 */
const NONE: FileChanges = { session: '', changes: [] }
const changed = atom({ plugin: 'quick-look', key: 'fileChanges' } as const, NONE)

/** The most changes kept, the newest, and the most rows read back: the engine's own limit. */
const KEPT = 4096

type Hunk = { lines?: unknown }
type Fields = Record<string, unknown>

const fields = (value: unknown): Fields => (typeof value === 'object' && value !== null ? (value as Fields) : {})
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

const countLines = (hunks: unknown) => {
  const lines = list(hunks).flatMap(hunk => list((fields(hunk) as Hunk).lines))
  const starting = (sign: string) => lines.filter(line => typeof line === 'string' && line.startsWith(sign)).length

  return { added: starting('+'), removed: starting('-') }
}

/** The files call `id` changed, read from its result; none for a result of another kind. */
export const changesOf = (id: string, result: unknown): FileChange[] => {
  const { bashEditDiff, filePath, structuredPatch, type, content, staged } = fields(result)
  if (bashEditDiff) {
    const diff = fields(bashEditDiff)
    const [created, deleted] = [new Set(list(diff.createdFiles)), new Set(list(diff.deletedFiles))]
    const stateOf = (path: string, file: Fields = {}): Pick<FileChange, 'state'> =>
      file.deleted || deleted.has(path) ? { state: 'deleted' } : file.created || created.has(path) ? { state: 'new' } : {}
    const shown = list(diff.files).flatMap((entry): FileChange[] => {
      const file = fields(entry)
      const path = file.filePath
      return typeof path === 'string' ? [{ id, path, ...countLines(file.hunks), ...stateOf(path, file) }] : []
    })
    const known = new Set(shown.map(({ path }) => path))
    const more = list(diff.changedFiles).flatMap((path): FileChange[] =>
      typeof path === 'string' && !known.has(path) ? [{ id, path, added: 0, removed: 0, ...stateOf(path) }] : [],
    )
    return [...shown, ...more]
  }

  // An edit tool's: a held edit changed nothing.
  if (typeof filePath !== 'string' || !Array.isArray(structuredPatch) || staged) return []
  if (type !== 'create') return [{ id, path: filePath, ...countLines(structuredPatch) }]
  const text = typeof content === 'string' ? content.replace(/\n$/, '') : ''
  return [{ id, path: filePath, added: text ? text.split('\n').length : 0, removed: 0, state: 'new' }]
}

export type ChangedFile = Pick<FileChange, 'path' | 'added' | 'removed' | 'state'>

/** One row a file, its lines added up over its changes, the latest changed first. */
export const filesOf = (changes: readonly FileChange[]): ChangedFile[] => {
  const files = new Map<string, ChangedFile>()
  for (const { path, added, removed, state } of changes) {
    const before = files.get(path)
    files.delete(path)
    files.set(path, {
      path,
      added: added + (before?.added ?? 0),
      removed: removed + (before?.removed ?? 0),
      // Deleted and made again is a changed file; a new one stays new until it is deleted.
      state: before?.state === 'deleted' && state === 'new' ? undefined : (state ?? (before?.state === 'new' ? 'new' : undefined)),
    })
  }
  return [...files.values()].reverse()
}

/** A call completed: keeps what it changed. */
export async function noteFiles($: EngineInterface, id: string | undefined, result: unknown) {
  const now = id ? changesOf(id, result) : []
  if (now.length === 0) return
  const session = await $.session.id()
  await update($, changed, kept => {
    const changes = kept.session === session ? kept.changes : []
    return changes.some(change => change.id === id) ? kept : { session, changes: [...changes, ...now].slice(-KEPT) }
  })
}

// Whether another conversation may have begun since the changes were read back from it.
let isStale = true

export const staleFiles = () => {
  isStale = true
}

/** On the panel's timer: reads back the changes made before the mod loaded, or in a resumed session. */
export async function pollFiles($: EngineInterface) {
  if (!isStale) return
  isStale = false
  const [session, messages] = await Promise.all([$.session.id(), $.session.messages({ last: KEPT }).catch(() => null)])
  const past = (Array.isArray(messages) ? messages : []).flatMap(({ toolResults }) =>
    (toolResults ?? []).flatMap(({ tool_use_id, result }) => changesOf(tool_use_id, result)),
  )
  await update($, changed, kept => {
    const changes = kept.session === session ? kept.changes : []
    const known = new Set(changes.map(({ id }) => id))
    const missed = past.filter(({ id }) => !known.has(id))
    return kept.session === session && missed.length === 0 ? kept : { session, changes: [...missed, ...changes].slice(-KEPT) }
  })
}

/** The card's rows, `columns` wide, paths shown from `root` or the home folder; null while nothing changed. */
export async function fileRows({ Text }: Pick<Elements['terminal'], 'Text'>, $: EngineInterface, theme: Theme, columns: number, root: string, home: string) {
  const files = filesOf((await read($, changed)).changes)
  if (files.length === 0) return null

  const rows = files.map(({ path, added, removed, state }) => {
    const counts = [
      ...(state ? [{ text: state, color: state === 'new' ? theme.accent : theme.muted }] : []),
      ...(added ? [{ text: `+${added}`, color: 'green' }] : []),
      ...(removed ? [{ text: `-${removed}`, color: theme.error }] : []),
    ]
    const width = counts.reduce((sum, { text }) => sum + text.length + 1, 0)
    const room = Math.max(1, columns - width)
    const shown = cutStart(root && path.startsWith(`${root}/`) ? path.slice(root.length + 1) : shortHome(path, home), room)

    return (
      <Text key={path} wrap="truncate-end">
        {shown.padEnd(room)}
        {counts.map(({ text, color }) => (
          <Text key={text} color={color}>{` ${text}`}</Text>
        ))}
      </Text>
    )
  })
  return { rows, note: `${files.length}` }
}
