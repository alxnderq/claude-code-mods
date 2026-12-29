import { atom, read, update } from 'claude-code'
import type { Elements, EngineInterface, RenderChildren } from 'claude-code'
import type { FileChange } from '../../types'
import { ENGINE_GUTTER } from './commands'
import { changesOf } from '../tabs/files'
import type { Theme } from '../look/theme'

/**
 * A tool's result that shows much code: the diff of an edit, a new file, or every file a shell
 * command changed. It can be hidden with a click, which leaves a row for each file, and shown again.
 */
const toggled = atom({ plugin: 'quick-look', key: 'toggledResults' } as const, [] as string[])

/** Lines of code from which a result can be hidden, and those the engine shows of a new file. */
const LONG = 10
const NEW_FILE_LINES = 10

/** The clicks kept, the newest: one on an older result is forgotten, and it reads as it started. */
const KEPT = 500

export type LongResult = { files: FileChange[]; lines: number }

/** Lines of code in a list of hunks, those around a change included. */
const linesIn = (hunks: unknown): number =>
  Array.isArray(hunks) ? hunks.reduce((sum: number, hunk) => sum + (Array.isArray(hunk?.lines) ? hunk.lines.length : 0), 0) : 0

/** What call `id` changed and the lines its result shows; null for a short one or one with no code. */
export const longResult = (id: string, output: unknown): LongResult | null => {
  const files = changesOf(id, output)
  if (files.length === 0) return null

  const { bashEditDiff, structuredPatch, type } = output as { bashEditDiff?: { files?: { hunks?: unknown }[] }; structuredPatch?: unknown; type?: unknown }
  const lines = bashEditDiff
    ? (Array.isArray(bashEditDiff.files) ? bashEditDiff.files : []).reduce((sum, file) => sum + linesIn(file?.hunks), 0)
    : type === 'create'
      ? Math.min(files[0]!.added, NEW_FILE_LINES)
      : linesIn(structuredPatch)

  return lines < LONG ? null : { files, lines }
}

/** Whether result `id` is hidden: as every one starts, or the other way once clicked. */
export async function isFolded($: EngineInterface, id: string, startsFolded: boolean): Promise<boolean> {
  return (await read($, toggled)).includes(id) !== startsFolded
}

async function toggle($: EngineInterface, id: string) {
  await update($, toggled, ids => (ids.includes(id) ? ids.filter(each => each !== id) : [...ids, id].slice(-KEPT)))
}

/** The result, whole (`rows`, the engine's) or as a row for each file, and the click that switches them. */
export function drawResult(
  { Box, Text, Button }: Pick<Elements['terminal'], 'Box' | 'Text' | 'Button'>,
  $: EngineInterface,
  theme: Theme,
  id: string,
  { files, lines }: LongResult,
  cwd: string,
  rows: RenderChildren | null,
  isClickable: boolean,
): RenderChildren {
  const short = (path: string) => (cwd && path.startsWith(`${cwd}/`) ? path.slice(cwd.length + 1) : path)

  return (
    <Box flexDirection="column">
      {rows ??
        files.map(({ path, added, removed, state }) => (
          <Box key={path} flexDirection="row" paddingLeft={ENGINE_GUTTER} gap={1}>
            <Text wrap="truncate-start">{short(path)}</Text>
            {state ? <Text color={theme.muted}>{state}</Text> : null}
            {added ? <Text color="green">{`+${added}`}</Text> : null}
            {removed ? <Text color={theme.error}>{`-${removed}`}</Text> : null}
          </Box>
        ))}
      {isClickable ? (
        <Box paddingLeft={ENGINE_GUTTER}>
          <Button key={`fold:${id}`} plain onPress={() => toggle($, id)}>
            <Text color={theme.muted}>{rows ? `▾ hide ${lines} lines` : `▸ show ${lines} lines`}</Text>
          </Button>
        </Box>
      ) : null}
    </Box>
  )
}
