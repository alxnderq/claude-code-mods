import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

const PLACEHOLDER = {
  plugin: 'quick-look',
  component: 'Placeholder',
  requestId: 'placeholder',
  surface: 'terminal',
  props: { text: null, sessionId: 'session-1', file: null },
} as const

/** What the engine was handed for the empty prompt: it asks only a hook that names the site. */
const placeholder = async ($: Engine, on: On) => {
  let handed: string | null | undefined
  on('ui.render', { component: 'Placeholder' }, ($, e, next) => {
    handed = e.props.text

    return next(e)
  })
  await (await $.ui.mount(PLACEHOLDER)).unmount()
  return handed
}

test('the empty prompt says what to type', async ($, on) => {
  expect(await placeholder($, on)).toBe('type, or / for commands')
})

test('the placeholder is an option', { options: { placeholder: 'ask away' } }, async ($, on) => {
  expect(await placeholder($, on)).toBe('ask away')
})

test('left empty, the placeholder stays the engine\'s', { options: { placeholder: '' } }, async ($, on) => {
  expect(await placeholder($, on)).toBeNull()
})

// --- The prompt beside the panel ------------------------------------------------

function world(on: On) {
  const live = { isShown: true }
  const clock = mock.clock(on, { now: 1_000_000 })
  on('env.get', () => ({ value: '/home/test' }))
  on('session.id', () => ({ value: 'session-1' }))
  on('session.model', () => ({ value: 'claude-opus-5-6' }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 1000 }, rateLimits: [] } as never }))
  on('agent.list', () => ({ value: [] }))
  on('store.get', () => ({ value: undefined }))
  on('fs.stat', () => ({ deny: 'none' }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } as never }))
  on('command.register', () => ({ value: { command: 'panel' } }))
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('ui.panes', () => ({
    value: [{ id: 'quick-look-status', title: 'Status', isShown: live.isShown, isFocused: false, isPlaced: live.isShown }],
  }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>engine</Text>
  })
  return { live, clock }
}

const drawPanel = async ($: Engine, bodyColumns: number, placement: 'dock' | 'inline' = 'dock') => {
  const ui = await $.ui.mount({
    plugin: 'quick-look',
    component: 'Pane',
    requestId: 'quick-look-status',
    surface: 'terminal',
    props: { title: 'Status', isFocused: false, bodyColumns, placement, scroll: { offset: 0, bodyRows: 40 }, view: {} },
  })
  await ui.unmount()
}

/** The columns the cell beside the prompt takes from it; null when none is drawn. */
const taken = async ($: Engine, maxColumns = 60) => {
  const ui = await $.ui.mount({
    plugin: 'quick-look',
    component: 'BesidePrompt',
    requestId: 'beside-prompt',
    surface: 'terminal',
    props: { maxColumns, floatRows: 10, floatColumns: 40, isWorking: false, view: {} },
  })
  const cell = (await ui.findAll({ type: 'Box' })).find(box => typeof box.props.width === 'number')
  await ui.unmount()
  return cell?.props.width ?? null
}

const start = ($: Engine) => $.session.start({ cwd: '/project', surface: 'terminal', isInteractive: true })

test('beside a docked panel the prompt ends where the panel starts, and follows its width', async ($, on) => {
  const { live, clock } = world(on)
  await start($)
  expect(await taken($)).toBeNull()

  await drawPanel($, 48)
  await clock.advance(500)
  // One column less than the panel: the prompt's lines end under the divider, closing the corner.
  expect(await taken($)).toBe(47)

  await drawPanel($, 54)
  await clock.advance(500)
  expect(await taken($)).toBe(53)
  // Never more than the engine gives.
  expect(await taken($, 30)).toBe(30)

  live.isShown = false
  await clock.advance(500)
  expect(await taken($)).toBeNull()
})

test('a panel over the prompt takes nothing from it', async ($, on) => {
  const { clock } = world(on)
  await start($)
  await drawPanel($, 48, 'inline')
  await clock.advance(500)
  expect(await taken($)).toBeNull()
})

test('with narrowPrompt off the prompt keeps the whole width', { options: { narrowPrompt: false } }, async ($, on) => {
  const { clock } = world(on)
  await start($)
  await drawPanel($, 48)
  await clock.advance(500)
  expect(await taken($)).toBeNull()
})
