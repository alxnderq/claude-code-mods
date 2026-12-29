import { expect, test } from 'claude-code/testing'
import { readPanelWidth } from '../hooks/panel/statusline'
import { tabLine } from '../hooks/tabs/tabs'
import { THEME_DEFAULTS } from '../hooks/look/theme'
import { HOME, pane, press, startSession, texts, typed, world } from './world'


test('the panel opens on a bar of six tabs, Panel shown, a line under them heavier under the shown one', async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)

  const ui = await $.ui.mount(pane())
  const buttons = (await ui.findAll({ type: 'Button' })).filter(button => String(button.props.key).startsWith('tab:'))
  expect(buttons.map(button => button.props.key)).toEqual(['tab:panel', 'tab:prompts', 'tab:files', 'tab:git', 'tab:todo', 'tab:docs'])
  expect(buttons.map(button => button.text)).toEqual(['Panel', 'Prompts', 'Files', 'Git', 'Todo', 'Docs'])
  // The engine would write a letter of its own before the label.
  expect(buttons.every(button => button.props.plain === true && button.props.hotkey === undefined)).toBe(true)
  const all = (await ui.findAll({ type: 'Text' })).map(text => text.text ?? '')
  // 60 columns less the gutter.
  expect(all).toContain(`──━━━━━${'─'.repeat(52)}`)
  await ui.unmount()

  await press($, 'tab:git')
  // Git starts after Panel and the space between two tabs.
  expect(await texts($)).toContain(`${'─'.repeat(28)}━━━${'─'.repeat(28)}`)
})

test('only what is under the tabs scrolls, so they stay in sight', async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)
  for (const tab of ['panel', 'prompts', 'git', 'todo', 'docs']) {
    await press($, `tab:${tab}`)
    const ui = await $.ui.mount(pane(12))
    const scrolled = (await ui.findAll({ type: 'Box' })).filter(box => box.props.overflowY === 'scroll')
    expect(scrolled).toHaveLength(1)
    expect(scrolled[0]?.text ?? '').not.toContain('Prompts')
    await ui.unmount()
  }
})

test("each tab's letter shows it, from a Button that takes no room", async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)

  const ui = await $.ui.mount(pane())
  const keys = (await ui.findAll({ type: 'Button' })).filter(button => String(button.props.key).startsWith('key:'))
  expect(keys.map(button => button.props.hotkey)).toEqual(['p', 'r', 'f', 'g', 't', 'd'])
  const hidden = (await ui.findAll({ type: 'Box' })).find(box => box.props.height === 0)
  expect(hidden?.props.overflow).toBe('hidden')
  await ui.unmount()

  await press($, 'key:todo')
  expect((await texts($)).some(text => text.startsWith('No tasks yet'))).toBe(true)
})

test('the letters are underlined while the panel holds the keys, as only then they work', async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)
  const underlined = async (isFocused: boolean) => {
    const ui = await $.ui.mount(pane(30, isFocused))
    const all = (await ui.findAll({ type: 'Text' })).filter(text => text.props.underline === true).map(text => text.text)
    await ui.unmount()
    return all
  }
  expect(await underlined(false)).toEqual([])
  expect(await underlined(true)).toEqual(['P', 'r', 'F', 'G', 'T', 'D'])
})

test('a narrow panel sets the tabs closer', async () => {
  expect(tabLine('docs', 35)).toEqual(['─'.repeat(31), '━━━━', ''])
  expect(tabLine('docs', 47)).toEqual(['─'.repeat(41), '━━━━', '─'.repeat(2)])
})

test('the Panel tab keeps its cards, and draws none from a board.md file', async ($, on) => {
  const { clock, write } = world(on)
  write(`${HOME}/.cache/refined-claude-code/projects/-home-test-projects-app/session-1/board.md`, '○ Add tests\n')
  await startSession($, clock)

  const all = await texts($)
  expect(all).toContain('AGENTS')
  expect(all).not.toContain('Add tests')
})

