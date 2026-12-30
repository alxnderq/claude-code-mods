import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import { CARD_ICONS, iconOn } from '../look/icons'
import { paint, type Theme } from '../look/theme'
import { cutStart, type GitTabUi } from '../tabs/git'
import type { Section, Span } from './rows'

/** How a card is drawn: a thin line beside a padded surface, its title and note on the first row. */

// The cards folded to their title, by heading.
const folded = atom({ plugin: 'quick-look', key: 'folded' } as const, [] as string[])

/** The cards folded to their title, by heading. (Read here: the atom is this file's.) */
export async function foldedCards($: EngineInterface): Promise<readonly string[]> {
  return read($, folded)
}

/** Columns a card of the panel adds around its rows: the bar and the padding on each side. */
export const CARD_CHROME = 1 + 2

/** How far a card's rows are set in, to start under its title's text rather than its mark. */
export const INDENT = 2

/** The line down a card's left side: longer than any card, which cuts it. */
const LINE = Array.from({ length: 200 }, () => '▎').join('\n')

/**
 * The drawing of one render: `columns` is what a card's rows get, `closed` the cards folded. (A
 * function declaration: the engine follows `$` past an import only into one.)
 */
export function cardKit({ Box, Button, Text }: GitTabUi, $: EngineInterface, theme: Theme, surface: string, closed: readonly string[], columns: number, isCompact = false) {
  const drawRow = (spans: Span[]) => (
    <Text wrap="truncate-end">
      {spans.map(({ text, ...style }) => (
        <Text {...style}>{text}</Text>
      ))}
    </Text>
  )
  // Every card of every tab. A press on its title folds it to that row, another opens it; without a
  // title it is its rows alone, which start where the titles' marks do.
  // `foldedNote` takes the note's place while the card is folded; `isCompact` drops the padding
  // above and below the rows, for a narrow terminal.
  const card = (heading: string | null, body: JSX.Element[], note = '', foldedNote = '') => {
    const isClosed = heading !== null && closed.includes(heading)
    const shown = (isClosed && foldedNote) || note
    const onPress = () =>
      heading === null
        ? undefined
        : update($, folded, now => (now.includes(heading) ? now.filter(name => name !== heading) : [...now, heading]))

    const icon = heading === null ? '' : iconOn(surface, CARD_ICONS[heading] ?? '')
    // Columns the title leaves to the mark, the icon and the note.
    const taken = (shown ? [...shown].length + 1 : 0) + (icon ? 2 : 0)

    return (
      <Box flexDirection="row" alignItems="stretch" marginBottom={1}>
        {surface === 'terminal' ? (
          <Box width={1} flexShrink={0} backgroundColor={paint(theme.surface)}>
            <Box position="absolute" top={0} bottom={0} left={0} width={1} overflow="hidden">
              <Text color={theme.toolBar}>{LINE}</Text>
            </Box>
          </Box>
        ) : (
          // An app leaves space between lines, which would cut a bar made of glyphs.
          <Box width={1} flexShrink={0} backgroundColor={theme.toolBar} />
        )}
        <Box flexDirection="column" flexGrow={1} flexShrink={1} backgroundColor={paint(theme.surface)} paddingX={1} paddingY={isCompact ? 0 : 1}>
          {heading === null ? (
            body
          ) : (
            <Box flexDirection="row" justifyContent="space-between">
              <Button key={`fold:${heading}`} plain onPress={onPress}>
                <Text wrap="truncate-end">
                  <Text color={theme.muted}>{isClosed ? '▸' : '▾'}</Text> {icon ? <Text color={theme.accent}>{icon}</Text> : null}
                  {icon ? ' ' : null}
                  <Text bold>{cutStart(heading, columns - taken)}</Text>
                </Text>
              </Button>
              {shown ? <Text color={theme.muted}>{shown}</Text> : null}
            </Box>
          )}
          {heading === null || isClosed ? null : (
            <Box flexDirection="column" paddingLeft={INDENT}>
              {body}
            </Box>
          )}
        </Box>
      </Box>
    )
  }
  const drawSection = ({ heading, note, foldedNote, rows: body }: Section, more: JSX.Element[] = []) => card(heading, [...body.map(row => drawRow(row)), ...more], note, foldedNote)
  const fact = (glyph: string, color: string, text: JSX.Element, wrap: 'wrap' | 'truncate-end' | 'truncate-start' = 'truncate-end') => {
    const icon = iconOn(surface, glyph)

    return (
      <Text wrap={wrap}>
        {icon ? <Text color={color}>{icon}</Text> : null}
        {icon ? ' ' : null}
        {text}
      </Text>
    )
  }

  return { drawRow, card, drawSection, fact }
}
