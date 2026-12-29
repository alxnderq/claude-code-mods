import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { longResult } from '../hooks/transcript/results'

const CWD = '/home/test/projects/app'
const lines = (n: number, sign = '+') => Array.from({ length: n }, (_, i) => `${sign}line ${i}`)
const edit = (n: number) => ({ filePath: `${CWD}/src/a.ts`, structuredPatch: [{ lines: lines(n) }] })
const bash = {
  stdout: 'done', stderr: '',
  bashEditDiff: { files: [{ filePath: `${CWD}/README.md`, hunks: [{ lines: [...lines(12), ...lines(1, '-')] }] }, { filePath: `${CWD}/b.py`, hunks: [{ lines: lines(6) }], created: true }] },
}

const world = (on: On) => {
  on('session.cwd', () => ({ value: CWD }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine rows</Text>
  })
}
const row = (output: unknown, props: object = {}, more: object = {}) =>
  ({
    plugin: 'quick-look', component: 'ToolResult', requestId: 't1', surface: 'terminal',
    props: { tool_use_id: 't1', tool: 'Bash', output, isErrored: false, ...props }, ...more,
  }) as unknown as Parameters<Engine['ui']['mount']>[0]
const texts = async ($: Engine, target: ReturnType<typeof row>) => {
  const ui = await $.ui.mount(target)
  const all = (await ui.findAll({ type: 'Text' })).map(text => text.text ?? '')
  await ui.unmount()
  return all
}
const press = async ($: Engine, target: ReturnType<typeof row>, key = 'fold:t1') => {
  const ui = await $.ui.mount(target)
  await ui.press({ key })
  await ui.unmount()
}

test('a result is long from ten lines of code on, a new file counted by the ten the engine shows', async () => {
  expect(longResult('t', edit(9))).toBe(null)
  expect(longResult('t', edit(10))?.lines).toBe(10)
  expect(longResult('t', bash)?.lines).toBe(19)
  expect(longResult('t', { filePath: '/a', type: 'create', structuredPatch: [], content: 'x\n'.repeat(40) })?.lines).toBe(10)
  expect(longResult('t', { filePath: '/a', type: 'create', structuredPatch: [], content: 'x\n' })).toBe(null)
  for (const other of [undefined, null, 'text', { stdout: 'a\n'.repeat(50) }]) expect(longResult('t', other)).toBe(null)
})

test('a long result is drawn whole, and a click hides its lines or brings them back', async ($, on) => {
  world(on)
  expect(await texts($, row(bash))).toEqual(['engine rows', '▾ hide 19 lines'])
  await press($, row(bash))
  const folded = await texts($, row(bash))
  expect(folded).not.toContain('engine rows')
  for (const text of ['README.md', '+12', '-1', 'b.py', 'new', '+6', '▸ show 19 lines']) expect(folded.map(text => text.trim())).toContain(text)
  // Another result is as it was.
  expect(await texts($, row(bash, { tool_use_id: 't2' }))).toContain('engine rows')
  await press($, row(bash))
  expect(await texts($, row(bash))).toEqual(['engine rows', '▾ hide 19 lines'])
})

test('a short result, a failed one, the ctrl+o view and an app keep the engine rows alone', async ($, on) => {
  world(on)
  expect(await texts($, row(edit(3)))).toEqual(['engine rows'])
  expect(await texts($, row(bash, { isErrored: true }))).toEqual(['engine rows'])
  await press($, row(bash))
  expect(await texts($, row(bash, { isExpanded: true }))).toEqual(['engine rows'])
  expect(await texts($, row(bash, {}, { surface: 'desktop' }))).toEqual(['engine rows'])
})

test('where a click is never heard there is no button', async ($, on) => {
  world(on)
  expect(await texts($, row(bash, {}, { viewport: { columns: 100, rows: 40, isFullscreen: false } }))).toEqual(['engine rows'])
})

test('with foldResults on, long results start hidden and a click shows them', { options: { foldResults: true } }, async ($, on) => {
  world(on)
  expect(await texts($, row(bash))).toContain('▸ show 19 lines')
  expect(await texts($, row(edit(3)))).toEqual(['engine rows'])
  await press($, row(bash))
  expect(await texts($, row(bash))).toEqual(['engine rows', '▾ hide 19 lines'])
})
