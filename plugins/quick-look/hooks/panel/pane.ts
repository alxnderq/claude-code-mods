import type { EngineInterface } from 'claude-code'
import { trackBacklog } from './backlog'
import { projectStatus } from './project'
import { shownTab } from '../tabs/tabs'
import type { PanelTab } from '../../types'

/** What the panel's hooks do with the engine beyond drawing: its pane, and the looks at the board. */

export const PANE = 'quick-look-status'

/** A backlog or git command, an edit of a backlog file, or a Backlog MCP tool. */
export function mayMoveTasks(tool: string, input: Record<string, unknown>) {
  if (tool === 'Bash') return /\b(backlog|git)\b/.test(String(input.command))
  if (tool === 'Edit' || tool === 'Write') return String(input.file_path).includes('/backlog/')

  return tool.startsWith('mcp__backlog__')
}

/** Looks for tasks moved on the project's board; `isOwn` takes them as Claude's own. */
export async function lookAtBacklog($: EngineInterface, isOwn = false) {
  const root = (await projectStatus($))?.root
  if (root) await trackBacklog($, root, isOwn)
}

/** (A function declaration: the engine follows `$` only into one.) Closes the panel, and the mark that empties the status line. */
export async function closeBoxed($: EngineInterface, mark: string): Promise<void> {
  await $.ui.close({ id: PANE }).catch(() => undefined)
  if (mark) await $.process.run(['rm', '-f', mark], { timeoutMs: 5000 }).catch(() => null)
}

/**
 * (A function declaration: the engine follows `$` past an import only into one.)
 * The directory the session was started in, which the project's docs index and notes are kept under.
 * `cwd` is where the session stands: a subdirectory when the plugin is reloaded from one.
 */
export async function readProjectDir($: EngineInterface, cwd: string): Promise<string> {
  const env = await $.process.hookEnv().catch((): Record<string, string> => ({}))

  return env.CLAUDE_PROJECT_DIR || cwd
}

/**
 * (A function declaration: the engine follows `$` past an import only into one.)
 * Opens the panel with the keys. Opening an id that is already open only retitles it and does not
 * grant them: close it first.
 */
export async function openFocused($: EngineInterface, seat: Parameters<EngineInterface['ui']['open']>[0]) {
  if ((await $.ui.panes()).some(pane => pane.id === PANE)) await $.ui.close({ id: PANE })
  await $.ui.open({ ...seat, focus: true })
}

/**
 * (A function declaration: the engine follows `$` past an import only into one.)
 * The tab on screen: the tab picked while the panel is open and shown, else null. A closed panel,
 * or one fullscreen no longer shows, keeps its tab but its Git and Docs tabs read nothing.
 */
export async function shownPaneTab($: EngineInterface): Promise<PanelTab | null> {
  const tab = await shownTab($)
  if (tab !== 'panel' && tab !== 'git' && tab !== 'docs') return null
  const panes = await $.ui.panes().catch(() => [])

  return panes.some(pane => pane.id === PANE && pane.isShown) ? tab : null
}
