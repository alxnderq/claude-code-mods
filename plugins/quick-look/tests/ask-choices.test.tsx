import { expect, test } from 'claude-code/testing'
import type { Engine, On } from 'claude-code/testing'

const RULE = 'quick-look:ask-choices'

const ids = async ($: Engine, on: On, tools: string[]) => {
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'You are Claude Code.', scope: 'shared' as const }] }))
  const { sections } = await $.prompt.compose({
    model: 'claude-opus-5-5',
    promptModel: 'claude-opus-5-5',
    surfaces: ['terminal'],
    tools,
    outputStyle: null,
    traits: [],
  })
  return sections.map(section => section.id)
}

test('Claude is asked to put a closed question to the person as a pick', async ($, on) => {
  expect(await ids($, on, ['Bash', 'AskUserQuestion'])).toContain(RULE)
})

test('no rule where the request has no way to ask', async ($, on) => {
  expect(await ids($, on, ['Bash'])).not.toContain(RULE)
})

test('askChoices off leaves questions as they are', { options: { askChoices: false } }, async ($, on) => {
  expect(await ids($, on, ['AskUserQuestion'])).not.toContain(RULE)
})

test('with command frames off the rule is still there', { options: { commandFrames: false } }, async ($, on) => {
  expect(await ids($, on, ['AskUserQuestion'])).toEqual(['intro', RULE])
})

/** What the model reads beside a prompt, as the hooks leave it. */
const submitted = async ($: Engine, extra: object = {}) => {
  const result = await $.prompt.submit({ text: 'hello', origin: { kind: 'composer' }, ...extra } as never)
  return (result.context ?? []).join('\n')
}

const world = (on: On) => {
  const state = { session: 'session-1' }
  on('prompt.submit', (_$, e) => ({ text: e.text, context: e.context }) as never)
  on('session.id', () => ({ value: state.session }) as never)
  on('session.surfaces', () => ({ value: ['terminal'] }) as never)
  on('session.compact', (_$, e) => ({ messages: e.messages }) as never)
  return state
}

test('a session already open gets the rule beside its next prompt, once', async ($, on) => {
  world(on)
  expect(await submitted($)).toContain('AskUserQuestion')
  expect(await submitted($)).not.toContain('AskUserQuestion')
})

test('another session, and a compacted one, get it again', async ($, on) => {
  const state = world(on)
  await submitted($)
  state.session = 'session-2'
  expect(await submitted($)).toContain('AskUserQuestion')
  await $.session.compact({ trigger: 'manual', messages: [{ role: 'user', text: 'hi', toolUses: [] }] } as never)
  expect(await submitted($)).toContain('AskUserQuestion')
})

test('a slash command carries no rule', async ($, on) => {
  world(on)
  expect(await submitted($, { command: { name: 'panel', args: '' } })).not.toContain('AskUserQuestion')
})

test('askChoices off adds nothing to a prompt', { options: { askChoices: false } }, async ($, on) => {
  world(on)
  expect(await submitted($)).not.toContain('AskUserQuestion')
})
