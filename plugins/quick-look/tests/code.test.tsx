import { expect, test } from 'claude-code/testing'

// The defaults: a test loads the mod with no option set.
const TOOL_BAR = '#55555f'
const COMMAND = 'bashBorder'

const reply = (text: string) => ({
  plugin: 'quick-look',
  surface: 'terminal' as const,
  component: 'AssistantMessage' as const,
  requestId: 'msg-1',
  props: { text, isFirstOfReply: true },
  viewport: { columns: 200, rows: 50, isFullscreen: true },
})

const TS = 'Before\n\n```ts title="a.ts"\nconst x = 1\n\nconst y = 2\n```\n\nAfter'

type Engine = Parameters<Parameters<typeof test>[1]>[0]

const draw = async ($: Engine, text: string) => {
  const ui = await $.ui.mount(reply(text))
  const code = (await ui.findAll({ type: 'Code' })).map(({ props }) => ({ source: props.source, language: props.language }))
  const texts = (await ui.findAll({ type: 'Text' })).map(({ text }) => text)
  const prose = (await ui.findAll({ type: 'Markdown' })).map(({ props }) => props.text)
  const borders = (await ui.findAll({ type: 'Box' })).filter(({ props }) => props.borderStyle).map(({ props }) => props.borderColor)
  await ui.unmount()
  return { code, texts, prose, borders }
}

test('a code block has a frame of its own, named after its language, between the prose around it', async $ => {
  const { code, texts, prose, borders } = await draw($, TS)
  expect(code).toEqual([{ source: 'const x = 1\n\nconst y = 2', language: 'ts' }])
  expect(texts).toContain('ts')
  expect(prose).toEqual(['Before', 'After'])
  expect(borders).toEqual([TOOL_BAR])
})

test('its button copies the code alone', async ($, on) => {
  const copies: string[] = []
  on('ui.copy', (_$, e) => {
    copies.push((e as { text: string }).text)
    return { value: { isCopied: true } }
  })
  const ui = await $.ui.mount(reply(TS))
  await ui.press({ key: 'copy:code:1' })
  expect(copies).toEqual(['const x = 1\n\nconst y = 2'])
  await ui.unmount()
})

test('a block with no language is named text', async $ => {
  const { code, texts } = await draw($, '```\na -> b\n```')
  expect(code[0]?.source).toBe('a -> b')
  expect(texts).toContain('text')
})

test('a shell command keeps its own label and color beside a code block', async $ => {
  const { texts, borders } = await draw($, '```bash\nls\n```\n\n```json\n{}\n```')
  expect(texts).toContain('❯ command')
  expect(borders).toEqual([COMMAND, TOOL_BAR])
})

test('a block still open, empty or inside a list stays in the markdown', async $ => {
  for (const text of ['```ts\nconst x = 1', '```ts\n```', '1. Step\n\n   ```ts\n   const x = 1\n   ```\n\n2. Next']) {
    const { code, prose } = await draw($, text)
    expect(code).toHaveLength(0)
    expect(prose).toEqual([text])
  }
})

test('with commandFrames off, code stays in the markdown', { options: { commandFrames: false } }, async $ => {
  expect((await draw($, TS)).code).toHaveLength(0)
})
