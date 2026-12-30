import { atom, read, update } from 'claude-code'
import type { Elements, EngineInterface } from 'claude-code'
import type { TodoTask } from '../../types'
import type { Theme } from '../look/theme'

/**
 * The Todo tab: the plan of the work at hand, which Claude writes and ticks through the `todo` tool.
 * It is kept with the conversation (`lasts`): a resume or a compaction keeps it, a rewind puts back
 * what stood there and `/clear` starts without it.
 */
const plan = atom({ plugin: 'quick-look', key: 'plan' } as const, [] as TodoTask[])

/** Tool calls Claude makes with steps to do and no word on the list before it is reminded, once. */
const QUIET_CALLS = 10
const REMINDER = `The todo list has not changed in a while. Check that it still matches the work and update it with the todo tool where it does not. Mark nothing done that was not checked.`

/** The tool's short name, and as the model calls it: `mcp__<plugin>__<name>`. */
export const TODO_TOOL_NAME = 'todo'
export const TODO_TOOL = `mcp__quick-look__${TODO_TOOL_NAME}`

const STATUSES = ['pending', 'in_progress', 'blocked', 'done'] as const

export const TODO_TOOL_DESCRIPTION = [
  'Keep the plan of the current work, shown to the user in the Todo tab of the status panel.',
  'Use it for work of three steps or more, not for a question or a small change.',
  'write: set the whole list, in order; an empty list clears it. add: append one task. update: change one task by its number.',
  'Keep one task in_progress while you work, mark it done once it is finished and checked, and use blocked only for what waits on something outside the list, with a note that says what.',
].join(' ')

const TITLE = { type: 'string', description: 'A short imperative title, such as "Write the parser"' }
const STATUS = { type: 'string', enum: STATUSES, description: 'pending when left out of a new task' }
const NOTE = { type: 'string', description: 'What is happening now (in_progress) or what it waits for (blocked, required)' }

export const TODO_TOOL_SCHEMA = {
  type: 'object',
  properties: {
    action: { type: 'string', enum: ['write', 'add', 'update'] },
    tasks: {
      type: 'array',
      description: 'write: the whole list, in order',
      items: { type: 'object', properties: { title: TITLE, status: STATUS, note: NOTE }, required: ['title'] },
    },
    number: { type: 'integer', description: "update: the task's number in the list, from 1" },
    title: TITLE,
    status: STATUS,
    note: NOTE,
  },
  required: ['action'],
} as const

/** The line the session start hands the model, as the tool may wait behind ToolSearch. */
export const todoHintOf = (tool: string) =>
  `Todo: for work of three steps or more, keep its plan with the ${tool} tool, which the user follows in the status panel: write the steps before starting and update each as it moves. Skip it for questions and small changes.`

const line = (value: unknown): string => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '')
const isStatus = (value: unknown): value is TodoTask['status'] => STATUSES.includes(value as TodoTask['status'])

type Built = { task: TodoTask; error?: undefined } | { task?: undefined; error: string }

const build = (input: Record<string, unknown>): Built => {
  const [title, note] = [line(input.title), line(input.note)]
  const status = input.status ?? 'pending'
  if (!title) return { error: 'a task needs a title' }
  if (!isStatus(status)) return { error: `unknown status "${String(status)}": use ${STATUSES.join(', ')}` }
  if (status === 'blocked' && !note) return { error: 'a blocked task needs a note that says what it waits for' }

  return { task: { title, status, ...(note ? { note } : {}) } }
}

/** The list after a call, or why it stays as it is. */
export const applyTodo = (
  tasks: readonly TodoTask[],
  input: Record<string, unknown>,
): { tasks: TodoTask[]; error?: undefined } | { tasks?: undefined; error: string } => {
  if (input.action === 'write') {
    if (!Array.isArray(input.tasks)) return { error: 'write needs tasks' }
    const built = input.tasks.map(task => build(typeof task === 'object' && task !== null ? task : {}))
    const wrong = built.find(({ error }) => error)?.error

    return wrong ? { error: wrong } : { tasks: built.flatMap(({ task }) => task ?? []) }
  }
  if (input.action === 'add') {
    const { task, error } = build(input)

    return task ? { tasks: [...tasks, task] } : { error }
  }
  if (input.action !== 'update') return { error: 'action is write, add or update' }

  const at = Number(input.number) - 1
  const before = tasks[at]
  if (!before) return { error: `there is no task ${String(input.number)}: the list has ${tasks.length}` }
  if (input.title === undefined && input.status === undefined && input.note === undefined) return { error: 'update needs a title, a status or a note' }
  // A note is about the status it came with.
  const hasMoved = input.status !== undefined && input.status !== before.status
  const { task, error } = build({ title: input.title ?? before.title, status: input.status ?? before.status, note: input.note ?? (hasMoved ? undefined : before.note) })

  return task ? { tasks: tasks.map((each, i) => (i === at ? task : each)) } : { error }
}

const countDone = (tasks: readonly TodoTask[]) => tasks.filter(({ status }) => status === 'done').length

const sayList = (tasks: readonly TodoTask[]): string =>
  tasks.length === 0
    ? 'The list is empty.'
    : [
        `${countDone(tasks)} of ${tasks.length} done.`,
        ...tasks.map(({ title, status, note }, i) => `${i + 1}. [${status}] ${title}${note ? ` (${note})` : ''}`),
      ].join('\n')

