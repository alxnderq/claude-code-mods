import { speedText } from '../hooks/transcript/activity'
import { expect, test, type Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

const USAGE = {
  input_tokens: 826,
  output_tokens: 587,
  cache_read_input_tokens: 263_689,
  cache_creation_input_tokens: 0,
  model: 'claude-opus-5-5',
}

const world = (on: On) => {
  on('turn.start', ($, e) => ({ turnId: e.turnId }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200_000 }, rateLimits: [], cost: { usd: 0 } } }))
}

const turn = { answer: 'done', durationMs: 18_600, isAborted: false, turnId: 't1', reason: 'answer' as const, usage: USAGE }

const row = (component: 'ToolUse' | 'ToolResult', tool: string, props: Record<string, unknown>) => ({
  plugin: 'quick-look',
  component,
  requestId: 'tool-1',
  surface: 'terminal' as const,
  props: { tool_use_id: 'tool-1', tool, isRunning: false, isErrored: false, isInterrupted: false, input: {}, output: undefined, ...props },
})

type Drawing = { findAll: (q: { type: string }) => Promise<{ text?: string }[]> }
const drawn = async (ui: Drawing) => (await ui.findAll({ type: 'Text' })).map(text => text.text ?? '').join('\n')

const footer = (requestId: string, durationMs = 18_600) => ({
  plugin: 'quick-look',
  component: 'TurnDuration' as const,
  requestId,
  surface: 'terminal' as const,
  props: { word: 'Baked', durationMs },
})

const SPEED = '32 tok/s · out 587 · in 826 · cache 264k/0 · total 265k'

const startTurn = ($: Engine, turnId: string) => $.turn.start({ turnId, text: 'go' })

test('the turn footer says the speed and tokens after the time, with no line of its own', async ($, on) => {
  world(on)
  await startTurn($, 't1')
  const { text } = await $.turn.complete(turn)
  expect(text).toBe('done')
  expect(await drawn(await $.ui.mount(footer('f1')))).toContain(SPEED)
})

test('a footer drawn before the turn is counted gets its speed too', async ($, on) => {
  world(on)
  await startTurn($, 't1')
  const ui = await $.ui.mount(footer('f1'))
  expect(await drawn(ui)).not.toContain('tok/s')
  await $.turn.complete(turn)
  expect(await drawn(ui)).toContain(SPEED)
})

test('each footer keeps the speed of its own turn', async ($, on) => {
  world(on)
  await startTurn($, 't1')
  await $.turn.complete(turn)
  const first = await $.ui.mount(footer('f1'))
  await startTurn($, 't2')
  await $.turn.complete({ ...turn, turnId: 't2', usage: { ...USAGE, output_tokens: 186 } })
  expect(await drawn(await $.ui.mount(footer('f2')))).toContain('10 tok/s')
  expect(await drawn(first)).toContain(SPEED)
})

test('an agent run leaves the footer with its time alone', async ($, on) => {
  world(on)
  await startTurn($, 't1')
  await $.turn.complete({ ...turn, agentId: 'a1' })
  expect(await drawn(await $.ui.mount(footer('f1')))).not.toContain('tok/s')
})

test('turnStats off leaves the footer with its time alone', { options: { turnStats: false } }, async ($, on) => {
  world(on)
  await startTurn($, 't1')
  await $.turn.complete(turn)
  expect(await drawn(await $.ui.mount(footer('f1')))).not.toContain('tok/s')
})

test('a memory call and its result are a short line each', async $ => {
  const call = await $.ui.mount(row('ToolUse', 'mcp__engram__mem_search', { input: { query: 'hyprland profiles' } }))
  expect(await drawn(call)).toContain('search “hyprland profiles”')

  const result = await $.ui.mount(
    row('ToolResult', 'mcp__plugin_engram_engram__mem_search', { output: [{ type: 'text', text: 'Found 4 memories:' }] }),
  )
  expect(await drawn(result)).toContain('✓ 4 results')
})

test('a delegated agent is a card with its type, model, effort and task', async $ => {
  const ui = await $.ui.mount(
    row('ToolUse', 'Agent', {
      isRunning: true,
      input: { subagent_type: 'Explore', model: 'sonnet', effort: 'medium', description: 'Map the panel', prompt: 'x' },
    }),
  )
  const all = await drawn(ui)
  expect(all).toContain('Delegating')
  expect(all).toContain('Explore · sonnet · medium')
  expect(all).toContain('Map the panel')
})

test('token counts are shortened: a decimal under 100k, then whole thousands, then millions', async () => {
  const text = speedText({ output_tokens: 4146, input_tokens: 14, cache_read_input_tokens: 999_600, cache_creation_input_tokens: 2000 }, 1000)
  expect(text).toBe('4146 tok/s · out 4.1k · in 14 · cache 1M/2k · total 1M')
})