test('pressing a tab shows it, and Panel brings the cards back', async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)

  await press($, 'tab:git')
  expect(await texts($)).not.toContain('AGENTS')
  await press($, 'tab:panel')
  expect(await texts($)).toContain('AGENTS')
})

test('/panel with no tab opens the panel as before: at once, without asking for the keys, on the tab shown', async ($, on) => {
  const { clock, opened, closed } = world(on)
  await startSession($, clock)

  const { text } = await $.command.run(typed(''))
  expect(text).toBe('Status panel opened.')
  expect(opened).toEqual([{ id: 'quick-look-status', title: 'Status', columns: 48, backgroundColor: 'transparent' }])
  await clock.advance(100)
  expect(opened).toHaveLength(1)
  expect(closed).toEqual([])
  expect(await texts($)).toContain('AGENTS')
})

test('/panel <tab> shows that tab and opens the panel with the keys once the command has returned', async ($, on) => {
  const { clock, opened } = world(on)
  await startSession($, clock)

  const { text } = await $.command.run(typed(' Todo '))
  expect(text).toBe('Status panel opened on Todo: p, r, f, g, t and d switch tabs while it has the keys.')
  // Focus asked inside the command is refused (the composer is busy): the open comes after.
  expect(opened).toEqual([])
  await clock.advance(100)
  expect(opened).toEqual([{ id: 'quick-look-status', title: 'Status', columns: 48, backgroundColor: 'transparent', focus: true }])
  expect(await texts($)).toContain('No tasks yet: Claude lists the steps of longer work here.')
})

test('/panel <tab> while the panel is open closes it first, so the new opening gets the keys', async ($, on) => {
  const { clock, opened, closed } = world(on)
  await startSession($, clock)
  await $.command.run(typed(''))

  await $.command.run(typed('git'))
  await clock.advance(100)
  expect(closed).toEqual(['quick-look-status'])
  expect(opened.at(-1)).toEqual({ id: 'quick-look-status', title: 'Status', columns: 48, backgroundColor: 'transparent', focus: true })
  expect(await texts($)).not.toContain('AGENTS')
})

test('/panel with an unknown tab names the tabs and opens nothing', async ($, on) => {
  const { clock, opened } = world(on)
  await startSession($, clock)

  const { text } = await $.command.run(typed('logs'))
  expect(text).toBe('No tab "logs": /panel opens the panel, /panel panel, /panel prompts, /panel files, /panel git, /panel todo or /panel docs opens it on that tab.')
  await clock.advance(100)
  expect(opened).toEqual([])
  expect(await texts($)).toContain('AGENTS')
})

test('the shown tab is bold in the accent color, the others muted', async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)

  await press($, 'tab:git')
  const ui = await $.ui.mount(pane())
  const labels = (await ui.findAll({ type: 'Text' })).filter(text => /^(Panel|Prompts|Files|Git|Todo|Docs)$/.test(text.text ?? ''))
  expect(labels.map(text => [text.text, text.props.bold === true, text.props.color])).toEqual([
    ['Panel', false, THEME_DEFAULTS.muted],
    ['Prompts', false, THEME_DEFAULTS.muted],
    ['Files', false, THEME_DEFAULTS.muted],
    ['Git', true, THEME_DEFAULTS.accent],
    ['Todo', false, THEME_DEFAULTS.muted],
    ['Docs', false, THEME_DEFAULTS.muted],
  ])
  await ui.unmount()
})

test('the panel asks for the width the panelWidth option names', { options: { panelWidth: 60 } }, async ($, on) => {
  const { clock, opened } = world(on)
  await startSession($, clock)

  await $.command.run(typed(''))
  expect(opened).toEqual([{ id: 'quick-look-status', title: 'Status', columns: 60, backgroundColor: 'transparent' }])
})

test('a panelWidth that is no width keeps the default', async () => {
  for (const panelWidth of [0, -5, Number.NaN, '60', undefined]) {
    expect(readPanelWidth({ panelWidth } as Parameters<typeof readPanelWidth>[0])).toBe(48)
  }
  expect(readPanelWidth({ panelWidth: 60.7 })).toBe(60)
})
