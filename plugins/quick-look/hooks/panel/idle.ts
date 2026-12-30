import type { EngineInterface } from 'claude-code'
import type { BacklogView, TodoTask } from '../../types'
import { boardNow } from './backlog'
import { projectStatus } from './project'
import { planNow } from '../tabs/todo'

/** What the message is made of; `files` is null outside a git work tree. */
type IdleState = { plan: readonly TodoTask[]; board: BacklogView | null; files: number | null }

// The count picks the phrase: it changes with the situation, not with each redraw.
const pick = (count: number, phrases: readonly string[]) => phrases[count % phrases.length]!

/** What waits for the person, the most pressing first. */
export const idleMessage = ({ plan, board, files }: IdleState): string => {
  const open = plan.filter(task => task.status !== 'done')
  const blocked = open.find(task => task.status === 'blocked')
  if (blocked) return `blocked: ${blocked.title}`
  if (open.length > 0) {
    const steps = `${open.length} todo ${open.length === 1 ? 'step' : 'steps'}`

    return pick(open.length, [`${steps} left`, `still ${steps} to go`])
  }

  const column = board?.columns.filter(each => each.tasks.length > 0).at(-1)
  const task = column?.tasks[0]
  if (column && task) {
    const id = Number(task.id.replace(/\D/g, ''))
    // With the middle columns empty the board lists its first one, and counts only the last.
    if (board?.counts.length === 1) return pick(id, [`next: ${task.id}`, `ready when you are · next: ${task.id}`])

    return pick(id, [`${task.id} in ${column.status}`, `${task.id} is waiting in ${column.status}`])
  }

  if (files === null) return 'waiting for input'
  if (files > 0) {
    const changed = `${files} ${files === 1 ? 'file' : 'files'}`

    return pick(files, [`${changed} to commit`, `${changed} still uncommitted`])
  }

  return 'all clean · what is next?'
}

/** (A function declaration: the engine follows `$` past an import only into one.) */
export async function readIdleMessage($: EngineInterface): Promise<string> {
  const [plan, board, project] = await Promise.all([planNow($), boardNow($), projectStatus($)])

  return idleMessage({ plan, board, files: project?.branch ? project.files : null })
}
