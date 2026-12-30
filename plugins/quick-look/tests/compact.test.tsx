import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import { CWD, startSession, world } from './world'

const ROOT = `${CWD}/backlog`
const CONFIG = 'statuses: ["Pendiente", "En curso", "Por probar", "Hecho"]\n'
const task = (id: number, status: string) => `---\nid: TASK-${id}\ntitle: 'Task ${id}'\nstatus: ${status}\n---\n`

const panel = (columns: number) =>
  ({
    plugin: 'quick-look',
    component: 'Pane',
    requestId: 'quick-look-status',
    surface: 'terminal',
    viewport: { columns, rows: 40, isFullscreen: true },
    props: { title: 'Status', isFocused: false, bodyColumns: 60, placement: columns < 110 ? 'full' : 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
  }) as never

const paddings = async ($: Engine, columns: number) => {
  const ui = await $.ui.mount(panel(columns))
  const found = (await ui.findAll({ type: 'Box' })).map(box => (box.props as { paddingY?: number }).paddingY).filter(value => value !== undefined)
  await ui.unmount()
  return found
}

test('under 110 columns the cards drop their vertical padding', async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)

  const narrow = await paddings($, 72)
  expect(narrow.length).toBeGreaterThan(0)
  expect(narrow.every(value => value === 0)).toBe(true)

  const wide = await paddings($, 110)
  expect(wide.length).toBeGreaterThan(0)
  expect(wide.every(value => value === 1)).toBe(true)
})

test('a folded card keeps a summary by its title, an open one does not repeat it', async ($, on) => {
  const w = world(on)
  w.write(`${ROOT}/config.yml`, CONFIG)
  w.write(`${ROOT}/tasks/task-1.md`, task(1, 'En curso'))
  w.write(`${ROOT}/tasks/task-2.md`, task(2, 'Por probar'))
  await startSession($, w.clock)

  const ui = await $.ui.mount(panel(72))
  const all = async () => (await ui.findAll({ type: 'Text' })).map(text => text.text ?? '')
  const summary = '1 En curso · 1 Por probar'
  const named = async () => (await all()).filter(text => text === 'app').length

  expect(await all()).not.toContain(summary)
  const open = await named()

  await ui.press({ key: 'fold:BACKLOG' })
  expect(await all()).toContain(summary)

  await ui.press({ key: 'fold:PROJECT' })
  expect(await named()).toBe(open)
  await ui.unmount()
})
