import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { changesOf, filesOf } from '../hooks/tabs/files'
import { CWD, pane, press, startSession, world } from './world'

const hunk = (...lines: string[]) => ({ oldStart: 1, oldLines: 1, newStart: 1, newLines: 1, lines })
/** What the engine stores for a shell command that changed files. */
const shell = (files: object[], more: object = {}) => ({ stdout: '', stderr: '', bashEditDiff: { files, moreFiles: 0, ...more } })
const edit = (path: string, ...lines: string[]) => ({ filePath: path, oldString: 'a', newString: 'b', structuredPatch: [hunk(...lines)] })

test('a shell command, an edit and a new file say what they changed', async () => {
  expect(changesOf('t1', shell([
    { filePath: '/a', hunks: [hunk(' x', '-y', '+z', '+w')] },
    { filePath: '/b', hunks: [hunk('+1')], created: true },
    { filePath: '/c', hunks: [hunk('-1')], deleted: true },
  ]))).toEqual([
    { id: 't1', path: '/a', added: 2, removed: 1 },
    { id: 't1', path: '/b', added: 1, removed: 0, state: 'new' },
    { id: 't1', path: '/c', added: 0, removed: 1, state: 'deleted' },
  ])
  expect(changesOf('t2', edit('/a', '-y', '+z'))).toEqual([{ id: 't2', path: '/a', added: 1, removed: 1 }])
  expect(changesOf('t3', { type: 'create', filePath: '/n', content: 'a\nb\n', structuredPatch: [] })).toEqual([
    { id: 't3', path: '/n', added: 2, removed: 0, state: 'new' },
  ])
})

test('files past the ones with a diff are listed without counts', async () => {
  const result = shell([{ filePath: '/a', hunks: [hunk('+1')] }], { changedFiles: ['/a', '/b', '/c'], createdFiles: ['/b'], deletedFiles: ['/c'], moreFiles: 2 })
  expect(changesOf('t', result)).toEqual([
    { id: 't', path: '/a', added: 1, removed: 0 },
    { id: 't', path: '/b', added: 0, removed: 0, state: 'new' },
    { id: 't', path: '/c', added: 0, removed: 0, state: 'deleted' },
  ])
})

test('a read, a held edit and a result of another shape change nothing', async () => {
  for (const result of [
    undefined, null, 'Error: no', { stdout: 'a' }, { type: 'text', file: { filePath: '/a' } }, { filePath: '/a' },
    { ...edit('/a', '+1'), staged: true }, { bashEditDiff: { unavailable: true } }, { bashEditDiff: { files: [{ hunks: [] }, null] } },
  ]) expect(changesOf('t', result)).toEqual([])
})

test('a file changed twice is one row with its lines added up, the latest change first', async () => {
  const change = (id: string, path: string, added: number, removed: number, state?: 'new' | 'deleted') => ({ id, path, added, removed, ...(state ? { state } : {}) })
  expect(filesOf([
    change('1', '/a', 5, 0, 'new'), change('2', '/b', 1, 1), change('3', '/a', 2, 3), change('4', '/c', 0, 4, 'deleted'), change('5', '/d', 1, 0, 'deleted'), change('6', '/d', 1, 0, 'new'),
  ])).toEqual([
    { path: '/d', added: 2, removed: 0, state: undefined },
    { path: '/c', added: 0, removed: 4, state: 'deleted' },
    { path: '/a', added: 7, removed: 3, state: 'new' },
    { path: '/b', added: 1, removed: 1, state: undefined },
  ])
})

const session = (on: On, toolResults: object[] = []) => {
  const talk = { results: toolResults, answer: { result: {} as unknown } }
  on('session.messages', () => ({ value: [{ role: 'user', text: '', toolUses: [], toolResults: talk.results, uuid: 'u' }] }) as never)
  on('tool.call', () => talk.answer as never)
  return talk
}
const rows = async ($: Engine) => {
  await press($, 'tab:files')
  const ui = await $.ui.mount(pane())
  const found = (await ui.findAll({ type: 'Text' })).map(text => text.text ?? '')
  await ui.unmount()
  return found
}

test('the Files tab says so while nothing changed', async ($, on) => {
  const { clock } = world(on)
  session(on)
  await startSession($, clock)
  expect(await rows($)).toContain('No files changed yet.')
})

test('it lists what the conversation changed and what a call changes next, each call once', async ($, on) => {
  const { clock } = world(on)
  const past = { tool_use_id: 'old', text: '', isError: false, result: shell([{ filePath: `${CWD}/src/a.ts`, hunks: [hunk('+1', '-2')] }]) }
  const talk = session(on, [past])
  await startSession($, clock)
  expect((await rows($)).some(text => text.startsWith('src/a.ts') && text.endsWith('+1 -1'))).toBe(true)

  talk.answer = { result: shell([{ filePath: `${CWD}/b.ts`, hunks: [hunk('+1')], created: true }]) }
  await $.tool.call({ tool: 'Bash', command: 'x', tool_use_id: 'now' } as never)
  await clock.advance(0)
  // The conversation now holds that call as well.
  talk.results = [past, { tool_use_id: 'now', text: '', isError: false, result: talk.answer.result }]
  await clock.advance(3000)
  const all = await rows($)
  expect(all).toContain('CHANGED THIS SESSION')
  expect(all.filter(text => /^(src|b\.ts)/.test(text)).map(text => text.replace(/ +/g, ' '))).toEqual(['b.ts new +1', 'src/a.ts +1 -1'])
})
