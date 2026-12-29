import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { ProjectStatus } from '../../types'
import { iconOn, ICONS } from '../look/icons'
import { isSame } from '../same'
import { readManifest } from './manifest'
import type { Section } from './rows'
import type { Theme } from '../look/theme'

/**
 * What the panel says about the session's project: its directory and the session's title at the top,
 * and where that is a git work tree, the CHANGES card with the branch and the uncommitted changes. Git runs after a tool that may
 * have changed it, and on the status panel's timer, never a timer of its own: when the status line
 * input changes (a new turn, another directory) and otherwise every GIT_EVERY ticks, so edits made outside the session show up too. The result is
 * kept in `$.state` and written only when it changed, so an idle panel is not redrawn.
 */
export const GIT_EVERY = 10

const project = atom({ plugin: 'quick-look', key: 'project' } as const, null as ProjectStatus | null)
const title = atom({ plugin: 'quick-look', key: 'title' } as const, '')

/** `$HOME` and what is under it as `~`. */
export const shortHome = (dir: string, home: string) =>
  dir === home ? '~' : dir.startsWith(`${home}/`) ? `~${dir.slice(home.length)}` : dir

/** The directory the status line input names (`workspace.current_dir`, then `cwd`), `fallback` without one. */
export const inputDir = (json: string, fallback: string): string => {
  try {
    const input = JSON.parse(json) as { workspace?: { current_dir?: unknown }; cwd?: unknown }
    const dir = input.workspace?.current_dir ?? input.cwd
    return typeof dir === 'string' && dir ? dir : fallback
  } catch {
    return fallback
  }
}

/**
 * `git status --porcelain=v2 --branch` as the branch (null outside a work tree) and the number of
 * files with changes: changed, renamed, unmerged and untracked entries alike.
 */
export const parseStatus = (stdout: string): { branch: string | null; files: number } => {
  let branch: string | null = null
  let files = 0
  for (const line of stdout.split('\n')) {
    if (line.startsWith('# branch.head ')) branch = line.slice('# branch.head '.length).trim()
    else if (/^[12u?] /.test(line)) files++
  }
  return { branch, files }
}

/** `git diff --numstat` as lines added and deleted; a binary file (`-`) counts none. */
export const parseNumstat = (stdout: string): { added: number; deleted: number } =>
  stdout.split('\n').reduce(
    (sum, line) => {
      const [added, deleted] = line.split('\t').map(Number)
      return {
        added: sum.added + (Number.isFinite(added) ? added! : 0),
        deleted: sum.deleted + (Number.isFinite(deleted) ? deleted! : 0),
      }
    },
    { added: 0, deleted: 0 },
  )

/**
 * (A function declaration: the engine follows `$` past an import only into one.)
 * Runs git in `dir` as every reader of the panel does: with no optional locks, so a read never
 * takes the index lock, and with a 5 s limit. A git that cannot run answers null.
 */
export async function runGit($: EngineInterface, dir: string, args: string[]) {
  return $.process.run(['git', '--no-optional-locks', '-C', dir, ...args], { timeoutMs: 5000 }).catch(() => null)
}

/**
 * A poll of `work` that never runs twice at once and drops none: one asked while `work` runs makes
 * it run once more when it is done, however many were asked.
 */
export const coalesce = (work: () => Promise<void>) => {
  let isBusy = false
  let isStale = false

  const poll = async (): Promise<void> => {
    if (isBusy) {
      isStale = true
      return
    }
    isBusy = true
    try {
      await work()
    } finally {
      isBusy = false
    }
    if (isStale) {
      isStale = false
      await poll()
    }
  }
  return poll
}

const lastPart = (path: string) => path.split('/').filter(Boolean).at(-1)

/**
 * `git rev-parse --git-dir --git-common-dir --show-toplevel` as the repository's name, the linked
 * worktree's when in one, and the top directory. Outside a repository name and root are the directory's.
 */
export const parseRepo = (stdout: string, dir: string): { name: string; worktree: string | null; root: string } => {
  const [own, common, top] = stdout.split('\n')
  if (!own?.startsWith('/') || !common?.startsWith('/') || !top?.startsWith('/')) return { name: lastPart(dir) ?? '/', worktree: null, root: dir }
  if (own === common) return { name: lastPart(top) ?? '/', worktree: null, root: top }

  // `app/.git`, or a bare `app.git`.
  const repository = common.replace(/\/\.git$/, '').replace(/\.git$/, '')
  return { name: lastPart(repository) ?? '/', worktree: lastPart(top) ?? null, root: top }
}

/**
 * The `owner/repo` of a remote's address, `git@host:owner/repo.git` or a URL; null for a local path.
 * Only those two names are kept, so credentials written in the address are never shown.
 */
export const parseRemote = (stdout: string): string | null => {
  const found = /^(?:[a-z+]+:\/\/[^/]+\/|(?:[^/@\s]+@)?[^/:\s]{2,}:(?!\/\/))(.+?)(?:\.git)?\/?$/.exec(stdout.trim())
  const names = found?.[1]?.split('/').filter(Boolean) ?? []
  return names.length < 2 ? null : names.slice(-2).join('/')
}

