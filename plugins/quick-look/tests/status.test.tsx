import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { inputDir, parseNumstat, parseRemote, parseStatus, shortHome, titleOf, parseRepo } from '../hooks/panel/project'
import { ICONS } from '../hooks/look/icons'
import { THEME_DEFAULTS } from '../hooks/look/theme'

const HOME = '/home/test'
const PANE = {
  plugin: 'quick-look',
  component: 'Pane',
  requestId: 'quick-look-status',
  surface: 'terminal',
  props: { title: 'Status', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const

const STATUS_DIRTY =
  '# branch.oid 0123456789abcdef\n# branch.head feat/cards\n' +
  '1 .M N... 100644 100644 100644 aaaa bbbb hooks/statusline.tsx\n' +
  '2 R. N... 100644 100644 100644 aaaa bbbb R100 hooks/new.tsx\thooks/old.tsx\n' +
  '? notes.txt\n'
const NUMSTAT_DIRTY = '12\t4\thooks/statusline.tsx\n3\t0\thooks/new.tsx\n-\t-\tlogo.png\n'
const STATUS_CLEAN = '# branch.oid 0123456789abcdef\n# branch.head main\n'

type Git = { status: string; numstat: string; exitCode?: number }

/**
 * Everything beneath the mod: the clock, the session's home and id, a status line input naming
 * the project, a status line script that prints `[Opus 5.5] | v2.1`, and a git whose answers a
 * test sets (every git run is kept, so a test can count them).
 */
function world(on: On, git: Git = { status: STATUS_DIRTY, numstat: NUMSTAT_DIRTY }) {
  const clock = mock.clock(on, { now: 0 })
  const state = { git, input: { text: '{"workspace":{"current_dir":"/home/test/projects/app"}}', mtimeMs: 1 }, repo: '', remote: '', manifest: '' }
  const gitRuns: string[][] = []
  // The conversation's file, none until a test gives its path.
  const transcript = { path: '', size: 0, text: '', reads: 0 }
  on('session.info', () => ({ value: { transcriptPath: transcript.path } as never }))
  on('env.get', () => ({ value: HOME }))
  on('session.id', () => ({ value: 'session-1' }))
  on('fs.stat', ($, e) => {
    if (e.path === transcript.path) return { value: { kind: 'file', size: transcript.size, mtimeMs: 1, isLink: false } }
    return e.path.endsWith('/sessions/session-1.json') ? { value: { mtimeMs: state.input.mtimeMs } as never } : { deny: 'ENOENT' }
  })
  on('fs.read', ($, e) => {
    if (e.path.endsWith('/sessions/session-1.json')) return { value: state.input.text }
    return state.manifest && e.path === '/home/test/projects/app/package.json' ? { value: state.manifest } : { deny: 'ENOENT' }
  })
  on('process.run', ($, e) => {
    const argv = [...e.argv]
    if (argv[0] === 'tail') {
      transcript.reads++
      return { value: { exitCode: 0, stdout: transcript.text, stderr: '' } as never }
    }
    if (argv[0] !== 'git') return { value: { exitCode: 0, stdout: '[Opus 5.5] | v2.1\n', stderr: '' } as never }
    gitRuns.push(argv)
    if (argv.includes('--git-common-dir')) return { value: { exitCode: state.repo ? 0 : 128, stdout: state.repo, stderr: '' } as never }
    if (argv.includes('get-url')) return { value: { exitCode: state.remote ? 0 : 2, stdout: state.remote, stderr: '' } as never }
    const { status, numstat, exitCode = 0 } = state.git
    const stdout = argv.includes('status') ? status : numstat
    return { value: { exitCode, stdout: exitCode === 0 ? stdout : '', stderr: '' } as never }
  })
  on('command.register', () => ({ value: { command: 'panel' } }))
  on('store.get', () => ({ value: undefined }))
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200_000 }, rateLimits: [] } }))

  return { clock, state, gitRuns, transcript }
}

/** Starts the session and lets the first, unawaited runs (script, git) settle on the next tick. */
const startSession = async ($: Engine, clock: { advance: (ms: number) => Promise<void> }) => {
  await $.session.start({ cwd: '/home/test/projects/app', surface: 'terminal', isInteractive: true })
  await clock.advance(1500)
}

/** Every Text of the panel, outer rows and inner spans alike. */
const texts = async ($: Engine) => {
  const ui = await $.ui.mount(PANE)
  const all = (await ui.findAll({ type: 'Text' })).map(text => text.text)
  await ui.unmount()
  return all
}

type Found = { type: string; props: Record<string, unknown>; text: string; children: unknown[] }
const isElement = (child: unknown): child is Found => typeof child === 'object' && child !== null && 'props' in child

