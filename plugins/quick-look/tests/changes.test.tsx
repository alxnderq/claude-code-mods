import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import { cutHunks } from '../hooks/tabs/changes'
import { CWD, type GitAnswer, press, startSession, texts, world } from './world'

const STATUS = ['# branch.head main', '1 M. N... 100644 100644 100644 a a src/a.ts', '1 .M N... 100644 100644 100644 a a src/b.ts', '? new.md'].join('\n')
const hunk = (word: string) => `diff --git a/x b/x\nindex 1..2 100644\n--- a/x\n+++ b/x\n@@ -1,2 +1,2 @@ main\n same\n-old ${word}\n+${word}\n`
const git = (status = STATUS): GitAnswer[] => [
  { pattern: /rev-parse --show-toplevel/, stdout: `${CWD}\n` },
  { pattern: /status --porcelain=v2/, stdout: status },
  { pattern: /diff --cached --numstat/, stdout: '1\t1\tsrc/a.ts\n' },
  { pattern: /diff --numstat/, stdout: '4\t2\tsrc/b.ts\n' },
  { pattern: /grep --untracked/, stdout: 'new.md:9\n' },
  { pattern: /diff --no-color .*--no-index/, stdout: hunk('newfile'), exitCode: 1 },
  { pattern: /diff --cached --no-color/, stdout: hunk('staged') },
  { pattern: /diff --no-color/, stdout: hunk('worktree') },
]
const viewer = (columns = 160, rows = 40) =>
  ({
    plugin: 'quick-look', component: 'Pane', requestId: 'quick-look-changes', surface: 'terminal',
    props: { title: 'Changes', isFocused: true, bodyColumns: columns, placement: 'full', scroll: { offset: 0, bodyRows: rows }, view: {} },
  }) as unknown as Parameters<Engine['ui']['mount']>[0]
const drawn = async ($: Engine, columns?: number, rows?: number) => {
  const ui = await $.ui.mount(viewer(columns, rows))
  const code = await ui.findAll({ type: 'Code' })
  const all = { texts: (await ui.findAll({ type: 'Text' })).map(text => text.text ?? ''), code: code.map(each => each.props) as { source?: string; path?: string; format?: string }[] }
  await ui.unmount()
  return all
}
const hit = async ($: Engine, key: string) => {
  const ui = await $.ui.mount(viewer())
  await ui.press({ key })
  await ui.unmount()
}
const open = ($: Engine) => $.command.run({ command: 'changes', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 200 } } as never)

test('/changes lists the files by group and shows the diff of the first', async ($, on) => {
  const { clock } = world(on, git())
  await startSession($, clock)
  await open($)
  await clock.advance(500)
  const { texts: all, code } = await drawn($)
  for (const text of ['Staged', 'Unstaged', 'Untracked', 'src/a.ts', 'src/b.ts', 'new.md', '3 files']) expect(all.some(each => each.includes(text))).toBe(true)
  expect(code).toHaveLength(1)
  expect(code[0]).toMatchObject({ format: 'diff', path: 'src/a.ts' })
  expect(code[0]!.source).toBe('@@ -1,2 +1,2 @@ main\n same\n-old staged\n+staged')
})

test('j and k go through the files and stop at the ends, and a press picks one', async ($, on) => {
  const { clock } = world(on, git())
  await startSession($, clock)
  await open($)
  await clock.advance(500)
  const path = async () => (await drawn($)).code[0]?.path
  await hit($, 'changes:previous')
  expect(await path()).toBe('src/a.ts')
  await hit($, 'changes:next')
  expect(await path()).toBe('src/b.ts')
  await hit($, 'changes:next')
  await hit($, 'changes:next')
  expect(await path()).toBe('new.md')
  expect((await drawn($)).code[0]!.source).toContain('+newfile')
  await hit($, 'changes:previous')
  expect(await path()).toBe('src/b.ts')
  await hit($, 'changes:staged:src/a.ts')
  expect(await path()).toBe('src/a.ts')
})

test('a clean tree and a directory without git say so', async ($, on) => {
  const { clock } = world(on, git('# branch.head main'))
  await startSession($, clock)
  await open($)
  await clock.advance(500)
  expect((await drawn($)).texts).toContain('Working tree clean')
})

test('out of a repository there is nothing to show', async ($, on) => {
  const { clock } = world(on)
  await startSession($, clock)
  await open($)
  await clock.advance(500)
  expect((await drawn($)).texts).toContain('Not a git repository')
})

test('a narrow pane leaves out the list, and one with few rows keeps the picked file in it', async ($, on) => {
  const { clock } = world(on, git())
  await startSession($, clock)
  await open($)
  await clock.advance(500)
  const narrow = await drawn($, 50)
  expect(narrow.texts).not.toContain('Staged')
  expect(narrow.code[0]?.path).toBe('src/a.ts')
  await hit($, 'changes:next')
  await hit($, 'changes:next')
  expect((await drawn($, 160, 7)).texts.some(text => text.includes('new.md'))).toBe(true)
})

test('the CHANGES card opens the viewer; a clean tree has nothing to open', async ($, on) => {
  const { clock } = world(on, git())
  await startSession($, clock)
  expect(await texts($)).toContain('▸ view changes')
  await press($, 'changes:open')
  await clock.advance(500)
  expect((await drawn($)).code).toHaveLength(1)
})

test('a diff too long is cut into hunks that still add up', async () => {
  const lines = ['@@ -1,2 +1,2 @@', ' a', '-b', '+c', '@@ -10,3 +10,4 @@ fn', ' d', '+e', '-f', ' g', '+h']
  expect(cutHunks(lines, 100, 1000)).toEqual({ source: lines.join('\n'), left: 0 })
  expect(cutHunks(lines, 7, 1000)).toEqual({ source: ['@@ -1,2 +1,2 @@', ' a', '-b', '+c', '@@ -10,1 +10,2 @@ fn', ' d', '+e'].join('\n'), left: 3 })
  expect(cutHunks(lines, 5, 1000)).toEqual({ source: lines.slice(0, 4).join('\n'), left: 6 })
  expect(cutHunks(lines, 100, 21).source).toBe('@@ -1,1 +1,1 @@\n a')
  expect(cutHunks(['@@ -1 +1 @@', '-\u001b[31mx', '+\ty'], 100, 1000).source).toBe('@@ -1 +1 @@\n-\ufffd[31mx\n+\ty')
})
