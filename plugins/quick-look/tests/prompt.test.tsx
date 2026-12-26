import { expect, test } from 'claude-code/testing'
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
