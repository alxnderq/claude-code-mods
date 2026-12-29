import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { isOwnPrompt } from '../hooks/tabs/prompts'
import { pane, press, startSession, texts, world } from './world'

type Row = { role: 'user' | 'assistant'; text: string; uuid: string; toolUses: never[] }
const row = (uuid: string, text: string, role: Row['role'] = 'user'): Row => ({ role, text, uuid, toolUses: [] })

/** The conversation, how often it was read, the rows scrolled to, and what the engine answers. */
const conversation = (on: On, rows: Row[]) => {
  const talk = { rows, reads: 0, scrolls: [] as unknown[], toasts: [] as string[], deny: '' }
  on('session.messages', () => {
    talk.reads++
    return { value: talk.rows } as never
  })
  on('ui.toast', (_$, e) => {
    talk.toasts.push(String((e as { text?: unknown }).text))
    return { value: undefined } as never
  })
  return talk
}

const numbered = (count: number) => Array.from({ length: count }, (_, i) => row(`u${i + 1}`, `prompt ${i + 1}`))
const buttons = async ($: Engine) => {
  await press($, 'tab:prompts')
  const ui = await $.ui.mount(pane())
  const found = (await ui.findAll({ type: 'Button' })).filter(button => String(button.key).startsWith('prompt:'))
  await ui.unmount()
  return found.map(({ key, text }) => ({ key, text }))
}

test('the Prompts tab lists what the person sent, numbered, newest first, each on one line', async ($, on) => {
  const { clock } = world(on)
  conversation(on, [row('a', 'fix the\n  build'), row('b', 'Sure', 'assistant'), row('c', ''), row('d', 'now ship it')])
  await startSession($, clock)
  expect(await buttons($)).toEqual([{ key: 'prompt:d', text: '2  now ship it' }, { key: 'prompt:a', text: '1  fix the build' }])
  const all = await texts($)
  expect(all).toContain('PROMPTS')
})

test('before the first prompt the tab says so', async ($, on) => {
  const { clock } = world(on)
  conversation(on, [])
  await startSession($, clock)
  await press($, 'tab:prompts')
  expect(await texts($)).toContain('No prompts yet.')
})

test('rows Claude Code writes in the person\'s name are not prompts', async () => {
  for (const text of [
    '', '  ', '<command-name>/theme</command-name>', '<local-command-stdout>ok</local-command-stdout>', '<local-command-caveat>x',
    '<task-notification>\n<task-id>', '<system-reminder>x', '<bash-input>ls</bash-input>', '[Request interrupted by user]',
    '[Image: source: /tmp/1.png]', 'Base directory for this skill: /x', 'This session is being continued from a previous conversation that',
    'Another Claude session sent a message:\n<agent-message',
  ]) expect(isOwnPrompt(text)).toBe(false)
  for (const text of ['hi', '[Image #1] like this?', '<div> does not close', '/tmp is full']) expect(isOwnPrompt(text)).toBe(true)
})

test('the tab holds them all, up to the last 200', async ($, on) => {
  const { clock } = world(on)
  conversation(on, numbered(230))
  await startSession($, clock)
  const found = await buttons($)
  expect(found).toHaveLength(200)
  expect(found[0]?.text).toBe('230  prompt 230')
  expect(found.at(-1)?.text).toBe(' 31  prompt 31')
})

test('the Panel tab has none of them', async ($, on) => {
  const { clock } = world(on)
  conversation(on, numbered(2))
  await startSession($, clock)
  expect(await texts($)).not.toContain('PROMPTS')
})

test('a press takes the transcript to that prompt; a refusal says why', async ($, on) => {
  const { clock } = world(on)
  const talk = conversation(on, numbered(2))
  on('ui.scroll', (_$, e) => {
    talk.scrolls.push(e)
    return (talk.deny ? { deny: talk.deny } : {}) as never
  })
  await startSession($, clock)
  await press($, 'tab:prompts')
  await press($, 'prompt:u1')
  await clock.advance(0)
  // The kit draws no transcript, so its engine refuses the row: the refusal reaches the person.
  expect(talk.scrolls.length + talk.toasts.length).toBe(1)
})

test('the list is read again after a prompt or a turn, never while idle', async ($, on) => {
  const { clock } = world(on)
  const talk = conversation(on, numbered(1))
  on('prompt.submit', (_$, e) => ({ text: e.text }) as never)
  await startSession($, clock)
  const idle = talk.reads
  await clock.advance(5000)
  expect(talk.reads).toBe(idle)

  talk.rows = numbered(2)
  await $.prompt.submit({ text: 'prompt 2', origin: { kind: 'composer' } } as never)
  await clock.advance(2000)
  expect(await buttons($)).toHaveLength(2)
})
