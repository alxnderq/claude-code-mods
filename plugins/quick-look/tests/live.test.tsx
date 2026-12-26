import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

const ERROR = '#ff6b5b'
const MUTED = '#7f7f8a'
const TOOL_BAR = '#55555f'

/** The engine beneath: it draws the text it was handed, so a test sees what a hook left to it. */
const engine = (on: On) =>
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    const props = e.props as { word?: string; message?: string | null; text?: string }

    return <Text>{`engine: ${props.message ?? props.word ?? props.text ?? ''}`}</Text>
  })

const draw = async ($: Engine, component: 'Spinner' | 'UserMessage' | 'ToolProgress', props: object, surface: 'terminal' | 'desktop' = 'terminal') => {
  const ui = await $.ui.mount({ plugin: 'quick-look', component, requestId: 'row', surface, props } as never)
  const texts = (await ui.findAll({ type: 'Text' })).map(({ text, props }) => ({ text, color: props.color }))
  const boxes = (await ui.findAll({ type: 'Box' })).map(({ props }) => props)
  await ui.unmount()
  return { texts, boxes, line: texts[0]?.text }
}

// --- The spinner ------------------------------------------------------------

const spinner = (mode: string, message: string | null = null) => ({ word: 'Sauteing', message, suffix: '…', mode })

test('the spinner says what the turn is doing, set in with the replies\' text', async ($, on) => {
  engine(on)
  for (const [mode, word] of [
    ['requesting', 'Thinking'],
    ['thinking', 'Thinking'],
    ['tool-input', 'Preparing'],
    ['tool-use', 'Working'],
    ['responding', 'Writing'],
  ] as const) {
    const { line, boxes } = await draw($, 'Spinner', spinner(mode))
    expect(line).toBe(`engine: ${word}`)
    expect(boxes[0]?.paddingLeft).toBe(5)
  }
})

test('a message over the spinner\'s word is kept, and other surfaces keep their row', { options: { terminalOnly: false } }, async ($, on) => {
  engine(on)
  expect((await draw($, 'Spinner', spinner('thinking', 'Compacting'))).line).toBe('engine: Compacting')
  expect((await draw($, 'Spinner', spinner('thinking'), 'desktop')).line).toBe('engine: Sauteing')
})

// --- The hint under a running command ----------------------------------------

const progress = (hint: string) => ({ tool_use_id: 't1', kind: 'background_hint', hint })

test('the hint under a running command goes on with its block, without parentheses', async ($, on) => {
  engine(on)
  const { line, texts, boxes } = await draw($, 'ToolProgress', progress('(ctrl+b to run in background)'))
  expect(line).toBe('ctrl+b to run in background')
  expect(texts[0]?.color).toBe(MUTED)
  expect(bar(boxes)).toBe('warning')
  // Right under the block, which left its own row of air.
  expect(boxes[0]?.marginTop).toBe(0)
})

test('a hint another mod emptied stays empty', async ($, on) => {
  engine(on)
  expect((await draw($, 'ToolProgress', progress(''))).boxes).toHaveLength(0)
})

// --- Notifications ----------------------------------------------------------

const notice = (status?: string, extra: object = {}) => ({
  text: 'Background command finished',
  origin: { kind: 'task-notification' },
  isExpanded: false,
  task: { id: 'b1', ...(status ? { status } : {}) },
  ...extra,
})

const bar = (boxes: Record<string, unknown>[]) => boxes.find(box => box.width === 1)?.backgroundColor

test('a task\'s notification is a block with its duration, its bar red when the task failed', async ($, on) => {
  engine(on)
  const done = await draw($, 'UserMessage', notice('completed', { task: { id: 'b1', status: 'completed', durationMs: 122_000 } }))
  expect(bar(done.boxes)).toBe(TOOL_BAR)
  expect(done.line).toBe('Background command finished · 2m 2s')
  expect(done.texts[0]?.color).toBe(MUTED)

  expect(bar((await draw($, 'UserMessage', notice('failed'))).boxes)).toBe(ERROR)
  expect(bar((await draw($, 'UserMessage', notice('killed'))).boxes)).toBe(TOOL_BAR)
  expect(bar((await draw($, 'UserMessage', notice(undefined, { task: undefined }))).boxes)).toBe(TOOL_BAR)
})

test('an expanded notification stays the engine\'s', async ($, on) => {
  engine(on)
  expect((await draw($, 'UserMessage', notice('completed', { isExpanded: true }))).line).toBe('engine: Background command finished')
})

test('with the look off, both stay the engine\'s', { options: { opencodeStyle: false } }, async ($, on) => {
  engine(on)
  expect((await draw($, 'Spinner', spinner('thinking'))).line).toBe('engine: Sauteing')
  expect((await draw($, 'UserMessage', notice('failed'))).line).toBe('engine: Background command finished')
})
