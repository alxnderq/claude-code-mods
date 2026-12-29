import { expect, test } from 'claude-code/testing'
import { parseStatuses, parseTask } from '../hooks/panel/backlog'
import { CARD_ICONS, ICONS } from '../hooks/look/icons'
import { TODO_TOOL } from '../hooks/tabs/todo'
import { CWD, startSession, texts, typed, world } from './world'

const ROOT = `${CWD}/backlog`
const CONFIG = 'project_name: "app"\nstatuses: ["Pendiente", "En curso", "Por probar", "Bloqueado", "Hecho"]\n'
const task = (id: number, status: string, title = `Task ${id}`) => `---\nid: TASK-${id}\ntitle: '${title}'\nstatus: ${status}\n---\n\n## Description\nstatus: Hecho\n`
const has = (all: string[], part: string) => all.some(text => text.includes(part))

test('a task file gives its id, title and status, however the title is written', async () => {
  expect(parseTask(task(2, 'En curso', "It''s here"))).toEqual({ id: 'TASK-2', title: "It's here", status: 'En curso' })
  expect(parseTask('---\nid: task-3\ntitle: >-\n  A long title\n  on two lines\nstatus: "Por probar"\n---\n')).toEqual({ id: 'TASK-3', title: 'A long title on two lines', status: 'Por probar' })
  expect(parseTask('no frontmatter')).toBe(null)
  expect(parseStatuses(CONFIG)).toEqual(['Pendiente', 'En curso', 'Por probar', 'Bloqueado', 'Hecho'])
})

test('BACKLOG lists the middle columns and counts the first and last', async ($, on) => {
  const w = world(on)
  w.write(`${ROOT}/config.yml`, CONFIG)
  w.write(`${ROOT}/tasks/task-1.md`, task(1, 'Pendiente', 'Waiting one'))
  w.write(`${ROOT}/tasks/task-2.md`, task(2, 'Por probar', 'Check the phone'))
  w.write(`${ROOT}/tasks/task-3.md`, task(3, 'En curso', 'Writing it'))
  w.write(`${ROOT}/tasks/task-4.md`, task(4, 'Hecho', 'Finished one'))
  await startSession($, w.clock)

  const all = await texts($, 60)
  expect(all).toContain('BACKLOG')
  expect(has(all, 'TASK-3 Writing it')).toBe(true)
  expect(has(all, 'TASK-2 Check the phone')).toBe(true)
  expect(has(all, '1 Pendiente · 1 Hecho')).toBe(true)
  expect(has(all, 'Waiting one')).toBe(false)
  expect(has(all, 'Finished one')).toBe(false)
  expect(all.findIndex(text => text.includes('En curso'))).toBeLessThan(all.findIndex(text => text.includes('Por probar')))

  // A card moved outside the session shows up without any tool running, while the panel is shown.
  await $.command.run(typed(''))
  w.write(`${ROOT}/tasks/task-3.md`, task(3, 'Hecho', 'Writing it'))
  await w.clock.advance(10_000)
  const later = await texts($, 60)
  expect(has(later, 'TASK-3 Writing it')).toBe(false)
  expect(has(later, '1 Pendiente · 2 Hecho')).toBe(true)
})

test('BACKLOG lists the first column while the middle ones are empty', async ($, on) => {
  const w = world(on)
  w.write(`${ROOT}/config.yml`, CONFIG)
  for (const id of [1, 2, 3, 4, 5]) w.write(`${ROOT}/tasks/task-${id}.md`, task(id, 'Pendiente', `Waiting ${id}`))
  w.write(`${ROOT}/tasks/task-6.md`, task(6, 'Hecho', 'Finished one'))
  await startSession($, w.clock)

  const all = await texts($, 60)
  expect(has(all, 'Pendiente 5')).toBe(true)
  expect(has(all, 'TASK-4 Waiting 4')).toBe(true)
  expect(has(all, 'TASK-5 Waiting 5')).toBe(false)
  expect(has(all, '… 1 more')).toBe(true)
  expect(has(all, '1 Hecho')).toBe(true)
  expect(has(all, '5 Pendiente')).toBe(false)
  expect(has(all, 'Finished one')).toBe(false)
})