/** A card as drawn: a thin line on the surface's own color, beside its padded surface with the title in bold. */
const cardParts = (box: Found) => {
  const [bar, body] = box.children.filter(isElement)
  if (bar?.props.width !== 1 || bar.props.backgroundColor !== THEME_DEFAULTS.surface || !body) return null
  return { box, bar, body }
}

/** The innermost Text that shows exactly `text` (an outer row shows its spans together). */
const exact = async (ui: { findAll: (query: { type: string; text: RegExp }) => Promise<Found[]> }, text: string) =>
  (await ui.findAll({ type: 'Text', text: new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) })).at(-1)

test('porcelain v2 status gives the branch and counts changed and untracked files', async () => {
  expect(parseStatus(STATUS_DIRTY)).toEqual({ branch: 'feat/cards', files: 3 })
  expect(parseStatus(STATUS_CLEAN)).toEqual({ branch: 'main', files: 0 })
  expect(parseStatus('')).toEqual({ branch: null, files: 0 })
})

test('numstat adds up the lines, a binary file counting none', async () => {
  expect(parseNumstat(NUMSTAT_DIRTY)).toEqual({ added: 15, deleted: 4 })
  expect(parseNumstat('')).toEqual({ added: 0, deleted: 0 })
})

test('the home directory reads as ~', async () => {
  expect(shortHome('/home/test/projects/app', HOME)).toBe('~/projects/app')
  expect(shortHome('/home/test', HOME)).toBe('~')
  expect(shortHome('/home/tester/app', HOME)).toBe('/home/tester/app')
})

test("the status line input names the project's directory, the session's otherwise", async () => {
  expect(inputDir('{"workspace":{"current_dir":"/a"},"cwd":"/b"}', '/c')).toBe('/a')
  expect(inputDir('{"cwd":"/b"}', '/c')).toBe('/b')
  expect(inputDir('not json', '/c')).toBe('/c')
})

test('every section is a barred card with a bold title, a row clear under it', async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)

  const ui = await $.ui.mount(PANE)
  const cards = (await ui.findAll({ type: 'Box' })).map(cardParts).filter(parts => parts !== null)
  expect(cards.length).toBeGreaterThanOrEqual(3)
  for (const { box, bar, body } of cards) {
    expect(box.props.marginBottom).toBe(1)
    expect(body.props.backgroundColor).toBe(THEME_DEFAULTS.surface)
    expect(body.props.paddingY).toBe(1)
    const line = bar.children.filter(isElement)[0]?.children.filter(isElement)[0]
    expect(line?.props.color).toBe(THEME_DEFAULTS.toolBar)
    expect(String(line?.children[0]).startsWith('▎')).toBe(true)
  }
  await ui.unmount()
})

test('panelBackground paints the whole panel body, at least as tall as the pane', { options: { panelBackground: '#000000' } }, async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)

  const ui = await $.ui.mount(PANE)
  expect((await ui.drawn()).props).toMatchObject({ backgroundColor: '#000000', minHeight: 30 })
  await ui.unmount()
})

test('with the default panelBackground, the panel paints no background', async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)

  const ui = await $.ui.mount(PANE)
  const root = await ui.drawn()
  expect(root.props).not.toHaveProperty('backgroundColor')
  expect(root.props).not.toHaveProperty('minHeight')
  await ui.unmount()
})

test('the project heads the panel, then the status line rows, then CHANGES with the branch', async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)

  const ui = await $.ui.mount(PANE)
  const all = (await ui.findAll({ type: 'Text' })).map(text => text.text)
  const order = [`${ICONS.project} app`, `${ICONS.folder} ~/projects/app`, '[Opus 5.5]', 'v2.1', 'AGENTS', 'CHANGES', '3 files', 'feat/cards']
  expect(order.map(text => all.indexOf(text)).every((at, i, list) => at >= 0 && (i === 0 || at > list[i - 1]!))).toBe(true)
  expect((await exact(ui, 'app'))?.props.bold).toBe(true)
  expect((await exact(ui, '~/projects/app'))?.props.color).toBe(THEME_DEFAULTS.muted)
  expect((await exact(ui, '+15'))?.props.color).toBe('green')
  expect((await exact(ui, '-4'))?.props.color).toBe(THEME_DEFAULTS.error)
  await ui.unmount()
})

