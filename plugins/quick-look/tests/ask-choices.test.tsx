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