test('a project without a backlog has no BACKLOG card',async ($, on) => {
  const w = world(on)
  await startSession($, w.clock)
  expect(await texts($, 60)).not.toContain('BACKLOG')
})

test('BACKLOG sits above TASKS, each card title under its icon', async ($, on) => {
  const w = world(on)
  w.write(`${ROOT}/config.yml`, CONFIG)
  await startSession($, w.clock)
  await $.tool.call({ tool: TODO_TOOL, action: 'write', tasks: [{ title: 'A step', status: 'in_progress' }] } as never)

  const all = await texts($, 60)
  expect(all.indexOf('BACKLOG')).toBeLessThan(all.indexOf('TASKS'))
  for (const heading of ['PROJECT', 'BACKLOG', 'TASKS', 'AGENTS', 'STATS']) expect(all).toContain(CARD_ICONS[heading]!)
})

test('a card title never repeats an icon its rows use', async () => {
  for (const heading of ['PROJECT', 'CHANGES']) expect(Object.values(ICONS)).not.toContain(CARD_ICONS[heading]!)
})

/** The backlog lines beside a prompt, as the hooks leave it. */
const told = async ($: Parameters<typeof texts>[0]) => {
  const result = await $.prompt.submit({ text: 'next', origin: { kind: 'composer' } } as never)
  return (result.context ?? []).filter(line => line.startsWith('Backlog tasks moved')).join('\n')
}

const boardWorld = (on: Parameters<typeof world>[0]) => {
  const w = world(on)
  on('prompt.submit', (_$, e) => ({ text: e.text, context: e.context }) as never)
  on('session.surfaces', () => ({ value: ['terminal'] }) as never)
  w.write(`${ROOT}/config.yml`, CONFIG)
  w.write(`${ROOT}/tasks/task-2.md`, task(2, 'Por probar', 'Check the phone'))
  // The agent's own command moves the task as it runs.
  on('tool.call', (_$, e) => {
    const [, status] = /backlog task edit 2 -s (\w+)/.exec(String((e as { command?: string }).command)) ?? []
    if (status) w.write(`${ROOT}/tasks/task-2.md`, task(2, status, 'Check the phone'))
    return { result: {} } as never
  })
  return w
}

test('a task moved outside the session is said beside the next prompt, once', async ($, on) => {
  const w = boardWorld(on)
  await startSession($, w.clock)
  expect(await told($)).toBe('')

  w.write(`${ROOT}/tasks/task-2.md`, task(2, 'Hecho', 'Check the phone'))
  expect(await told($)).toContain('TASK-2 "Check the phone" (Por probar → Hecho)')
  expect(await told($)).toBe('')
})

test("the agent's own backlog commands are not said, the person's moves around them are", async ($, on) => {
  const w = boardWorld(on)
  w.write(`${ROOT}/tasks/task-3.md`, task(3, 'Pendiente', 'Other'))
  await startSession($, w.clock)

  w.write(`${ROOT}/tasks/task-3.md`, task(3, 'Bloqueado', 'Other'))
  await $.tool.call({ tool: 'Bash', command: 'backlog task edit 2 -s Hecho' } as never)

  const said = await told($)
  expect(said).toContain('TASK-3 "Other" (Pendiente → Bloqueado)')
  expect(said).not.toContain('TASK-2')
})

test("a pending move is dropped once the agent's own command moves that task again", async ($, on) => {
  const w = boardWorld(on)
  await startSession($, w.clock)

  w.write(`${ROOT}/tasks/task-2.md`, task(2, 'Bloqueado', 'Check the phone'))
  await $.tool.call({ tool: 'Bash', command: 'git status' } as never)
  await $.tool.call({ tool: 'Bash', command: 'backlog task edit 2 -s Hecho' } as never)

  expect(await told($)).toBe('')
})

