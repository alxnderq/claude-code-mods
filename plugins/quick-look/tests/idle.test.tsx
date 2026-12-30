import { expect, test } from 'claude-code/testing'
import { idleMessage } from '../hooks/panel/idle'
import { TODO_TOOL } from '../hooks/tabs/todo'
import { CWD, startSession, world } from './world'

const board = (status: string, id: string, isIdle = false) => ({
  columns: [{ status, tasks: [{ id, title: 'A task' }] }],
  counts: isIdle ? [{ status: 'Done', count: 0 }] : [{ status: 'To Do', count: 0 }, { status: 'Done', count: 0 }],
})
const NOTHING = { plan: [], board: null, files: null }

test('the message says what waits, the todo list first, then the board, then git', async () => {
  const review = board('Review', 'TASK-2')
  expect(idleMessage({ plan: [{ title: 'Ship it', status: 'blocked' }], board: review, files: 3 })).toContain('Ship it')
  expect(idleMessage({ plan: [{ title: 'a', status: 'pending' }, { title: 'b', status: 'done' }], board: review, files: 3 })).toContain('1 todo step')
  expect(idleMessage({ ...NOTHING, board: review, files: 3 })).toContain('TASK-2')
  expect(idleMessage({ ...NOTHING, board: review })).toContain('Review')
  expect(idleMessage({ ...NOTHING, board: board('To Do', 'TASK-4', true) })).toContain('next: TASK-4')
  expect(idleMessage({ ...NOTHING, files: 3 })).toContain('3 files')
  expect(idleMessage({ ...NOTHING, files: 0 })).toContain('clean')
  expect(idleMessage(NOTHING)).toBe('waiting for input')
})

test('on a narrow terminal the message sits beside the Panel button, and goes while Claude works', async ($, on) => {
  const w = world(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  w.write(`${CWD}/backlog/config.yml`, 'statuses: ["To Do", "Doing", "Review", "Done"]\n')
  w.write(`${CWD}/backlog/tasks/task-1.md`, '---\nid: TASK-1\ntitle: One\nstatus: Review\n---\n')
  await startSession($, w.clock)

  const band = async (isWorking: boolean) => {
    const ui = await $.ui.mount({
      plugin: 'quick-look',
      component: 'AbovePrompt',
      requestId: 'above-prompt',
      surface: 'terminal',
      viewport: { columns: 72, rows: 40, isFullscreen: true },
      props: { isWorking },
    } as never)
    const all = (await ui.findAll({ type: 'Text' })).map(text => text.text ?? '')
    await ui.unmount()
    return all.join('\n')
  }

  expect(await band(false)).toContain('TASK-1')
  expect(await band(true)).not.toContain('TASK-1')
  expect(await band(true)).toContain('[ Panel ]')

  // A card moved while the panel is closed still shows.
  w.write(`${CWD}/backlog/tasks/task-1.md`, '---\nid: TASK-1\ntitle: One\nstatus: Done\n---\n')
  await w.clock.advance(10_000)
  expect(await band(false)).not.toContain('TASK-1')

  await $.tool.call({ tool: TODO_TOOL, action: 'write', tasks: [{ title: 'A step', status: 'pending' }] } as never)
  expect(await band(false)).toContain('1 todo step')
})
