import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { AgentInfo, On } from 'claude-code'
import { agentRows } from '../hooks/panel/agents'
import { integrationRows } from '../hooks/panel/integrations'
import { hitRate, money, short, statsRows, ZERO } from '../hooks/bar/meters/stats'
import { ICONS } from '../hooks/look/icons'
import { changesSection } from '../hooks/panel/project'
import { THEME_DEFAULTS as T } from '../hooks/look/theme'

const NOW = 1_000_000
const PANE = {
  plugin: 'quick-look',
  component: 'Pane',
  requestId: 'quick-look-status',
  surface: 'terminal',
  props: { title: 'Status', isFocused: false, bodyColumns: 48, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const
const USAGE = {
  input_tokens: 1000,
  output_tokens: 500,
  cache_read_input_tokens: 8000,
  cache_creation_input_tokens: 1000,
  model: 'claude-opus-5-5',
}
const agent = (over: Partial<AgentInfo>) =>
  ({ id: 'a1', type: 'Explore', description: 'Map the panel', label: 'Map the panel', status: 'running', startTime: NOW - 72_000, tokenCount: 12_300, ...over }) as AgentInfo

function world(on: On) {
  const live = { agents: [] as AgentInfo[], usd: 0.378, session: 'session-1' }
  const clock = mock.clock(on, { now: NOW })
  on('env.get', () => ({ value: undefined }))
  on('session.id', () => ({ value: live.session }))
  on('agent.list', () => ({ value: live.agents }))
  on('store.get', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'panel' } }))
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200_000 }, rateLimits: [], cost: { usd: live.usd } } }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  return { live, clock }
}
const start = ($: Engine) => $.session.start({ cwd: '/project', surface: 'terminal', isInteractive: true })
const turnEnd = ($: Engine, extra: { agentId?: string; usage?: typeof USAGE | undefined } = {}) =>
  $.turn.complete({ answer: '', durationMs: 61_000, isAborted: false, turnId: 't1', reason: 'answer', usage: USAGE, ...extra })
const texts = async ($: Engine) => {
  const ui = await $.ui.mount(PANE)
  const all = (await ui.findAll({ type: 'Text' })).map(text => text.text ?? '')
  await ui.unmount()
  return all
}

test('AGENTS is idle with no agent at work, and lists the ones that are', async ($, on) => {
  const { live, clock } = world(on)
  await start($)
  const idle = await texts($)
  expect(idle).toContain('AGENTS')
  expect(idle).toContain('idle')
  expect(idle).toContain('none running')

  live.agents = [agent({}), agent({ id: 'a2', status: 'completed', label: 'Done already' })]
  await clock.advance(1500)
  const busy = await texts($)
  expect(busy).toContain('1 running')
  expect(busy.some(text => text.includes('Explore') && text.includes('Map the panel'))).toBe(true)
  expect(busy.some(text => text.includes('1m 14s') && text.includes('12.3k tokens'))).toBe(true)
  expect(busy.some(text => text.includes('Done already'))).toBe(false)
})

test('an agent goes by its name, its label cut to one line, and only four are drawn', async () => {
  const one = { id: 'a', name: 'mapper', label: 'Reading\nthe panel', elapsed: '5s', tokens: 40 }
  expect(agentRows([one], T).map(row => row.map(span => span.text).join(''))).toEqual(['● mapper  Reading the panel', '  5s · 40 tokens'])
  const rows = agentRows(Array.from({ length: 6 }, (_, i) => ({ ...one, id: `${i}` })), T)
  expect(rows).toHaveLength(9)
  expect(rows.at(-1)?.[0]?.text).toBe('… 2 more')
})

test("STATS names the last turn's tokens, its cache reads and writes as one", async ($, on) => {
  world(on)
  await start($)
  expect((await texts($)).some(text => text.startsWith('turn '))).toBe(false)
  await turnEnd($)
  await turnEnd($)
  // An agent's run is no turn of the conversation: the line stays the last turn's.
  await turnEnd($, { agentId: 'a1', usage: { ...USAGE, input_tokens: 7000 } })

  expect(await texts($)).toContain('turn   ↑ 1.0k · ↓ 500 · cache 9.0k')

  // A turn that reports no usage leaves no line that would read as its own.
  await turnEnd($, { usage: undefined })
  expect((await texts($)).some(text => text.startsWith('turn '))).toBe(false)
})

test('STATS sums the turns of the session, with its cost', async ($, on) => {
  const { live } = world(on)
  await start($)
  await turnEnd($)
  // An agent's run adds its tokens, not a turn of the conversation.
  await turnEnd($, { agentId: 'a1' })

  const all = await texts($)
  expect(all).toContain('STATS')
  expect(all).toContain('≈ $0.38')
  expect(all).toContain('turns  1 · 1m 1s')
  expect(all).toContain('tokens ↑ 2.0k · ↓ 1.0k')
  expect(all).toContain('cache  80% hit · 16.0k read')

  // The same session started again (a plugin reload) goes on; another one starts over.
  await start($)
  expect(await texts($)).toContain('turns  1 · 1m 1s')
  live.session = 'session-2'
  await start($)
  expect(await texts($)).toContain('turns  0 · 0.0s')
})

