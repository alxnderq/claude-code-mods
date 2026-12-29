import { expect, test } from 'claude-code/testing'
import { parseStatuses, parseTask } from '../hooks/backlog'
import { CARD_ICONS, ICONS } from '../hooks/icons'
import { TODO_TOOL } from '../hooks/todo'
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
