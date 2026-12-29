import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import { PRESETS } from '../hooks/look/skin'
import { THEME_DEFAULTS, UNSKINNED } from '../hooks/look/theme'

const COLOR_FIELDS = Object.keys(THEME_DEFAULTS)
  .filter(field => !(UNSKINNED as readonly string[]).includes(field))
  .sort()
const NAMES = Object.keys(PRESETS)

/** `/skin <args>` as the person types it at the prompt, the way the engine raises it. */
const typed = (args: string) =>
  ({ command: 'skin', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } }) as const

test('every preset sets every color option but the panel background, and a dark or light theme; default is the manifest defaults', async () => {
  expect(NAMES).toEqual([
    'default',
    'tokyonight',
    'catppuccin-mocha',
    'catppuccin-latte',
    'gruvbox-dark',
    'nord',
    'rose-pine',
    'rose-pine-dawn',
    'kanagawa-wave',
    'everforest',
    'one-dark',
    'plum',
    'obsidian',
    'obsidian-light',
  ])
  for (const preset of Object.values(PRESETS)) {
    const { theme, ...colors } = preset
    expect(['dark', 'light']).toContain(theme)
    expect(Object.keys(colors).sort()).toEqual(COLOR_FIELDS)
  }
  const { panelBackground: _, ...skinned } = THEME_DEFAULTS
  expect(PRESETS.default).toEqual({ theme: 'dark', ...skinned })
})