test('in an app the panel has no icon font: no icon, and a painted bar in place of a line of glyphs', { options: { terminalOnly: false } }, async ($, on) => {
  const { clock, state } = world(on)
  state.repo = '/home/test/projects/main-app/.git/worktrees/app\n/home/test/projects/main-app/.git\n/home/test/projects/app\n'
  await startSession($, clock)

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' } as unknown as typeof PANE)
  const all = (await ui.findAll({ type: 'Text' })).map(text => text.text)
  expect(all.filter(text => /[\ue000-\uf8ff\u{f0000}-\u{ffffd}▎]/u.test(text))).toEqual([])
  for (const text of ['main-app', 'app', '~/projects/app', 'feat/cards']) expect(all).toContain(text)
  const bars = (await ui.findAll({ type: 'Box' })).filter(box => box.props.width === 1 && box.props.backgroundColor === THEME_DEFAULTS.toolBar)
  expect(bars.length).toBeGreaterThan(2)
  await ui.unmount()
})

test('the session title goes under the project once Claude Code names one', async ($, on) => {
  const { clock } = world(on)
  on('classic.UserPromptSubmit', () => ({}))
  await startSession($, clock)
  await $.classic.UserPromptSubmit({ prompt: 'hi', session_title: 'Fix the panel' })
  expect(await texts($)).toContain(`${ICONS.title} Fix the panel`)
})

test("the repository's name, and the worktree's where the directory is in one", async () => {
  const app = '/p/app'
  expect(parseRepo(`${app}/.git\n${app}/.git\n${app}\n`, `${app}/src`)).toEqual({ name: 'app', worktree: null, root: app })
  expect(parseRepo(`${app}/.git/worktrees/fix-login\n${app}/.git\n/p/app-worktrees/fix-login\n`, '/p/app-worktrees/fix-login')).toEqual({
    name: 'app',
    worktree: 'fix-login',
    root: '/p/app-worktrees/fix-login',
  })
  // A bare repository's worktrees, a submodule, and no repository at all.
  expect(parseRepo('/p/app.git/worktrees/main\n/p/app.git\n/p/main\n', '/p/main')).toEqual({ name: 'app', worktree: 'main', root: '/p/main' })
  expect(parseRepo(`${app}/.git/modules/lib\n${app}/.git/modules/lib\n${app}/lib\n`, `${app}/lib`)).toEqual({ name: 'lib', worktree: null, root: `${app}/lib` })
  expect(parseRepo('', '/srv/notes')).toEqual({ name: 'notes', worktree: null, root: '/srv/notes' })
  expect(parseRepo('', '/')).toEqual({ name: '/', worktree: null, root: '/' })
})

test('the project is a card like the others: every card has a title and sets its rows in', async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)
  const ui = await $.ui.mount(PANE)
  const boxes = await ui.findAll({ type: 'Box' })
  const cards = boxes.filter(box => box.props.paddingY === 1).map(box => box.text ?? '')
  expect(cards[0]).toContain(ICONS.folder)
  expect(cards[0]?.startsWith('▾ \uf05a PROJECT')).toBe(true)
  expect(cards.length).toBeGreaterThan(2)
  expect(cards.every(text => text.startsWith('▾ '))).toBe(true)
  // The bodies set in, and the tabs, which start over the cards' text.
  expect(boxes.filter(box => box.props.paddingLeft === 2)).toHaveLength(cards.length + 1)
  await ui.unmount()
})

test("inside the repository the path stays the repository's, cut at its start", async ($, on) => {
  const { clock, state } = world(on)
  state.repo = '/home/test/projects/.git\n/home/test/projects/.git\n/home/test/projects\n'
  await startSession($, clock)
  const ui = await $.ui.mount(PANE)
  const row = (await ui.findAll({ type: 'Text' })).find(text => text.text === `${ICONS.folder} ~/projects`)
  expect(row?.props.wrap).toBe('truncate-start')
  await ui.unmount()
})

test('the origin remote reads as owner/repo, whatever its address form, without credentials', async () => {
  expect(parseRemote('git@github.com:owner/app.git\n')).toBe('owner/app')
  expect(parseRemote('https://user:secret@github.com/owner/app\n')).toBe('owner/app')
  expect(parseRemote('ssh://git@host:22/group/sub/app.git')).toBe('sub/app')
  expect(parseRemote('github-work:owner/app.git')).toBe('owner/app')
  expect(parseRemote('file:///srv/git/app.git')).toBe(null)
  expect(parseRemote('git@host:/app.git')).toBe(null)
  expect(parseRemote('/srv/git/app.git')).toBe(null)
  expect(parseRemote('')).toBe(null)
})

test('the panel names the origin repository, and no Claude Code version', async ($, on) => {
  const { clock, state } = world(on)
  state.remote = 'git@github.com:owner/app.git\n'
  await startSession($, clock)
  const all = await texts($)
  expect(all).toContain(`${ICONS.remote} owner/app`)
  expect(all.some(text => text.includes('Claude Code v'))).toBe(false)
})

test('with no origin the panel has no repository row', async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)
  expect((await texts($)).some(text => text.startsWith(`${ICONS.remote} `))).toBe(false)
})