test('a task that could not be read at one look is still compared at the next', async ($, on) => {
  const w = boardWorld(on)
  await startSession($, w.clock)

  // Caught partly written: nothing to parse.
  w.write(`${ROOT}/tasks/task-2.md`, '')
  expect(await told($)).toBe('')
  w.write(`${ROOT}/tasks/task-2.md`, task(2, 'Hecho', 'Check the phone'))
  expect(await told($)).toContain('(Por probar → Hecho)')
})

test('a task that left the board is forgotten: its number reused is no move', async ($, on) => {
  const w = boardWorld(on)
  w.write(`${ROOT}/tasks/task-3.md`, task(3, 'Pendiente', 'Stays'))
  await startSession($, w.clock)

  w.remove(`${ROOT}/tasks/task-2.md`)
  expect(await told($)).toBe('')
  w.write(`${ROOT}/tasks/task-2.md`, task(2, 'Hecho', 'Another task'))
  expect(await told($)).toBe('')
})

test('a look that could not list the tasks forgets nothing', async ($, on) => {
  const w = boardWorld(on)
  await startSession($, w.clock)

  w.write(`${ROOT}/tasks/task-2.md`, task(2, 'Hecho', 'Check the phone'))
  w.state.listFails = true
  expect(await told($)).toBe('')
  w.state.listFails = false
  expect(await told($)).toContain('(Por probar → Hecho)')
})

test('a project without a backlog adds nothing to a prompt', async ($, on) => {
  const w = world(on)
  on('prompt.submit', (_$, e) => ({ text: e.text, context: e.context }) as never)
  on('session.surfaces', () => ({ value: ['terminal'] }) as never)
  await startSession($, w.clock)
  expect(await told($)).toBe('')
})

test('with every task done BACKLOG only counts them', async ($, on) => {
  const w = world(on)
  w.write(`${ROOT}/config.yml`, CONFIG)
  w.write(`${ROOT}/tasks/task-1.md`, task(1, 'Hecho', 'Finished one'))
  await startSession($, w.clock)

  const all = await texts($, 60)
  expect(all).toContain('BACKLOG')
  expect(has(all, '1 Hecho')).toBe(true)
  expect(has(all, 'Finished one')).toBe(false)
  expect(has(all, 'Pendiente')).toBe(false)
})

test('a backlog with fewer than three columns has no BACKLOG card', async ($, on) => {
  const w = world(on)
  w.write(`${ROOT}/config.yml`, 'statuses: ["Pendiente", "Hecho"]\n')
  w.write(`${ROOT}/tasks/task-1.md`, task(1, 'Pendiente', 'Waiting one'))
  await startSession($, w.clock)

  expect(await texts($, 60)).not.toContain('BACKLOG')
})

for (const call of [
  { tool: 'Edit', file_path: `${ROOT}/tasks/task-2.md` },
  { tool: 'Write', file_path: `${ROOT}/tasks/task-2.md` },
  { tool: 'mcp__backlog__task_edit' },
  { tool: 'Bash', command: 'git checkout other-branch' },
]) {
  test(`a task Claude moves with ${call.tool} is not said as moved`, async ($, on) => {
    const w = world(on)
    on('prompt.submit', (_$, e) => ({ text: e.text, context: e.context }) as never)
    on('session.surfaces', () => ({ value: ['terminal'] }) as never)
    on('tool.call', () => {
      w.write(`${ROOT}/tasks/task-2.md`, task(2, 'Hecho', 'Check the phone'))
      return { result: {} } as never
    })
    w.write(`${ROOT}/config.yml`, CONFIG)
    w.write(`${ROOT}/tasks/task-2.md`, task(2, 'Por probar', 'Check the phone'))
    await startSession($, w.clock)

    await $.tool.call(call as never)
    expect(await told($)).toBe('')
  })
}
