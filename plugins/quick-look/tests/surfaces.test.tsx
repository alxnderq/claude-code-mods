import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

type Mount = Parameters<Engine['ui']['mount']>[0]

const ROWS = [
  { component: 'AssistantMessage', props: { text: 'Run:\n\n```bash\nls\n```', isFirstOfReply: true } },
  { component: 'UserMessage', props: { text: 'hi', origin: { kind: 'composer' }, isExpanded: false } },
  { component: 'UserMessage', props: { text: 'Done', origin: { kind: 'task-notification' }, isExpanded: false } },
  { component: 'CommandOutput', props: { command: 'cost', args: '', text: 'ok', isErrored: false } },
  { component: 'CommandOutput', props: { command: 'cost', args: '', text: 'bad', isErrored: true } },
]

/** What the engine is handed and draws, and the panes the mod opens. */
const beneath = (on: On) => {
  const opened: string[] = []
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{`engine:${JSON.stringify(e.props)}`}</Text>
  })
  on('ui.open', (_$, e) => {
    opened.push((e as { id: string }).id)
    return { value: { isPlaced: true } } as never
  })
  return opened
}

const mount = ($: Engine, row: { component: string; props: object }, surface: string) =>
  $.ui.mount({
    plugin: 'quick-look', requestId: 'row-1', ...row, surface,
    viewport: { columns: 200, rows: 50, isFullscreen: true },
  } as unknown as Mount)

const abovePrompt = { component: 'AbovePrompt', props: { isWorking: false, view: {} } }

test('by default an app keeps its own drawing of every row, with no panel opened', async ($, on) => {
  const opened = beneath(on)
  for (const row of ROWS) {
    const ui = await mount($, row, 'desktop')
    expect((await ui.find({ type: 'Text' }))?.text).toBe(`engine:${JSON.stringify(row.props)}`)
    expect(await ui.findAll({ type: 'Box' })).toHaveLength(0)
    await ui.unmount()
  }
  await (await mount($, abovePrompt, 'desktop')).unmount()
  expect(opened).toEqual([])
})

test('by default the terminal has the whole look, and its panel', async ($, on) => {
  const opened = beneath(on)
  for (const row of ROWS) {
    const ui = await mount($, row, 'terminal')
    expect((await ui.findAll({ type: 'Box' })).length).toBeGreaterThan(0)
    await ui.unmount()
  }
  await (await mount($, abovePrompt, 'terminal')).unmount()
  expect(opened).toEqual(['quick-look-status'])
})

test('with terminalOnly off, an app has the look and the panel too', { options: { terminalOnly: false } }, async ($, on) => {
  const opened = beneath(on)
  for (const row of ROWS) {
    const ui = await mount($, row, 'desktop')
    expect((await ui.findAll({ type: 'Box' })).length).toBeGreaterThan(0)
    await ui.unmount()
  }
  await (await mount($, abovePrompt, 'desktop')).unmount()
  expect(opened).toEqual(['quick-look-status'])
})

test('the fence rule is left out of the prompt only where no terminal draws', async ($, on) => {
  on('prompt.compose', () => ({ sections: [] }))
  const rules = async (surfaces: string[]) =>
    (await $.prompt.compose({ model: 'm', promptModel: 'm', surfaces, tools: [], outputStyle: null, traits: [] } as never)).sections.length
  expect(await rules(['desktop'])).toBe(0)
  expect(await rules(['terminal', 'mobile'])).toBe(1)
  expect(await rules([])).toBe(1)
})