test("the panel names the root's package and its version, and nothing without a manifest", async ($, on) => {
  const { clock, state } = world(on)
  await startSession($, clock)
  expect((await texts($)).some(text => text.startsWith(`${ICONS.package} `))).toBe(false)

  state.manifest = '{"name":"app","version":"1.2.0"}'
  state.input = { text: state.input.text, mtimeMs: 2 }
  await clock.advance(30_000)
  expect(await texts($)).toContain(`${ICONS.package} app v1.2.0`)
})

test('in a worktree the panel names the repository, then the worktree', async ($, on) => {
  const { clock, state } = world(on)
  state.repo = '/home/test/projects/main-app/.git/worktrees/app\n/home/test/projects/main-app/.git\n/home/test/projects/app\n'
  await startSession($, clock)
  const all = await texts($)
  const order = [`${ICONS.project} main-app`, `${ICONS.worktree} app`, `${ICONS.folder} ~/projects/app`]
  expect(order.map(text => all.indexOf(text)).every((at, i, list) => at >= 0 && (i === 0 || at > list[i - 1]!))).toBe(true)
})

test('a command that ran reads git again at once: a branch made in it shows', async ($, on) => {
  const { clock, state } = world(on)
  on('tool.call', () => ({ result: 'done' }) as never)
  await startSession($, clock)
  state.git = { status: STATUS_CLEAN.replace('head main', 'head feat/new'), numstat: '' }
  await $.tool.call({ tool: 'Bash', tool_use_id: 't1', command: 'git switch -c feat/new' } as never)
  await clock.advance(0)
  expect(await texts($)).toContain('feat/new')
})

test('the title follows the transcript: at the start, on a rename with no prompt sent, and off with another conversation', async ($, on) => {
  const { clock, transcript: live } = world(on)
  Object.assign(live, { path: '/t/one.jsonl', size: 10, text: JSON.stringify({ type: 'ai-title', aiTitle: 'First guess' }) })
  await startSession($, clock)
  await clock.advance(1500)
  expect(await texts($)).toContain('First guess')

  // Unchanged, it is not read again.
  const reads = live.reads
  await clock.advance(6000)
  expect(live.reads).toBe(reads)

  Object.assign(live, { size: 20, text: JSON.stringify({ type: 'custom-title', customTitle: 'Mine' }) })
  await clock.advance(1500)
  expect(await texts($)).toContain('Mine')

  Object.assign(live, { path: '/t/two.jsonl', size: 5, text: '' })
  await clock.advance(1500)
  expect(await texts($)).not.toContain('Mine')
})

test('without one from the hooks, the title is the one the transcript holds last', async () => {
  const line = (entry: object) => JSON.stringify(entry)
  const text = [
    'cut {"type":"ai-title"',
    line({ type: 'ai-title', aiTitle: 'First guess' }),
    line({ type: 'user', message: '"type":"ai-title"' }),
    line({ type: 'ai-title', aiTitle: 'Better guess' }),
  ].join('\n')
  expect(titleOf(text)).toBe('Better guess')
  // One the person gave wins over Claude's, wherever it stands.
  expect(titleOf(`${line({ type: 'custom-title', customTitle: 'Mine' })}\n${text}`)).toBe('Mine')
  expect(titleOf('')).toBeUndefined()
})

test('a clean tree says so, and a directory outside git has no CHANGES', async ($, on) => {
  const { clock, state } = world(on, { status: STATUS_CLEAN, numstat: '' })
  await startSession($, clock)
  const clean = await texts($)
  expect(clean).toContain('CHANGES')
  expect(clean).toContain('clean')
  expect(clean).toContain('main')

  state.git = { status: '', numstat: '', exitCode: 128 }
  await clock.advance(1500 * 10)
  const outside = await texts($)
  expect(outside).toContain('~/projects/app')
  expect(outside).not.toContain('CHANGES')
})

test('git runs again when the status line input changes, and otherwise every tenth tick', async ($, on) => {
  const { clock, state, gitRuns } = world(on)
  await startSession($, clock)
  const runs = () => gitRuns.filter(argv => argv.includes('status')).length
  const first = runs()
  expect(first).toBeGreaterThan(0)

  // Unchanged input: nothing until the tenth tick.
  await clock.advance(1500 * 8)
  expect(runs()).toBe(first)
  await clock.advance(1500 * 2)
  expect(runs()).toBe(first + 1)

  // New input in another directory: git runs there on the next tick.
  state.input = { text: '{"workspace":{"current_dir":"/home/test/other"}}', mtimeMs: 2 }
  await clock.advance(1500)
  expect(runs()).toBe(first + 2)
  expect(gitRuns.at(-1)).toContain('/home/test/other')
  expect(await texts($)).toContain('~/other')
})