test('with the status panel off, /skin is registered at the start of an interactive session', { options: { statusPanel: false } }, async ($, on) => {
  const registered: string[] = []
  on('command.register', ($, e) => {
    registered.push(e.name)
    return { value: { command: e.name } }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/project', surface: 'terminal', isInteractive: true })

  expect(registered).toEqual(['skin'])
})

test('with the status panel on, /skin and /panel are both registered', async ($, on) => {
  const registered: string[] = []
  on('env.get', () => ({ value: '/home/test' }))
  on('session.id', () => ({ value: 'session-1' }))
  on('fs.stat', () => ({ deny: 'no input yet' }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('store.get', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200_000 }, rateLimits: [] } }))
  on('command.register', ($, e) => {
    registered.push(e.name)
    return { value: { command: e.name } }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/project', surface: 'terminal', isInteractive: true })

  expect(registered.sort()).toEqual(['changes', 'panel', 'skin'])
})

test('/skin <name> sets the theme and every color option of that preset', async ($, on) => {
  const sets: Record<string, unknown> = {}
  on('config.set', ($, e) => {
    sets[e.key] = e.value
    return { value: e.value }
  })

  const { text } = await $.command.run(typed(' Nord '))

  expect(sets).toEqual({
    theme: 'dark',
    'quick-look.accent': '#88c0d0',
    'quick-look.surface': '#3b4252',
    'quick-look.promptSurface': '#3b4252',
    'quick-look.toolBar': '#4c566a',
    'quick-look.error': '#bf616a',
    'quick-look.muted': '#81a1c1',
    'quick-look.command': '#a3be8c',
    'quick-look.background': '#2e3440',
  })
  expect(text).toMatch(/nord/)
})

test('plum gives the prompts a background of their own; the other presets draw them as the tool blocks', async () => {
  for (const [name, preset] of Object.entries(PRESETS)) {
    expect(preset.promptSurface === preset.surface).toBe(!['plum', 'obsidian', 'obsidian-light'].includes(name))
  }
})

test('a light preset switches Claude Code to its light theme', async ($, on) => {
  const sets: Record<string, unknown> = {}
  on('config.set', ($, e) => {
    sets[e.key] = e.value
    return { value: e.value }
  })

  await $.command.run(typed('catppuccin-latte'))

  expect(sets.theme).toBe('light')
  expect(sets['quick-look.background']).toBe('#e6e9ef')
})

test('/skin alone lists every preset and changes nothing', async ($, on) => {
  const sets: string[] = []
  on('config.set', ($, e) => {
    sets.push(e.key)
    return { value: e.value }
  })

  const { text } = await $.command.run(typed(''))

  for (const name of NAMES) expect(text).toContain(name)
  expect(text).toContain('/skin <name>')
  expect(sets).toEqual([])
})

test('an unknown preset is named back with the list, and nothing changes', async ($, on) => {
  const sets: string[] = []
  on('config.set', ($, e) => {
    sets.push(e.key)
    return { value: e.value }
  })

  const { text } = await $.command.run(typed('solarized'))

  expect(text).toContain('solarized')
  for (const name of NAMES) expect(text).toContain(name)
  expect(sets).toEqual([])
})

test('a refused option is reported, the rest still applied', async ($, on) => {
  const sets: string[] = []
  on('config.set', ($, e) => {
    if (e.key === 'theme') return { deny: 'set by managed settings' }
    sets.push(e.key)
    return { value: e.value }
  })

  const { text } = await $.command.run(typed('tokyonight'))

  expect(sets).toHaveLength(8)
  expect(text).toContain('theme')
  expect(text).toContain('set by managed settings')
})

/** Stand-ins for what the picker calls; every option written and pane opened or closed is kept. */
const picker = (on: On, isPlaced = true) => {
  const sets: Record<string, unknown> = {}
  const opened: unknown[] = []
  const closed: string[] = []
  const toasts: string[] = []
  on('config.set', ($, e) => {
    sets[e.key] = e.value
    return { value: e.value }
  })
  on('ui.open', ($, e) => {
    opened.push(e)
    return { value: isPlaced ? { isPlaced } : { isPlaced, reason: 'no surface' } } as never
  })
  on('ui.close', ($, e) => {
    closed.push(e.id)
    return { value: undefined } as never
  })
  on('ui.toast', ($, e) => {
    toasts.push(e.text)
    return { value: undefined } as never
  })
  on('ui.focus', { plugin: '*' }, () => ({}))
  return { sets, opened, closed, toasts }
}

const skinPane = {
  plugin: 'quick-look',
  component: 'Pane',
  requestId: 'quick-look-skin',
  surface: 'terminal',
  props: { title: 'Skin', isFocused: true, bodyColumns: 60, placement: 'full', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const

test('/skin alone opens a picker that takes the keys', async ($, on) => {
  const { opened, sets } = picker(on)

  const { text } = await $.command.run(typed(''))

  expect(opened).toEqual([expect.objectContaining({ id: 'quick-look-skin', focus: true, closeOnEscape: true, placement: 'full' })])
  expect(text).toContain('/skin <name>')
  expect(text).not.toContain('gruvbox-dark')
  expect(sets).toEqual({})
})

test('the picker starts on the preset in use, and a press applies the one chosen and closes it', async ($, on) => {
  const { sets, closed, toasts } = picker(on)
  const ui = await $.ui.mount(skinPane)

  expect((await ui.find({ key: 'skin:default' }))?.props.autoFocus).toBe(true)
  await ui.press({ key: 'skin:nord' })

  expect(sets['quick-look.accent']).toBe('#88c0d0')
  expect(closed).toEqual(['quick-look-skin'])
  expect(toasts[0]).toContain('nord')
  await ui.unmount()
})

test('the sample shows the preset the keys are on, and nothing is applied', async ($, on) => {
  const { sets } = picker(on)
  const ui = await $.ui.mount(skinPane)
  expect(await ui.find({ type: 'Text', text: /Preview: default/ })).toBeDefined()

  // The test's call reaches the hook as given: this is the event the engine raises for a moved ring.
  await $.ui.focus({ component: 'Pane', requestId: 'quick-look-skin', plugin: 'quick-look', element: 'skin:nord' } as never)

  expect(await ui.find({ type: 'Text', text: /Preview: nord/ })).toBeDefined()
  expect(sets).toEqual({})
  await ui.unmount()
})

test('obsidian is black and white, with a red that tells a failure apart', async () => {
  expect(PRESETS.obsidian).toEqual({
    theme: 'dark', accent: '#ffffff', surface: '#1a1a1a', promptSurface: '#2a2a2a', toolBar: '#3a3a3a',
    error: '#e5675f', muted: '#a0a0a0', command: '#c0c0c0', background: '#000000',
  })
})
