import { expect, test } from 'claude-code/testing'
import { ICONS } from '../hooks/icons'
import { type GitAnswer, press, startSession, texts, world } from './world'

const ROOT = '/home/test/projects/app'
const repo: GitAnswer[] = [
  { pattern: / rev-parse --path-format=absolute/, stdout: `${ROOT}/.git\n${ROOT}/.git\n${ROOT}\n` },
  { pattern: / rev-parse --show-toplevel$/, stdout: `${ROOT}\n` },
  { pattern: / status --porcelain=v2/, stdout: '# branch.oid 0123\n# branch.head main\n1 .M N... 100644 100644 100644 aaaa bbbb README.md\n' },
  { pattern: / diff --numstat/, stdout: '1\t0\tREADME.md\n' },
  { pattern: / log -5 /, stdout: 'a1b2c3d\tinit\n' },
]

test('after /clear the project, its branch and the agents are still in the panel', async ($, on) => {
  const { clock, state, clear } = world(on, repo)
  on('classic.SessionStart', () => ({}) as never)
  state.hcId = 't1'
  state.hc = args =>
    args.startsWith('ls') ? { terminals: [{ address: 't2', name: 'helper', parent: 't1', state: 'finished', status: 'exited' }] } : { argv: ['claude'], created_ms: 0, finished_ms: 1000 }
  await startSession($, clock)
  await clock.advance(3000)
  const before = await texts($)
  for (const text of ['▾ \uf05a PROJECT', 'main']) expect(before).toContain(text)
  expect(before.some(text => text.includes('helper'))).toBe(true)

  await clear($)
  const after = await texts($)
  for (const text of ['▾ \uf05a PROJECT', 'main']) expect(after).toContain(text)
  expect(after.some(text => text.includes(ICONS.folder))).toBe(true)
  expect(after.some(text => text.includes('helper'))).toBe(true)
})

test('after /clear the Git tab shows the repository again', async ($, on) => {
  const { clock, clear } = world(on, repo)
  on('classic.SessionStart', () => ({}) as never)
  await startSession($, clock)
  await press($, 'tab:git')
  await clock.advance(3000)
  const before = await texts($)
  expect(before).toContain('README.md')
  await clear($)
  await press($, 'tab:git')
  await clock.advance(3000)
  expect(await texts($)).toEqual(before)
})

test('after /clear the bar keeps its context, cost and usage, and both go on', async ($, on) => {
  const { clock, state, clear } = world(on, repo)
  on('classic.SessionStart', () => ({}) as never)
  const usage = (percent: number) => ({ startedAt: 0, context: { window: 200_000, percent }, cost: { usd: 1 }, rateLimits: [{ kind: 'five_hour', percentUsed: 30 }] })
  state.usage = usage(40)
  await startSession($, clock)
  const bar = async () => {
    const ui = await $.ui.mount({ plugin: 'quick-look', surface: 'terminal', component: 'StatusLine', props: { columns: 200 } } as never)
    const text = (await ui.findAll({ type: 'Text' })).map(({ text }) => text ?? '').join(' ')
    await ui.unmount()
    return text
  }
  const before = await bar()
  for (const text of ['40%', '$1.00', 'main']) expect(before).toContain(text)
  state.usage = usage(3)
  await clear($)
  const after = await bar()
  for (const text of ['3%', '$1.00', 'main', 'usage']) expect(after).toContain(text)
})

test('after /clear the board and the status input are the new session’s', async ($, on) => {
  const { clock, clear, reads } = world(on, repo)
  on('classic.SessionStart', () => ({}) as never)
  await startSession($, clock)
  await clear($)
  reads.length = 0
  await clock.advance(3000)
  expect(reads.some(path => path.includes('session-2'))).toBe(true)
  expect(reads.some(path => path.includes('session-1'))).toBe(false)
})
