import { expect, test } from 'claude-code/testing'
import type { Engine, On } from 'claude-code/testing'
import { startSession, world } from './world'

/** The engine's own band, under the mod's. */
const engineBand = (on: On) =>
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

const band = (columns: number, isFullscreen = true) =>
  ({
    plugin: 'quick-look',
    component: 'AbovePrompt',
    requestId: 'above-prompt',
    surface: 'terminal',
    viewport: { columns, rows: 40, isFullscreen },
    props: {},
  }) as never

const hasButton = async ($: Engine, columns: number, isFullscreen = true) => {
  const ui = await $.ui.mount(band(columns, isFullscreen))
  const found = (await ui.findAll({ type: 'Button' })).length > 0
  await ui.unmount()
  return found
}

test('a terminal too narrow for the dock has a Panel button that opens the panel whole', async ($, on) => {
  const { clock, opened } = world(on)
  engineBand(on)
  await startSession($, clock)

  const ui = await $.ui.mount(band(57))
  await ui.press({ key: 'panel:open' })
  await ui.unmount()

  expect(opened.at(-1)).toMatchObject({ id: 'quick-look-status', placement: 'full', focus: true, closeOnEscape: true })
})

test('no Panel button where the panel docks, or where a click is not heard', async ($, on) => {
  const { clock } = world(on)
  engineBand(on)
  await startSession($, clock)

  expect(await hasButton($, 57)).toBe(true)
  expect(await hasButton($, 200)).toBe(false)
  expect(await hasButton($, 57, false)).toBe(false)
})

const drawn = async ($: Engine, placement: 'inline' | 'full' | 'dock', columns: number) => {
  const ui = await $.ui.mount({
    plugin: 'quick-look',
    component: 'Pane',
    requestId: 'quick-look-status',
    surface: 'terminal',
    viewport: { columns, rows: 40, isFullscreen: true },
    props: { title: 'Status', isFocused: false, bodyColumns: 50, placement, scroll: { offset: 0, bodyRows: 30 }, view: {} },
  })
  await ui.unmount()
}

test('a panel left boxed over the prompt closes, and comes back with the width', async ($, on) => {
  const { clock, opened, closed } = world(on)
  engineBand(on)
  await startSession($, clock)

  await drawn($, 'inline', 57)
  await clock.advance(100)
  expect(closed).toContain('quick-look-status')

  const before = opened.length
  await (await $.ui.mount(band(200))).unmount()
  await clock.advance(100)
  expect(opened.length).toBeGreaterThan(before)
})

test('a panel opened whole or docked stays', async ($, on) => {
  const { clock, closed } = world(on)
  await startSession($, clock)

  await drawn($, 'full', 57)
  await drawn($, 'dock', 200)
  await clock.advance(100)
  expect(closed).toEqual([])
})

test('/panel on a narrow terminal opens the panel whole', async ($, on) => {
  const { clock, opened } = world(on)
  engineBand(on)
  await startSession($, clock)
  await (await $.ui.mount(band(57))).unmount()

  await $.command.run({ command: 'panel', args: 'git' } as never)

  expect(opened.at(-1)).toMatchObject({ id: 'quick-look-status', placement: 'full' })
  await clock.advance(100)
})