test('STATS counts every tool call', async ($, on) => {
  world(on)
  on('tool.call', () => ({ result: 'ok' }) as never)
  await start($)
  await $.tool.call({ tool: 'Read', file_path: '/a' } as never)
  await $.tool.call({ tool: 'Read', file_path: '/b' } as never)
  expect(await texts($)).toContain('tools  2 calls')
})

test('the figures read as a person writes them', async () => {
  expect([340, 1200, 2_450_000].map(short)).toEqual(['340', '1.2k', '2.5M'])
  expect([0.378, 12.5, 0].map(money)).toEqual(['$0.38', '$12.50', '$0.00'])
  expect(hitRate(ZERO)).toBe(0)
  expect(statsRows({ ...ZERO, tools: 1 }, T).at(-1)?.map(span => span.text).join('')).toBe('tools  1 call')
})

test('INTEGRATIONS lists only the MCP servers in trouble and counts the connected, without the disabled', async () => {
  const servers = [
    { name: 'engram', scope: 'user', state: 'connected' as const },
    { name: 'context7', scope: 'user', state: 'failed' as const },
    { name: 'gmail', scope: 'user', state: 'needs-auth' as const },
    { name: 'old', scope: 'user', state: 'disabled' as const },
  ]
  const { note, rows } = integrationRows(servers, T)
  expect(note).toBe('1 of 3')
  expect(rows.map(row => row.map(span => span.text).join(''))).toEqual(['● context7 · failed', '● gmail · needs sign-in'])
  expect(rows[0]?.[0]?.color).toBe(T.error)

  const well = integrationRows([{ name: 'engram', scope: 'user', state: 'connected' as const }], T)
  expect(well).toEqual({ note: '1 of 1', rows: [] })

  const many = integrationRows(Array.from({ length: 9 }, (_, i) => ({ name: `s${i}`, scope: 'user', state: 'failed' as const })), T)
  expect(many.rows).toHaveLength(7)
  expect(many.rows.at(-1)?.[0]?.text).toBe('… 3 more')
})

test("a press on a card's title folds it to that row, and another opens it again", async ($, on) => {
  world(on)
  const pane = {
    plugin: 'quick-look',
    component: 'Pane',
    requestId: 'quick-look-status',
    surface: 'terminal',
    props: { title: 'Status', isFocused: false, bodyColumns: 48, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
  } as const
  const drawnTexts = async () => {
    const ui = await $.ui.mount(pane)
    const all = (await ui.findAll({ type: 'Text' })).map(text => text.text ?? '')
    await ui.unmount()
    return all
  }
  const press = async () => {
    const ui = await $.ui.mount(pane)
    await ui.press({ key: 'fold:AGENTS' })
    await ui.unmount()
  }

  expect(await drawnTexts()).toContain('▾ \uf0c0 AGENTS')
  expect(await drawnTexts()).toContain('none running')

  await press()
  const folded = await drawnTexts()
  expect(folded).toContain('▸ \uf0c0 AGENTS')
  expect(folded).toContain('idle')
  expect(folded).not.toContain('none running')
  expect(folded).toContain('▾ \uf080 STATS')

  await press()
  expect(await drawnTexts()).toContain('none running')
})

test('CHANGES shows the branch with the icon the bar gives it', async () => {
  const project = { dir: '/a', root: '/a', name: 'a', worktree: null, branch: 'main', files: 0, added: 0, deleted: 0 }
  expect(changesSection(project, T)?.rows[0]?.map(span => span.text).join('')).toBe(`${ICONS.branch} main`)
})

const DOCKED = {
  plugin: 'quick-look',
  component: 'Pane',
  requestId: 'quick-look-status',
  surface: 'terminal',
  props: { title: 'Status', isFocused: false, bodyColumns: 48, placement: 'dock', scroll: { offset: 3, bodyRows: 12 }, view: {} },
} as const
const overDivider = async ($: Engine, placement: 'dock' | 'inline' = 'dock') => {
  const ui = await $.ui.mount({ ...DOCKED, props: { ...DOCKED.props, placement } })
  const found = (await ui.findAll({ type: 'Box' })).filter(box => box.props.position === 'absolute' && Number(box.props.left) < 0)
  await ui.unmount()
  return found.map(box => ({ top: box.props.top, left: box.props.left, height: box.props.height }))
}

test('the divider beside a docked panel shows', async $ => {
  expect(await overDivider($)).toEqual([])
})

test('with hideDivider on a docked panel blanks it whole, as only what is under the tabs scrolls', { options: { hideDivider: true } }, async $ => {
  expect(await overDivider($)).toEqual([{ top: 0, left: -1, height: 12 }])
  expect(await overDivider($, 'inline')).toEqual([])
})
