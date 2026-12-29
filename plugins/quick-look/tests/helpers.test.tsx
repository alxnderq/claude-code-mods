import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import { markOf, programOf, tailOf } from '../hooks/panel/helpers'
import { pane, press, startSession, texts, world } from './world'

test('how a terminal ended is a failure only when its program left with an error by itself', async () => {
  const live = { address: 't2', state: 'live' }
  expect(['working', 'blocked', 'error', 'idle', 'done', undefined].map(status => markOf({ ...live, status }))).toEqual([
    'working', 'blocked', 'failed', 'waiting', 'waiting', 'waiting',
  ])
  const over = { address: 't2', state: 'finished' }
  expect(markOf({ ...over, reason: 'killed', exit_code: 143 })).toBe('closed')
  expect(markOf({ ...over, reason: 'killed', signal: 9 })).toBe('closed')
  expect(markOf({ ...over, reason: 'exited', exit_code: 0 })).toBe('closed')
  expect(markOf({ ...over, reason: 'exited', exit_code: 1 })).toBe('failed')
})

test('an agent started through a wrapper is called by its own name', async () => {
  expect(programOf(['env', 'PATH=/x/gentle-shell/bin:/y', '/home/a/bin/gentle-shell', '--model', 'm'], 'env')).toBe('gentle-shell')
  expect(programOf(['agy', '-i', 'read opencode'], 'agy')).toBe('agy')
  expect(programOf(['box.sh', 'npm', 'test'], 'box.sh')).toBe('box.sh')
  expect(programOf(undefined, 'zsh')).toBe('zsh')
})

test('the end of a screen leaves out rules, blank rows, colors and what hc adds', async () => {
  expect(tailOf(`one\n\n ${'─'.repeat(20)}\n\u001b[31mtwo\u001b[0m\n  three  \n[hc] incomplete: older output may be missing\n`, 2)).toEqual(['two', '  three'])
})

const NOW = 100_000
/** What hc knows: a claude at t1 with three children, and another's child. */
const hc = (args: string): unknown => {
  if (args === 'ls --all --json')
    return {
      terminals: [
        { address: 't1', agent: 'claude-code', state: 'live', status: 'working' },
        { address: 't2', name: 'old-one', agent: 'agy', parent: 't1', state: 'finished', reason: 'killed', exit_code: 0, turn: 3 },
        { address: 't3', name: 'reader', agent: 'env', parent: 't1', state: 'live', status: 'working', turn: 1 },
        { address: 't4', name: 'broken', agent: 'opencode', parent: 't1', state: 'finished', reason: 'exited', exit_code: 1, turn: 1 },
        { address: 't5', name: 'foreign', agent: 'agy', parent: 't9', state: 'live', status: 'working' },
      ],
    }
  if (args === 'get t2 --json') return { argv: ['agy'], created_ms: 0, finished_ms: 52_000, title: '' }
  if (args === 'get t3 --json') return { argv: ['env', 'A=1', 'gentle-shell'], created_ms: 0, finished_ms: null, title: 'π - Review the parser' }
  if (args === 'get t4 --json') return { argv: ['opencode'], created_ms: 0, finished_ms: 12_000 }
  if (args.startsWith('read ')) return 'first\nsecond\n'
  return undefined
}
const rows = async ($: Engine) => {
  const ui = await $.ui.mount(pane())
  const found = (await ui.findAll({ type: 'Button' })).filter(button => String(button.key).startsWith('helper:'))
  await ui.unmount()
  return found.map(({ text }) => (text ?? '').replace(/ +/g, ' ').trim())
}

test('AGENTS lists what this terminal started with hc: at work first, then the latest', async ($, on) => {
  const { clock, state } = world(on)
  Object.assign(state, { hcId: 't1', hc })
  await startSession($, clock)
  await clock.advance(NOW)
  const all = await rows($)
  expect(all).toHaveLength(3)
  expect(all[0]).toMatch(/^◐ reader gentle-shell 1m \d+s$/)
  expect(all.slice(1)).toEqual(['✗ broken opencode 12s', '■ old-one agy 52s'])
  const drawn = await texts($)
  expect(drawn).toContain('1 at work')
  expect(drawn).not.toContain('none running')
})

test('a press shows the task and the end of its screen, another hides them', async ($, on) => {
  const { clock, state } = world(on)
  Object.assign(state, { hcId: 't1', hc })
  await startSession($, clock)
  await clock.advance(NOW)
  await press($, 'helper:t3')
  await clock.advance(0)
  const open = await texts($)
  expect(open).toContain('Review the parser')
  expect(open).toContain('second')
  await press($, 'helper:t3')
  expect(await texts($)).not.toContain('second')
})

test('outside hc nothing is run, and an hc that does not answer leaves the card as it was', async ($, on) => {
  const { clock, state, hcRuns } = world(on)
  await startSession($, clock)
  await clock.advance(NOW)
  expect(hcRuns).toEqual([])
  expect(await texts($)).toContain('none running')
  state.hcId = 't1'
  await startSession($, clock)
  await clock.advance(NOW)
  expect(hcRuns.length).toBeGreaterThan(0)
  expect(await texts($)).toContain('none running')
})

test('an agent closed for half an hour is removed from hc; a failed or an open one stays', async ($, on) => {
  const { clock, state, hcRuns } = world(on)
  // Closed so long before the clock's start that its half hour ends at 150 s.
  const closed = { argv: ['agy'], created_ms: -30 * 60_000, finished_ms: 150_000 - 30 * 60_000 }
  // Just as old: one that left with an error, one a signal took down and one on another machine.
  const listed = hc('ls --all --json') as { terminals: object[] }
  const terminals = [
    ...listed.terminals,
    { address: 't6', parent: 't1', state: 'finished', reason: 'signaled', signal: 9 },
    { address: 'vps/t7', parent: 't1', state: 'finished', reason: 'killed' },
  ]
  const answer = (args: string): unknown => {
    if (args.startsWith('rm ')) return ''
    if (args === 'ls --all --json') return { terminals }
    return args.startsWith('get ') && args !== 'get t3 --json' ? closed : hc(args)
  }
  Object.assign(state, { hcId: 't1', hc: answer })
  await startSession($, clock)
  await clock.advance(NOW)
  const removed = () => hcRuns.filter(args => args.startsWith('rm '))
  expect(removed()).toEqual([])
  await press($, 'helper:t2')
  await clock.advance(NOW)
  expect(removed()).toEqual([])
  await press($, 'helper:t2')
  await clock.advance(10_000)
  expect(removed()[0]).toBe('rm t2')
  expect(removed().every(args => args === 'rm t2')).toBe(true)
})
