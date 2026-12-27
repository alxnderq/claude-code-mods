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
