import { atom, read, update } from 'claude-code'
import type { EngineInterface, On } from 'claude-code'
import type { GitFile, GitGroup, GitPick } from '../../types'
import { cutStart, GROUPS, readDiff, readGitView } from './git'
import { paint, type Theme } from '../look/theme'

/**
 * The changes viewer: what is not committed, over the whole window. The files are at the left and
 * the picked one's diff at the right, with `/changes` or a press on the CHANGES card. It only reads.
 */
const CHANGES_PANE = 'quick-look-changes'

type Changes = { root: string | null; files: GitFile[]; pick: GitPick | null; diff: string[] | null }
const changes = atom({ plugin: 'quick-look', key: 'changes' } as const, null as Changes | null)

/** The most of a diff drawn: the engine takes 100000 characters in one drawing. */
const MOST_ROWS = 3000
const MOST_CHARS = 90_000

/** Columns under which only the diff is drawn, and the list's own. */
const LIST_FROM = 80
const LIST_MIN = 24
/** Rows of the viewer that are not the list or the diff: the title and the keys, each with a clear one. */
const FRAME_ROWS = 4

const same = (a: GitPick | null, b: GitPick | null) => a?.group === b?.group && a?.path === b?.path

/** What the engine's diff drawing refuses in a source. */
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f]/g

/**
 * A diff's lines as the source of a drawing, at most `rows` lines and `chars` characters: a hunk cut
 * short has its header count the lines it keeps, or it would not read as a diff. `left` lines are out.
 */
export const cutHunks = (lines: readonly string[], rows: number, chars: number): { source: string; left: number } => {
  const kept: string[] = []
  let size = 0
  for (const line of lines) {
    if (kept.length >= rows || size + line.length + 1 > chars) break
    kept.push(line.replace(CONTROL, '\ufffd'))
    size += line.length + 1
  }
  const at = kept.findLastIndex(line => line.startsWith('@@'))
  // The next line opens a hunk, or there is none: every hunk kept is whole.
  if (kept.length < lines.length && at >= 0 && !lines[kept.length]!.startsWith('@@')) {
    const body = kept.slice(at + 1)
    const count = (other: string) => body.filter(line => line.startsWith(' ') || line.startsWith(other)).length
    if (body.length === 0) kept.pop()
    else kept[at] = kept[at]!.replace(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/, (_, from, to) => `@@ -${from},${count('-')} +${to},${count('+')} @@`)
  }

  return { source: kept.join('\n'), left: lines.length - kept.length }
}

/** Reads the picked file's diff; one picked meanwhile has a reading of its own. */
async function pollDiff($: EngineInterface) {
  const held = await read($, changes)
  if (!held?.root || !held.pick) return
  const { root, pick } = held
  const diff = await readDiff($, root, pick, Number.POSITIVE_INFINITY)
  await update($, changes, now => (now && same(now.pick, pick) ? { ...now, diff } : now))
}

/** Reads the files again; the picked one stays while it is among them, else the first is. */
async function pollFiles($: EngineInterface, dir: string) {
  const { root, files } = await readGitView($, dir, null)
  await update($, changes, now => {
    const pick = files.find(file => same(file, now?.pick ?? null)) ?? files[0]

    return { root, files, pick: pick ? { group: pick.group, path: pick.path } : null, diff: pick && same(pick, now?.pick ?? null) ? (now?.diff ?? null) : null }
  })
  await pollDiff($)
}

/** After something that may have changed the files: reads them again while the viewer is open. */
export async function refreshChanges($: EngineInterface, dir: string) {
  const panes = await $.ui.panes().catch(() => [])
  if (panes.some(pane => pane.id === CHANGES_PANE)) await pollFiles($, dir)
}

/** Opens the viewer; the whole window is given only in answer to the person's own command or press. */
export async function openChanges($: EngineInterface, dir: string) {
  await $.ui.open({ id: CHANGES_PANE, title: 'Changes', placement: 'full', focus: true, closeOnEscape: true })
  await pollFiles($, dir)
}

async function show($: EngineInterface, choose: (now: Changes) => GitPick | null | undefined) {
  await update($, changes, now => {
    const pick = now && choose(now)
    return !now || !pick || same(pick, now.pick) ? now : { ...now, pick: { group: pick.group, path: pick.path }, diff: null }
  })
  await $.ui.scroll({ in: CHANGES_PANE, to: 'start' }).catch(() => undefined)
  await pollDiff($)
}

/** The file `step` after the picked one. */
async function move($: EngineInterface, step: number) {
  await show($, ({ files, pick }) => files[files.findIndex(file => same(file, pick)) + step])
}