/**
 * Reads git in `dir`. Untracked files count as changed files, their lines not counted (numstat
 * against HEAD knows tracked files only). A repository with no commit yet has a branch and files
 * but no line counts; outside a work tree, or with no git at all, only the directory is known.
 */
async function readGit($: EngineInterface, dir: string): Promise<ProjectStatus> {
  const git = (args: string[]) => runGit($, dir, args)
  const [status, numstat, repo, origin] = await Promise.all([
    git(['status', '--porcelain=v2', '--branch', '--untracked-files=all']),
    git(['diff', '--numstat', 'HEAD']),
    git(['rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir', '--show-toplevel']),
    git(['remote', 'get-url', 'origin']),
  ])
  const { branch, files } = status?.exitCode === 0 ? parseStatus(status.stdout) : { branch: null, files: 0 }
  const { added, deleted } = branch !== null && numstat?.exitCode === 0 ? parseNumstat(numstat.stdout) : { added: 0, deleted: 0 }

  const remote = origin?.exitCode === 0 ? parseRemote(origin.stdout) : null
  const names = parseRepo(repo?.exitCode === 0 ? repo.stdout : '', dir)
  const pkg = await readManifest($, names.root)
  return { dir, ...names, remote, pkg, branch, files: branch === null ? 0 : files, added, deleted }
}

/**
 * At `session.start`: answers the poll that brings the project up to date, in `dir` when given
 * (the status line input named one), in the last directory otherwise. A poll that comes while git
 * runs is not dropped: git runs once more when the first is done.
 */
export function startProject($: EngineInterface, cwd: string) {
  let dir = cwd

  const run = coalesce(async () => {
    const status = await readGit($, dir)
    if (!isSame(await read($, project), status)) await update($, project, () => status)
  })
  return (next?: string): Promise<void> => {
    if (next) dir = next
    return run()
  }
}

/** The project as the panel draws it; null before git has first been read. */
export async function projectStatus($: EngineInterface): Promise<ProjectStatus | null> {
  return read($, project)
}

/** The title among a transcript's last lines: the one the person gave, or the last Claude Code found. */
export const titleOf = (text: string): string | undefined => {
  let given: string | undefined
  let found: string | undefined
  for (const line of text.split('\n')) {
    if (!line.includes('-title"')) continue
    try {
      const entry = JSON.parse(line) as { type?: unknown; customTitle?: unknown; aiTitle?: unknown }
      if (entry.type === 'custom-title' && typeof entry.customTitle === 'string') given = entry.customTitle
      if (entry.type === 'ai-title' && typeof entry.aiTitle === 'string') found = entry.aiTitle
    } catch {
      // A line cut by the read.
    }
  }
  return given ?? found
}

/** Bytes read from the end of the transcript, where Claude Code writes the title again and again. */
const TITLE_BYTES = 262_144

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

/** The title the settings hooks carry: one the person gave. */
export async function noteTitle($: EngineInterface, given: string | undefined) {
  if (given) await update($, title, () => oneLine(given))
}

// The transcript the title was last read from, and its size then.
let titledFrom = ''
let titledAt = -1

/**
 * On the panel's timer: reads the title again once the transcript has grown, so a /rename shows with
 * no prompt sent. Another conversation starts with no title until its transcript holds one.
 */
export async function pollTitle($: EngineInterface) {
  const path = (await $.session.info()).transcriptPath
  if (!path) return
  const size = (await $.fs.stat(path).catch(() => null))?.size ?? -1
  if (path === titledFrom && size === titledAt) return
  const isOther = titledFrom !== '' && path !== titledFrom
  titledFrom = path
  titledAt = size

  const read = size < 0 ? null : await $.process.run(['tail', '-c', `${TITLE_BYTES}`, path], { timeoutMs: 2000 }).catch(() => null)
  const found = read?.exitCode === 0 ? titleOf(read.stdout) : undefined
  const next = found ? oneLine(found) : isOther ? '' : null
  const held = (await $.state.get({ plugin: 'quick-look', key: 'title' })).value ?? ''
  if (next !== null && next !== held) await update($, title, () => next)
}

export async function sessionTitle($: EngineInterface): Promise<string> {
  return read($, title)
}

/** The CHANGES card; nothing outside a git work tree. */
export const changesSection = (project: ProjectStatus | null, theme: Theme, surface = 'terminal'): Section | null => {
  if (project === null || project.branch === null) return null
  const icon = iconOn(surface, ICONS.branch)
  const branch = [
    ...(icon ? [{ text: `${icon} `, color: theme.accent }] : []),
    { text: project.branch, bold: true },
  ]
  if (project.files === 0) return { heading: 'CHANGES', note: 'clean', rows: [branch] }

  return {
    heading: 'CHANGES',
    note: `${project.files} ${project.files === 1 ? 'file' : 'files'}`,
    rows: [[...branch, { text: '  ' }, { text: `+${project.added}`, color: 'green' }, { text: ' ' }, { text: `-${project.deleted}`, color: theme.error }]],
  }
}
