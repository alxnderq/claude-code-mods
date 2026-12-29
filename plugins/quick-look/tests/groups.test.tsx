import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On, ToolGroupCall } from 'claude-code'
import { detailOf, sayCall } from '../hooks/transcript/groups'

const call = (tool: string, input: unknown, more: Partial<ToolGroupCall> = {}): ToolGroupCall => ({
  tool, input, isRunning: false, isErrored: false, isInterrupted: false, ...more,
})
const bash = (command: string, more: Partial<ToolGroupCall> = {}) => call('Bash', { command }, more)
const CWD = '/home/test/projects/app'

const engine = (on: On) =>
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine line</Text>
  })

const drawn = async ($: Engine, calls: ToolGroupCall[], props: object = {}, surface: 'terminal' | 'desktop' = 'terminal') => {
  const ui = await $.ui.mount({
    plugin: 'quick-look', component: 'ToolGroup', requestId: 'group-1', surface,
    props: { calls, isActive: false, isExpanded: false, isCallsOnly: true, ...props },
  } as Parameters<Engine['ui']['mount']>[0])
  const all = (await ui.findAll({ type: 'Text' })).map(text => text.text ?? '')
  await ui.unmount()
  return all
}

test('a call is said by what it did and to what, on one line', async () => {
  expect(sayCall(bash('git log \\\n  --oneline'), CWD)).toEqual({ verb: 'Ran', target: 'git log \\ --oneline' })
  expect(sayCall(call('Read', { file_path: `${CWD}/src/a.ts` }), CWD)).toEqual({ verb: 'Read', target: 'src/a.ts' })
  expect(sayCall(call('Read', { file_path: '/home/test/projects/apple/b.ts' }), CWD)).toEqual({ verb: 'Read', target: '/home/test/projects/apple/b.ts' })
  expect(sayCall(call('Grep', { pattern: 'TODO', path: `${CWD}/src` }), CWD)).toEqual({ verb: 'Searched for', target: '"TODO" in src' })
  expect(sayCall(call('Grep', { pattern: 'TODO' }), CWD)).toEqual({ verb: 'Searched for', target: '"TODO"' })
  expect(sayCall(call('Glob', { pattern: '**/*.ts' }), CWD)).toEqual({ verb: 'Listed', target: '**/*.ts' })
})

test('a call it has no words for, or with an input of another shape, is not said', async () => {
  for (const other of [call('mcp__x__y', { a: 1 }), call('Bash', null), call('Bash', { command: 3 }), bash('  '), call('Read', {})])
    expect(sayCall(other, CWD)).toBe(null)
})

test('the detail names the last call that failed, else the last one', async () => {
  const bad = { isErrored: true }
  expect(detailOf([bash('a'), bash('b')], CWD)).toBe('last: b')
  expect(detailOf([bash('a', bad), bash('b')], CWD)).toBe('failed: a')
  expect(detailOf([bash('a'), call('mcp__x__y', {}, bad)], CWD)).toBe(null)
  expect(detailOf([bash('a'), call('mcp__x__y', {})], CWD)).toBe(null)
  expect(detailOf([bash('a', bad)], CWD)).toBe('a')
})

test('a single call that went well takes the engine line\'s place', async ($, on) => {
  engine(on)
  const all = await drawn($, [bash('git log')])
  expect(all).toContain('Ran git log')
  expect(all).not.toContain('engine line')
})

test('several calls, a failed one or a group with other rows keep the engine line, the detail after it', async ($, on) => {
  engine(on)
  const several = await drawn($, [bash('a'), bash('npm test')])
  expect(several).toContain('engine line')
  expect(several).toContain(' · last: npm test')
  const failed = await drawn($, [bash('cat /nope', { isErrored: true })], { isCallsOnly: false })
  expect(failed).toContain('engine line')
  expect(failed).toContain(' · cat /nope')
  expect(await drawn($, [bash('ls')], { isCallsOnly: false })).toContain('engine line')
})

test('a group at work, an unfolded one and an app keep the engine drawing alone', async ($, on) => {
  engine(on)
  expect(await drawn($, [bash('ls')], { isActive: true })).toEqual(['engine line'])
  expect(await drawn($, [bash('ls', { isRunning: true })])).toEqual(['engine line'])
  expect(await drawn($, [bash('ls')], { isExpanded: true })).toEqual(['engine line'])
  expect(await drawn($, [bash('ls')], {}, 'desktop')).toEqual(['engine line'])
  expect(await drawn($, [call('mcp__x__y', {})])).toEqual(['engine line'])
})

/** The columns before a group's own line: the block's padding and the gutter the line has inside. */
const padding = async ($: Engine, calls: ToolGroupCall[], props: object = {}) => {
  const ui = await $.ui.mount({
    plugin: 'quick-look', component: 'ToolGroup', requestId: 'group-1', surface: 'terminal',
    props: { calls, isActive: false, isExpanded: false, isCallsOnly: true, ...props },
  } as Parameters<Engine['ui']['mount']>[0])
  const [block] = (await ui.findAll({ type: 'Box' })).filter(box => box.props.paddingRight === 2)
  await ui.unmount()
  return block?.props.paddingLeft
}

test('a finished group starts where the replies do; one at work keeps room for its mark', async ($, on) => {
  engine(on)
  expect(await padding($, [bash('ls')])).toBe(0)
  expect(await padding($, [bash('a'), bash('b')])).toBe(0)
  expect(await padding($, [bash('ls')], { isActive: true })).toBe(2)
  expect(await padding($, [bash('ls', { isRunning: true })])).toBe(2)
})
