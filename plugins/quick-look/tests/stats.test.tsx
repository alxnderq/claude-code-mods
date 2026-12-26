import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { startSession, texts, world } from './world'

const tokens = (n: number, model: string) => ({ input_tokens: n, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, model })
const OPUS = 'claude-opus-5-6'
const HAIKU = 'claude-haiku-5-5-20260901'

const session = (on: On) => {
  const w = world(on)
  const talk = { result: {} as object, agents: [] as object[] }
  on('tool.call', () => talk.result as never)
  on('agent.list', () => ({ value: talk.agents as never }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  return { ...w, talk }
}
const turnEnd = ($: Engine, usage: object, agentId?: string) =>
  $.turn.complete({ answer: '', durationMs: 1000, isAborted: false, turnId: 't1', reason: 'answer', usage, ...(agentId ? { agentId } : {}) } as never)
const rows = async ($: Engine) => (await texts($)).map(text => text.trim())

test('the tools row tells the calls that failed, a refused one aside', async ($, on) => {
  const { clock, talk } = session(on)
  await startSession($, clock)
  const call = async (result: object) => {
    talk.result = result
    await $.tool.call({ tool: 'Bash', command: 'x' } as never)
    await clock.advance(0)
  }
  await call({ result: {} })
  await call({ deny: 'no' })
  expect(await rows($)).toContain('2 calls')
  expect((await rows($)).filter(text => text.endsWith('failed'))).toEqual([])
  await call({ isError: true, result: 'Exit code 1' })
  const all = await rows($)
  expect(all).toContain('3 calls')
  expect(all).toContain('· 1 failed')
})

test('with two models or more, each has its tokens, the most used first', async ($, on) => {
  const { clock } = session(on)
  await startSession($, clock)
  await turnEnd($, tokens(1000, OPUS))
  expect(await rows($)).not.toContain('Opus 5.6')
  await turnEnd($, tokens(5000, HAIKU), 'a1')
  await turnEnd($, tokens(1000, OPUS))
  const all = await rows($)
  for (const text of ['Opus 5.6', '2.0k', 'Haiku 5.5', '5.0k']) expect(all).toContain(text)
  expect(all.indexOf('Haiku 5.5')).toBeLessThan(all.indexOf('Opus 5.6'))
})

test('the agents row adds up every agent, one the engine dropped or counts again from zero included', async ($, on) => {
  const { clock, talk } = session(on)
  await startSession($, clock)
  await turnEnd($, tokens(10, OPUS))
  expect(await rows($)).not.toContain('agents')

  talk.agents = [{ id: 'a1', usage: [tokens(3000, HAIKU), tokens(1000, OPUS)], cost: { usd: 0.25 } }, { id: 'a2' }]
  await turnEnd($, tokens(4000, HAIKU), 'a1')
  expect(await rows($)).toContain('1 run · 4.0k · ≈ $0.25')

  // a1 is gone and a2 is counted at last.
  talk.agents = [{ id: 'a2', usage: [tokens(1000, HAIKU)], cost: { usd: 0.5 } }]
  await turnEnd($, tokens(10, OPUS))
  expect(await rows($)).toContain('2 runs · 5.0k · ≈ $0.75')

  talk.agents = [{ id: 'a2', usage: [tokens(10, HAIKU)], cost: { usd: 0.01 } }]
  await turnEnd($, tokens(10, OPUS))
  expect(await rows($)).toContain('2 runs · 5.0k · ≈ $0.75')
})

test('counts kept by an earlier version go on, the new ones from zero', async ($, on) => {
  const { clock, talk } = session(on)
  // What the earlier version wrote: the same counts without the fields added since.
  let isEarlier = true
  on('state.set', { plugin: 'quick-look', key: 'stats' }, ($, e, next) => {
    if (!isEarlier) return next(e)
    const { failed, models, agents, ...value } = (e as { value: Record<string, unknown> }).value
    return next({ ...e, value } as never)
  })
  await startSession($, clock)
  await turnEnd($, tokens(10, OPUS))
  expect((await rows($)).some(text => text.startsWith('1 · '))).toBe(true)

  isEarlier = false
  talk.result = { isError: true, result: 'x' }
  await $.tool.call({ tool: 'Bash', command: 'x' } as never)
  await clock.advance(0)
  expect(await rows($)).toContain('· 1 failed')
  await turnEnd($, tokens(10, OPUS))
  const all = await rows($)
  expect(all.some(text => text.startsWith('2 · '))).toBe(true)
  expect(all).toContain('· 1 failed')
})