/** Answers a call of the tool. A subagent has no list: the one shown is the conversation's. */
export async function callTodoTool($: EngineInterface, input: Record<string, unknown>): Promise<string> {
  if (input.agentId) return 'Error: the list belongs to the main conversation. Report your progress in your answer instead.'
  let said = ''
  await update(
    $,
    plan,
    now => {
      const { tasks, error } = applyTodo(now, input)
      if (tasks) quiet = 0
      said = tasks ? sayList(tasks) : `Error: ${error}. Nothing changed.`

      return tasks ?? now
    },
    { lasts: 'transcript' },
  )

  return said
}

// Calls made since the list last changed.
let quiet = 0

/** The main conversation made a call: what to remind Claude of, if it is time. */
export async function remindTodo($: EngineInterface, tool: string): Promise<string[]> {
  if (tool === TODO_TOOL) return []
  const hasWork = (await read($, plan)).some(({ status }) => status === 'pending' || status === 'in_progress')
  if (!hasWork) return []
  quiet += 1

  return quiet === QUIET_CALLS ? [REMINDER] : []
}

const isFinished = (tasks: readonly TodoTask[]) => tasks.length > 0 && tasks.every(({ status }) => status === 'done')

/** A prompt was sent: a list finished before it has been seen. */
export async function clearFinishedTodo($: EngineInterface) {
  if (isFinished(await read($, plan))) await update($, plan, now => (isFinished(now) ? [] : now), { lasts: 'transcript' })
}

/** The open list, for a conversation just compacted: the calls that made it may be gone from what the model reads. */
export async function openTodo($: EngineInterface): Promise<string[]> {
  const tasks = await read($, plan)

  return tasks.length === 0 || isFinished(tasks) ? [] : [`The todo list as it stands: ${sayList(tasks)}`]
}

const MARKS: Record<TodoTask['status'], string> = { pending: '○', in_progress: '◐', blocked: '⊘', done: '✓' }

type RowUi = Pick<Elements['terminal'], 'Box' | 'Text' | 'Button'>

/** A task: its mark, its title, and the note of one that goes on or waits. `onPress` makes the title a button. */
const taskRow = ({ Box, Text, Button }: RowUi, theme: Theme, { title, status, note }: TodoTask, i: number, onPress?: () => Promise<void>) => {
  const colors = { pending: theme.muted, in_progress: theme.accent, blocked: theme.error, done: 'green' }
  const name = (
    <Text wrap="wrap" bold={status === 'in_progress'} {...(status === 'done' ? { color: theme.muted } : {})}>
      {title}
    </Text>
  )

  return (
    <Box key={`todo:${i}`} flexDirection="row">
      <Box width={2} flexShrink={0}>
        <Text color={colors[status]}>{MARKS[status]}</Text>
      </Box>
      <Box flexDirection="column" flexShrink={1}>
        {onPress ? (
          <Button key={`task:${i}`} plain onPress={onPress}>
            {name}
          </Button>
        ) : (
          name
        )}
        {note && status !== 'done' ? (
          <Text wrap="wrap" color={theme.muted}>
            {note}
          </Text>
        ) : null}
      </Box>
    </Box>
  )
}

const noteOf = (tasks: readonly TodoTask[]) => `${countDone(tasks)} of ${tasks.length}`

/** The Todo tab's card: every task; null with no list. */
export async function todoRows(ui: RowUi, $: EngineInterface, theme: Theme) {
  const tasks = await read($, plan)
  if (tasks.length === 0) return null

  return { rows: tasks.map((task, i) => taskRow(ui, theme, task, i)), note: noteOf(tasks) }
}

/**
 * The Panel tab's card: how many are done, those at work or waiting (the next one when there are
 * none) and how many are left. A press on a task runs `onPress`. null with no list.
 */
export async function taskRows(ui: RowUi, $: EngineInterface, theme: Theme, onPress: () => Promise<void>) {
  const tasks = await read($, plan)
  if (tasks.length === 0) return null

  const { Text } = ui
  const at = tasks.flatMap(({ status }, i) => (status === 'in_progress' || status === 'blocked' ? [i] : []))
  const next = tasks.findIndex(({ status }) => status === 'pending')
  const shown = tasks.some(({ status }) => status === 'in_progress') || next < 0 ? at : [...at, next].sort((a, b) => a - b)
  const done = countDone(tasks)
  const left = tasks.length - done - shown.length
  const count = (mark: string, color: string, text: string) => (
    <Text>
      <Text color={color}>{mark}</Text> <Text color={theme.muted}>{text}</Text>
    </Text>
  )
  const rows = [
    ...(done > 0 ? [count(MARKS.done, 'green', `${done} done`)] : []),
    ...shown.map(i => taskRow(ui, theme, tasks[i]!, i, onPress)),
    ...(left > 0 ? [count(MARKS.pending, theme.muted, `${left} to do`)] : []),
  ]

  return { rows, note: noteOf(tasks) }
}

/** The list as it stands. */
export async function planNow($: EngineInterface) {
  return read($, plan)
}