/** `dirOf`: the directory the viewer reads, which a session can change. */
export function registerChanges(on: On, theme: Theme, dirOf: () => string) {
  on('command.run', { command: 'changes' }, async $ => {
    await openChanges($, dirOf())

    return {}
  })

  on('ui.render', { component: 'Pane', requestId: CHANGES_PANE }, async ($, e) => {
    const { Box, Button, Code, Text } = $.ui.resolve(e)
    const held = await read($, changes)
    const { bodyColumns: columns, scroll } = e.props
    const background = paint(theme.panelBackground)
    const files = held?.files ?? []
    const added = files.reduce((sum, file) => sum + (file.added ?? 0), 0)
    const deleted = files.reduce((sum, file) => sum + (file.deleted ?? 0), 0)
    const codeColor: Record<GitGroup, string> = { staged: 'green', unstaged: theme.error, untracked: theme.muted }
    const counts = (file: { added: number | null; deleted: number | null }) => [
      ...(file.added === null ? [] : [' ', <Text color="green">{`+${file.added}`}</Text>]),
      ...(file.deleted === null ? [] : [' ', <Text color={theme.error}>{`-${file.deleted}`}</Text>]),
    ]
    const countsWidth = (file: GitFile) => [file.added, file.deleted].reduce<number>((sum, n) => sum + (n === null ? 0 : `${n}`.length + 2), 0)

    const longest = Math.max(0, ...files.map(file => [...file.path].length + countsWidth(file) + 3))
    const width = columns < LIST_FROM || files.length === 0 ? 0 : Math.max(LIST_MIN, Math.min(longest, Math.floor(columns * 0.35)))
    const list = GROUPS.flatMap(({ group, label }) => {
      const own = files.filter(file => file.group === group)
      return own.length === 0
        ? []
        : [
            { isPicked: false, row: <Text color={theme.muted}>{label}</Text> },
            ...own.map(file => {
              const isPicked = same(file, held?.pick ?? null)
              return {
                isPicked,
                row: (
                  <Button key={`changes:${group}:${file.path}`} plain onPress={() => show($, () => file)}>
                    <Text wrap="truncate-end" {...(isPicked ? { backgroundColor: theme.promptSurface } : {})}>
                      <Text color={codeColor[group]}>{file.code}</Text>{' '}
                      <Text {...(isPicked ? { bold: true, color: theme.accent } : {})}>{cutStart(file.path, width - 3 - countsWidth(file))}</Text>
                      {counts(file)}
                    </Text>
                  </Button>
                ),
              }
            }),
          ]
    })
    const room = Math.max(1, scroll.bodyRows - FRAME_ROWS)
    const from = Math.max(0, Math.min(list.findIndex(({ isPicked }) => isPicked) - Math.floor(room / 2), list.length - room))

    const say = (text: string) => <Text dimColor>{text}</Text>
    const drawDiff = () => {
      if (!held) return say('Reading git…')
      if (held.root === null) return say('Not a git repository')
      if (!held.pick) return say('Working tree clean')
      if (!held.diff) return say('Reading the diff…')
      if (held.diff.length === 0) return say('No changes to show')
      if (!held.diff[0]!.startsWith('@@')) return say(held.diff.join('\n').replace(CONTROL, '\ufffd'))
      const { source, left } = cutHunks(held.diff, MOST_ROWS, MOST_CHARS)

      return (
        <Box flexDirection="column">
          <Code source={source} path={held.pick.path} format="diff" />
          {left > 0 ? say(`… ${left} more lines`) : null}
        </Box>
      )
    }
    const picked = files.find(file => same(file, held?.pick ?? null))
    const key = (letter: string, name: string, label: string, onPress: () => Promise<void>) => <Button key={`changes:${name}`} label={label} hotkey={letter} plain onPress={onPress} />

    return (
      <Box flexDirection="column" paddingX={2} {...(background === undefined ? {} : { backgroundColor: background })}>
        <Box flexDirection="row" gap={2} flexShrink={0} marginBottom={1}>
          <Text wrap="truncate-end">
            <Text bold color={theme.accent}>
              CHANGES
            </Text>
            {files.length > 0 ? [' ', <Text color={theme.muted}>{`${files.length} ${files.length === 1 ? 'file' : 'files'}`}</Text>, ...counts({ added, deleted })] : null}
          </Text>
          {picked ? (
            <Text wrap="truncate-start" bold>
              {picked.path}
            </Text>
          ) : null}
        </Box>
        <Box flexDirection="column" overflowY="scroll" marginLeft={width > 0 ? width + 2 : 0} paddingRight={3}>
          {drawDiff()}
        </Box>
        {width > 0 ? (
          // Out of the flow, since nothing may stand beside the part that scrolls, and after it, to hear clicks.
          <Box position="absolute" top={2} left={2} width={width} flexDirection="column">
            {list.slice(from, from + room).map(({ row }) => row)}
          </Box>
        ) : null}
        <Box flexDirection="row" gap={3} flexShrink={0} marginTop={1}>
          {key('j', 'next', 'next', () => move($, 1))}
          {key('k', 'previous', 'previous', () => move($, -1))}
          {key('r', 'read', 'read again', () => pollFiles($, dirOf()))}
          <Text color={theme.muted}>esc: close</Text>
        </Box>
      </Box>
    )
  })
}
