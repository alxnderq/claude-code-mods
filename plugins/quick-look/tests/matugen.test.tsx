import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import { matugenPreset } from '../hooks/look/matugen'

const FILE = '/home/test/.local/state/serpantinum/qs_matugen_colors.json'
const DARK = { base: '#0e0e13', mantle: '#1b1b21', surface1: '#2a292f', sapphire: '#3d4279', blue: '#bec2ff', red: '#ffb4ab', subtext1: '#91909a', peach: '#e7b9d5' }

/** `/skin <args>` as the person types it. */
const typed = (args: string) =>
  ({ command: 'skin', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } }) as const

/** A session with the palette file in memory, a store, and every option written. */
const world = (on: On, colors: object | null = DARK) => {
  const clock = mock.clock(on, { now: 0 })
  const state = { colors }
  const sets: Record<string, unknown> = {}
  const stored = new Map<string, unknown>()
  on('env.get', (_$, e) => ({ value: e.name === 'HOME' ? '/home/test' : undefined }))
  on('fs.read', (_$, e) => (e.path === FILE && state.colors ? { value: JSON.stringify(state.colors) } : { deny: `ENOENT: ${e.path}` }))
  on('fs.stat', () => ({ deny: 'no settings file' }))
  on('store.get', (_$, e) => ({ value: stored.get(e.key) as never }))
  on('store.set', (_$, e) => {
    stored.set(e.key, e.value)
    return { value: undefined } as never
  })
  on('store.delete', (_$, e) => {
    stored.delete(e.key)
    return { value: undefined } as never
  })
  on('config.set', (_$, e) => {
    sets[e.key] = e.value
    return { value: e.value }
  })
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  return { clock, state, sets }
}

const start = { cwd: '/project', surface: 'terminal', isInteractive: true } as const

test('the palette maps to every color, a dark or light theme by its base; a partial or odd one is no preset', async () => {
  expect(matugenPreset(DARK)).toEqual({
    theme: 'dark', accent: '#bec2ff', surface: '#1b1b21', promptSurface: '#2a292f', toolBar: '#3d4279',
    error: '#ffb4ab', muted: '#91909a', command: '#e7b9d5', background: '#0e0e13',
  })
  expect(matugenPreset({ ...DARK, base: '#fbf8ff' })?.theme).toBe('light')
  expect(matugenPreset({ ...DARK, blue: undefined })).toBeNull()
  expect(matugenPreset({ ...DARK, blue: 'red' })).toBeNull()
  expect(matugenPreset(null)).toBeNull()
})

test('/skin matugen applies the wallpaper colors, and follows them when they change', { options: { statusPanel: false } }, async ($, on) => {
  const { clock, state, sets } = world(on)
  await $.session.start(start)

  await $.command.run(typed('matugen'))
  expect(sets['quick-look.accent']).toBe('#bec2ff')

  state.colors = { ...DARK, blue: '#ff8800' }
  await clock.advance(3_000)
  expect(sets['quick-look.accent']).toBe('#ff8800')
})

test('colors that did not change are written once', { options: { statusPanel: false } }, async ($, on) => {
  const { clock, sets } = world(on)
  await $.session.start(start)
  await $.command.run(typed('matugen'))
  delete sets['quick-look.accent']

  await clock.advance(9_000)

  expect(sets['quick-look.accent']).toBeUndefined()
})

test('another preset stops following the wallpaper', { options: { statusPanel: false } }, async ($, on) => {
  const { clock, state, sets } = world(on)
  await $.session.start(start)
  await $.command.run(typed('matugen'))
  await $.command.run(typed('nord'))

  state.colors = { ...DARK, blue: '#ff8800' }
  await clock.advance(9_000)

  expect(sets['quick-look.accent']).toBe('#88c0d0')
})

test('without the palette file there is no matugen preset', async ($, on) => {
  const { sets } = world(on, null)

  const { text } = await $.command.run(typed('matugen'))

  expect(text).toContain('No preset named "matugen"')
  expect(sets).toEqual({})
})
