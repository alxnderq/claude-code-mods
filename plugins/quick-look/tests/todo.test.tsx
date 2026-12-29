import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { applyTodo, TODO_TOOL } from '../hooks/tabs/todo'
import { pane, press, startSession, texts, world } from './world'

const three = [{ title: 'Read the code', status: 'done' }, { title: 'Write\n the tab', status: 'in_progress', note: 'writing tests' }, { title: 'Commit' }]

test('write sets the whole list, add appends, update changes one by its number', async () => {
  const wrote = applyTodo([], { action: 'write', tasks: three })
  expect(wrote).toEqual({
    tasks: [{ title: 'Read the code', status: 'done' }, { title: 'Write the tab', status: 'in_progress', note: 'writing tests' }, { title: 'Commit', status: 'pending' }],
  })
  const tasks = wrote.tasks!
  expect(applyTodo(tasks, { action: 'add', title: 'Tell the user' }).tasks?.at(-1)).toEqual({ title: 'Tell the user', status: 'pending' })
  // A note belongs to the moment: it goes when the status moves on, unless a new one comes with it.
  expect(applyTodo(tasks, { action: 'update', number: 2, status: 'done' }).tasks?.[1]).toEqual({ title: 'Write the tab', status: 'done' })
  expect(applyTodo(tasks, { action: 'update', number: 3, status: 'blocked', note: 'waiting for a yes' }).tasks?.[2]).toEqual({
    title: 'Commit', status: 'blocked', note: 'waiting for a yes',
  })
  expect(applyTodo(tasks, { action: 'update', number: 2, note: 'running them' }).tasks?.[1]).toEqual({ title: 'Write the tab', status: 'in_progress', note: 'running them' })
  expect(applyTodo(tasks, { action: 'write', tasks: [] })).toEqual({ tasks: [] })
})

test('a call that makes no sense changes nothing and says why', async () => {
  const tasks = [{ title: 'a', status: 'pending' as const }]
  for (const input of [
    {}, { action: 'drop' }, { action: 'write' }, { action: 'write', tasks: [{ title: ' ' }] }, { action: 'write', tasks: [{ title: 'x', status: 'later' }] },
    { action: 'add' }, { action: 'update', number: 2, status: 'done' }, { action: 'update', number: 1 }, { action: 'update', number: 1, status: 'blocked' },
  ]) {
    const { tasks: next, error } = applyTodo(tasks, input)
    expect(next).toBe(undefined)
    expect(typeof error).toBe('string')
  }
})

const session = (on: On) => {
  const w = world(on)
  on('tool.register', ($, e) => ({ value: { tool: `mcp__quick-look__${e.name}` } }))
  return w
}
const call = async ($: Engine, input: object) => ((await $.tool.call({ tool: TODO_TOOL, ...input } as never)) as { result?: unknown }).result

test('the Todo tab draws the list, its count and the notes of what goes on or waits', async ($, on) => {
  const { clock } = session(on)
  await startSession($, clock)
  await press($, 'tab:todo')
  expect(await texts($)).toContain('No tasks yet: Claude lists the steps of longer work here.')

  expect(await call($, { action: 'write', tasks: [...three, { title: 'Ship', status: 'blocked', note: 'waiting for a yes' }] })).toBe(
    '1 of 4 done.\n1. [done] Read the code\n2. [in_progress] Write the tab (writing tests)\n3. [pending] Commit\n4. [blocked] Ship (waiting for a yes)',
  )
  const all = await texts($)
  for (const text of ['TODO', '1 of 4', '✓', '◐', '○', '⊘', 'Write the tab', 'writing tests', 'waiting for a yes']) expect(all).toContain(text)
  const ui = await $.ui.mount(pane())
  expect((await ui.findAll({ type: 'Text', text: /^Write the tab$/ }))[0]?.props.wrap).toBe('wrap')
  await ui.unmount()
})

test('a refused call and a subagent leave the list as it is', async ($, on) => {
  const { clock } = session(on)
  await startSession($, clock)
  await call($, { action: 'write', tasks: [{ title: 'Mine' }] })
  expect(await call($, { action: 'update', number: 7, status: 'done' })).toContain('no task 7')
  expect(await call($, { action: 'write', tasks: [{ title: 'Theirs' }], agentId: 'a1' })).toContain('main conversation')
  await press($, 'tab:todo')
  const all = await texts($)
  expect(all).toContain('Mine')
  expect(all).not.toContain('Theirs')
})

test('the list is kept with the conversation, so a resume brings it back', async ($, on) => {
  const { clock } = session(on)
  const kept: unknown[] = []
  on('state.set', { plugin: 'quick-look', key: 'plan' }, ($, e, next) => {
    kept.push((e as { lasts?: string }).lasts)
    return next(e)
  })
  await startSession($, clock)
  await call($, { action: 'write', tasks: [{ title: 'One' }] })
  await call($, { action: 'update', number: 1, status: 'done' })
  expect(kept).toEqual(['transcript', 'transcript'])
})

