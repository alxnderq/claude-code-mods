import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { THEME_DEFAULTS as D, tint } from '../hooks/look/theme'

const engine = (on: On) =>
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
/** The bar's color and the surface's of a tool row. */
const colors = async ($: Engine, component: string, props: object) => {
  const ui = await $.ui.mount({ plugin: 'quick-look', component, requestId: 'r1', surface: 'terminal', props } as unknown as Parameters<Engine['ui']['mount']>[0])
  const boxes = await ui.findAll({ type: 'Box' })
  await ui.unmount()
  return [boxes.find(box => box.props.width === 1)?.props.backgroundColor, boxes.find(box => box.props.paddingRight === 2)?.props.backgroundColor]
}
const use = (more: object = {}) => ({ tool_use_id: 't1', tool: 'Bash', input: { command: 'ls' }, isRunning: false, isErrored: false, isInterrupted: false, ...more })
const result = (isErrored: boolean) => ({ tool_use_id: 't1', tool: 'Bash', output: 'x', isErrored })
const group = (calls: object[], more: object = {}) => ({ calls: calls.map(call => use(call)), isActive: false, isExpanded: false, isCallsOnly: true, ...more })

const DONE = [D.toolBar, D.surface]
const RUNNING = ['warning', D.surface]
const FAILED = [D.error, tint(D.surface, D.error)]

test('a call and its result have a bar for how they stand: at work, failed, or the usual one', async ($, on) => {
  engine(on)
  expect(await colors($, 'ToolUse', use())).toEqual(DONE)
  expect(await colors($, 'ToolUse', use({ isRunning: true }))).toEqual(RUNNING)
  expect(await colors($, 'ToolUse', use({ isErrored: true }))).toEqual(FAILED)
  expect(await colors($, 'ToolResult', result(false))).toEqual(DONE)
  expect(await colors($, 'ToolResult', result(true))).toEqual(FAILED)
  expect(await colors($, 'ToolProgress', { tool_use_id: 't1', tool: 'Bash', hint: '(ctrl+b)' })).toEqual(RUNNING)
})

test('a call the person stopped did not fail', async ($, on) => {
  engine(on)
  expect(await colors($, 'ToolUse', use({ isErrored: true, isInterrupted: true }))).toEqual(DONE)
  expect(await colors($, 'ToolGroup', group([{ isErrored: true, isInterrupted: true }]))).toEqual(DONE)
})

test('a folded group is at work while any call is, and failed when any did', async ($, on) => {
  engine(on)
  expect(await colors($, 'ToolGroup', group([{}, {}]))).toEqual(DONE)
  expect(await colors($, 'ToolGroup', group([{ isErrored: true }, {}]))).toEqual(FAILED)
  expect(await colors($, 'ToolGroup', group([{ isErrored: true }, { isRunning: true }]))).toEqual(RUNNING)
  expect(await colors($, 'ToolGroup', group([{}], { isActive: true }))).toEqual(RUNNING)
})

test('the tint is a part of the color over the surface, and the surface alone where either is no hex', async () => {
  expect(tint('#000000', '#ffffff')).toBe('#1f1f1f')
  expect(tint('#000', '#fff')).toBe('#1f1f1f')
  for (const [surface, color] of [['none', '#fff'], ['userMessageBackground', '#fff'], ['#000000', 'red']] as const) expect(tint(surface, color)).toBe(surface)
})

test('a call the engine draws no row for gets no block, and a result of its own opens one', async ($, on) => {
  engine(on)
  const none = [undefined, undefined]
  for (const tool of ['ListAgents', 'ToolSearch', 'SendMessage']) expect(await colors($, 'ToolUse', use({ tool }))).toEqual(none)
  for (const tool of ['ListAgents', 'ToolSearch']) expect(await colors($, 'ToolResult', { ...result(false), tool })).toEqual(none)
  // The ctrl+o view draws them all, and an error is always drawn.
  expect(await colors($, 'ToolUse', use({ tool: 'ToolSearch', isExpanded: true }))).toEqual(DONE)
  expect(await colors($, 'ToolResult', { ...result(true), tool: 'ToolSearch' })).toEqual(FAILED)

  const ui = await $.ui.mount({ plugin: 'quick-look', component: 'ToolResult', requestId: 'r1', surface: 'terminal', props: { ...result(false), tool: 'SendMessage' } } as unknown as Parameters<Engine['ui']['mount']>[0])
  const boxes = await ui.findAll({ type: 'Box' })
  expect(boxes.find(box => box.props.alignItems === 'stretch')?.props.marginTop).toBe(1)
  // And the air inside that the call's row would have given.
  expect(boxes.find(box => box.props.paddingRight === 2)?.props.paddingTop).toBe(1)
  await ui.unmount()
})

test('a folded group of calls the engine draws no row for gets no block', async ($, on) => {
  engine(on)
  const silent = [{ tool: 'ToolSearch' }, { tool: 'ListAgents' }]
  expect(await colors($, 'ToolGroup', group(silent))).toEqual([undefined, undefined])
  expect(await colors($, 'ToolGroup', group(silent, { isActive: true }))).toEqual([undefined, undefined])
  // Another call in it gives the line something to say.
  expect(await colors($, 'ToolGroup', group([...silent, { tool: 'Bash' }]))).toEqual(DONE)
  expect(await colors($, 'ToolGroup', group([{ tool: 'ToolSearch', isErrored: true }]))).toEqual(FAILED)
})
