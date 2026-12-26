import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { barSpans, type BarData } from '../hooks/bar'
import { THEME_DEFAULTS as T } from '../hooks/theme'

const NOW = 1_000_000
const MINUTE = 60_000
const at = (ms: number) => new Date(NOW + ms).toISOString()
const DATA: BarData = {
  model: 'Opus 5.6',
  effort: 'medium',
  fill: { value: 12, isEstimate: false, tokens: 120_000, window: 1_000_000 },
  compactAt: 237_000,
  usd: 0.378,
  limits: [
    { kind: 'five_hour', percentUsed: 4, resetsAt: at(57 * MINUTE) },
    { kind: 'seven_day', percentUsed: 1, resetsAt: at((6 * 24 + 19) * 60 * MINUTE) },
  ],
  now: NOW,
}
const THRESHOLDS = { warnAt: 50, dangerAt: 75 }
const line = (columns: number, data = DATA) => barSpans(data, columns, THRESHOLDS, T).map(span => span.text).join('')

test('the bar reads model, effort, context, cost and usage', async () => {
  expect(line(200)).toBe(
    'Opus 5.6 · medium │ ctx ▰▱▱▱▱▱▱▱ 12% (117.0k to compact) │ ≈ $0.38 │ usage 5h ▱▱▱▱▱▱▱▱ 4% ↻ 57m · week ▱▱▱▱▱▱▱▱ 1% ↻ 6d 19h',
  )
})

test('a narrower bar drops the reset times first, then the compaction, the meters, the cost and the week', async () => {
  const steps = [
    'Opus 5.6 · medium │ ctx ▰▱▱▱▱▱▱▱ 12% (117.0k to compact) │ ≈ $0.38 │ usage 5h ▱▱▱▱▱▱▱▱ 4% · week ▱▱▱▱▱▱▱▱ 1%',
    'Opus 5.6 · medium │ ctx ▰▱▱▱▱▱▱▱ 12% │ ≈ $0.38 │ usage 5h ▱▱▱▱▱▱▱▱ 4% · week ▱▱▱▱▱▱▱▱ 1%',
    'Opus 5.6 · medium │ ctx 12% │ ≈ $0.38 │ usage 5h 4% · week 1%',
    'Opus 5.6 · medium │ ctx 12% │ usage 5h 4% · week 1%',
    'Opus 5.6 · medium │ ctx 12% │ usage 5h 4%',
  ]
  for (const step of steps) expect(line([...step].length)).toBe(step)
  // Under the last one it stays the shortest: the row cuts it.
  expect(line(10)).toBe(steps.at(-1)!)
})

test('what is not known yet is left out', async () => {
  const bare = { ...DATA, effort: '', fill: null, compactAt: null, usd: null, limits: [] }
  expect(line(200, bare)).toBe('Opus 5.6')
  expect(line(200, { ...bare, model: '' })).toBe('')
  // Past the threshold there is nothing left to count down.
  expect(line(200, { ...DATA, compactAt: 100_000 })).toContain('12% (compacts next) │')
})

test('the meters warn in the colors of the panel', async () => {
  const colors = (value: number) =>
    barSpans({ ...DATA, fill: { value, isEstimate: false } }, 200, THRESHOLDS, T).find(span => span.text.includes('▰'))?.color
  expect([12, 50, 75].map(colors)).toEqual([T.accent, 'warning', T.error])
})

// --- Under the prompt ---------------------------------------------------------

const STATUS_LINE = {
  plugin: 'quick-look',
  component: 'StatusLine',
  requestId: 'status-line',
  surface: 'terminal',
  props: { text: 'Claude 5h 15% · 7d 7%', isManaged: false, isWorking: false, maxRows: 5, columns: 200 },
} as const

function world(on: On) {
  const live = { model: 'claude-opus-5-6', breakdowns: 0 }
  const clock = mock.clock(on, { now: NOW })
  on('env.get', () => ({ value: '/home/test' }))
  on('session.id', () => ({ value: 'session-1' }))
  on('session.model', () => ({ value: live.model }))
  on('agent.list', () => ({ value: [] }))
  on('store.get', () => ({ value: undefined }))
  on('fs.stat', () => ({ deny: 'none' }))
  on('process.run', ($, e) => ({
    value: { exitCode: 0, stdout: e.argv.includes('status') ? '# branch.head main\n' : '', stderr: '' } as never,
  }))
  on('command.register', () => ({ value: { command: 'panel' } }))
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.usage', ($, e) => {
    if (e.breakdown === 'summary') live.breakdowns++
    const breakdown = e.breakdown === 'summary' ? { autoCompactThreshold: 237_000 } : undefined
    return {
      value: { startedAt: 0, context: { window: 1_000_000, tokens: 120_000, percent: 12, breakdown }, rateLimits: DATA.limits, cost: { usd: 0.378 } } as never,
    }
  })
  on('classic.Stop', () => ({}))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>{e.component === 'StatusLine' ? `engine ${e.props.text}` : 'engine'}</Text>
  })
  return { live, clock }
}
const start = async ($: Engine, clock: { advance: (ms: number) => Promise<void> }) => {
  await $.session.start({ cwd: '/project', surface: 'terminal', isInteractive: true })
  await clock.advance(1500)
}
const drawn = async ($: Engine) => {
  const ui = await $.ui.mount(STATUS_LINE)
  const all = (await ui.findAll({ type: 'Text' })).map(text => text.text ?? '')
  await ui.unmount()
  return all
}

test('the bar takes the status line\'s place: the branch at the left, the rest at the right', async ($, on) => {
  const { live, clock } = world(on)
  await start($, clock)
  await $.classic.Stop({ stop_hook_active: false, effort: { level: 'high' } } as never)

  const all = await drawn($)
  expect(all[0]).toBe('main')
  expect(all).toContain('Opus 5.6 · high │ ctx ▰▱▱▱▱▱▱▱ 12% (117.0k to compact) │ ≈ $0.38 │ usage 5h ▱▱▱▱▱▱▱▱ 4% ↻ 57m · week ▱▱▱▱▱▱▱▱ 1% ↻ 6d 19h')
  expect(all.some(text => text.includes('engine'))).toBe(false)

  // The threshold is counted once for a model, and again when it changes.
  await clock.advance(6000)
  expect(live.breakdowns).toBe(1)
  live.model = 'claude-sonnet-5-6'
  await clock.advance(1500)
  expect(live.breakdowns).toBe(2)
  expect((await drawn($)).some(text => text.startsWith('Sonnet 5.6 · high'))).toBe(true)
})

test('with statusBar off the status line stays the engine\'s', { options: { statusBar: false } }, async ($, on) => {
  const { clock } = world(on)
  await start($, clock)
  expect(await drawn($)).toEqual(['engine Claude 5h 15% · 7d 7%'])
})

test('the panel leaves the context and the usage to the bar', async ($, on) => {
  const { clock } = world(on)
  await start($, clock)
  const ui = await $.ui.mount({
    plugin: 'quick-look',
    component: 'Pane',
    requestId: 'quick-look-status',
    surface: 'terminal',
    props: { title: 'Status', isFocused: false, bodyColumns: 48, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
  })
  const all = (await ui.findAll({ type: 'Text' })).map(text => text.text)
  expect(all).toContain('STATS')
  expect(all).not.toContain('CONTEXT')
  expect(all).not.toContain('USAGE')
  await ui.unmount()
})