test('a finished list goes with the next prompt, an open one stays', async ($, on) => {
  const { clock } = session(on)
  on('prompt.submit', (_$, e) => ({ text: e.text }) as never)
  const send = async () => {
    await $.prompt.submit({ text: 'next', origin: { kind: 'composer' } } as never)
    await clock.advance(0)
  }
  await startSession($, clock)
  await press($, 'tab:todo')
  await call($, { action: 'write', tasks: [{ title: 'One', status: 'done' }, { title: 'Two' }] })
  await send()
  expect(await texts($)).toContain('One')
  await call($, { action: 'update', number: 2, status: 'done' })
  expect(await texts($)).toContain('2 of 2')
  await send()
  expect((await texts($)).some(text => text.startsWith('No tasks yet'))).toBe(true)
})

for (const statusBar of [true, false])
  test(`Claude is reminded once of a list left alone while it works, status bar ${statusBar}`, { options: { statusBar } }, async ($, on) => {
    const { clock } = session(on)
    on('classic.PostToolUse', () => ({}) as never)
    const work = async (calls: number, more: object = {}) => {
      let said = 0
      for (let i = 0; i < calls; i++) {
        const { additionalContext } = await $.classic.PostToolUse({ tool_name: 'Bash', tool_input: {}, tool_response: {}, ...more } as never)
        if (JSON.stringify(additionalContext ?? '').includes('todo list')) said++
      }
      return said
    }
    await startSession($, clock)
    expect(await work(30)).toBe(0)
    await call($, { action: 'write', tasks: [{ title: 'One' }] })
    expect(await work(30, { agent_id: 'a1' })).toBe(0)
    expect(await work(9)).toBe(0)
    expect(await work(1)).toBe(1)
    expect(await work(30)).toBe(0)
    await call($, { action: 'update', number: 1, note: 'going on' })
    expect(await work(10)).toBe(1)
    await call($, { action: 'update', number: 1, status: 'blocked', note: 'waiting' })
    expect(await work(30)).toBe(0)
  })

test('a conversation that goes on, as after a compaction, is handed its open list again', async ($, on) => {
  const { clock } = session(on)
  on('classic.SessionStart', () => ({}) as never)
  await startSession($, clock)
  const context = async () => ((await $.classic.SessionStart({ source: 'compact' })).additionalContext ?? []).join('\n')
  expect(await context()).not.toContain('as it stands')
  await call($, { action: 'write', tasks: [{ title: 'One' }] })
  expect(await context()).toContain('1. [pending] One')
  await call($, { action: 'update', number: 1, status: 'done' })
  expect(await context()).not.toContain('as it stands')
})

test('the Panel tab says what is done, at work and left, and a press on a task opens the Todo tab', async ($, on) => {
  const { clock } = session(on)
  await startSession($, clock)
  expect(await texts($)).not.toContain('TASKS')

  await call($, { action: 'write', tasks: [{ title: 'Read', status: 'done' }, { title: 'Plan', status: 'done' }, ...three.slice(1), { title: 'Ship', status: 'blocked', note: 'waiting for a yes' }, { title: 'Tell' }] })
  const all = await texts($)
  for (const text of ['TASKS', '2 of 6', '2 done', 'Write the tab', 'writing tests', 'Ship', 'waiting for a yes', '2 to do']) expect(all).toContain(text)
  for (const text of ['Read', 'Plan', 'Commit', 'Tell']) expect(all).not.toContain(text)

  await press($, 'task:2')
  const opened = await texts($)
  for (const text of ['TODO', 'Read', 'Commit']) expect(opened).toContain(text)
  expect(opened).not.toContain('TASKS')
})

test('with nothing at work the card says the next step, and a finished list just its count', async ($, on) => {
  const { clock } = session(on)
  await startSession($, clock)
  await call($, { action: 'write', tasks: [{ title: 'Read', status: 'done' }, { title: 'Commit' }, { title: 'Tell' }] })
  const all = await texts($)
  for (const text of ['1 done', 'Commit', '1 to do']) expect(all).toContain(text)
  expect(all).not.toContain('Tell')

  await call($, { action: 'write', tasks: [{ title: 'Read', status: 'done' }] })
  const done = await texts($)
  expect(done).toContain('1 done')
  expect(done.filter(text => text.endsWith('to do'))).toEqual([])
})

test('the tasks card folds apart from the Todo tab', async ($, on) => {
  const { clock } = session(on)
  await startSession($, clock)
  await call($, { action: 'write', tasks: three })
  await press($, 'fold:TASKS')
  expect(await texts($)).not.toContain('Write the tab')
  await press($, 'tab:todo')
  expect(await texts($)).toContain('Write the tab')
})
