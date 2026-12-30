import type { StatusLines } from '../../types'

/** The rows the panel's cards are made of: styled spans, and the status line's output turned into them. */

const SEPARATOR = / \| /

/** A run of text in one style, as the ANSI codes before it left the style. */
export type Span = {
  text: string
  color?: string
  backgroundColor?: string
  bold?: boolean
  dimColor?: boolean
  strikethrough?: boolean
}

type Style = Omit<Span, 'text'>

/**
 * A card of the panel: a heading, with a `note` at the right edge, over rows of styled spans, each row
 * cut at the panel's edge. `foldedNote` is the note of the card folded to its title.
 */
export type Section = { heading: string; note?: string; foldedNote?: string; rows: Span[][] }

/** The eight standard colors by name, so they follow the terminal's own palette. */
const STANDARD = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white']

/** The eight bright colors, xterm's defaults. */
const BRIGHT = ['#7f7f7f', '#ff0000', '#00ff00', '#ffff00', '#5c5cff', '#ff00ff', '#00ffff', '#ffffff']

const hex = (...channels: number[]) =>
  `#${channels.map(c => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('')}`

/** A color of the 256-color palette: the 16 basic ones, the 6x6x6 cube, then 24 greys. */
export const color256 = (n: number): string | undefined => {
  if (!Number.isInteger(n) || n < 0 || n > 255) return undefined
  if (n < 8) return STANDARD[n]
  if (n < 16) return BRIGHT[n - 8]
  if (n < 232) {
    const level = (v: number) => (v === 0 ? 0 : 55 + v * 40)
    const i = n - 16
    return hex(level(Math.floor(i / 36)), level(Math.floor(i / 6) % 6), level(i % 6))
  }
  const grey = 8 + (n - 232) * 10
  return hex(grey, grey, grey)
}

/** Applies one SGR sequence's parameters to the style in force. */
const applySgr = (style: Style, params: number[]): Style => {
  const next = { ...style }
  for (let i = 0; i < params.length; i++) {
    const p = params[i]!
    if (p === 0) {
      for (const key of Object.keys(next) as (keyof Style)[]) delete next[key]
    } else if (p === 1) next.bold = true
    else if (p === 2) next.dimColor = true
    else if (p === 22) {
      delete next.bold
      delete next.dimColor
    } else if (p >= 30 && p <= 37) next.color = STANDARD[p - 30]
    else if (p >= 90 && p <= 97) next.color = BRIGHT[p - 90]
    else if (p === 39) delete next.color
    else if (p >= 40 && p <= 47) next.backgroundColor = STANDARD[p - 40]
    else if (p >= 100 && p <= 107) next.backgroundColor = BRIGHT[p - 100]
    else if (p === 49) delete next.backgroundColor
    else if (p === 38 || p === 48) {
      const key = p === 38 ? 'color' : 'backgroundColor'
      let value: string | undefined
      if (params[i + 1] === 5) {
        value = color256(params[i + 2] ?? -1)
        i += 2
      } else if (params[i + 1] === 2) {
        value = hex(params[i + 2] ?? 0, params[i + 3] ?? 0, params[i + 4] ?? 0)
        i += 4
      }
      if (value) next[key] = value
    }
  }
  return next
}

/** Every escape sequence: CSI (SGR and the rest), OSC, and two-character escapes. */
const ESCAPE = /\x1b(?:\[([0-9;:]*)([@-~])|\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-Z\\-_])/g

/**
 * One line of terminal output as styled spans: SGR codes become styles, any other
 * escape sequence or control character is dropped.
 */
export const parseAnsi = (line: string): Span[] => {
  const spans: Span[] = []
  let style: Style = {}
  let at = 0

  const push = (raw: string) => {
    const text = raw.replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '')
    if (!text) return
    const last = spans[spans.length - 1]
    const { text: _, ...lastStyle } = last ?? { text: '' }
    if (last && JSON.stringify(lastStyle) === JSON.stringify(style)) last.text += text
    else spans.push({ text, ...style })
  }

  for (const match of line.matchAll(ESCAPE)) {
    push(line.slice(at, match.index))
    at = match.index! + match[0].length
    if (match[2] === 'm') {
      const params = (match[1] ?? '').split(/[;:]/).map(p => (p === '' ? 0 : Number(p)))
      style = applySgr(style, params)
    }
  }
  push(line.slice(at))
  return spans
}

/**
 * Columns a status line takes on screen: its text without escape codes, an emoji
 * counted as two columns, joiners and variation selectors as none.
 */
export const displayWidth = (line: string): number =>
  [...parseAnsi(line).map(span => span.text).join('')].reduce(
    (width, char) =>
      width + (/[‍︎️]/.test(char) ? 0 : /\p{Extended_Pictographic}/u.test(char) ? 2 : 1),
    0,
  )

/** The script's output as lines: trailing blank lines and carriage returns dropped. */
export const outputLines = (stdout: string): StatusLines => {
  const lines = stdout.replace(/\r/g, '').split('\n')
  while (lines.length && !lines[lines.length - 1]!.trim()) lines.pop()
  return lines
}

/**
 * The status line's parts the meter sections replace: its 5-hour and weekly windows
 * (Usage) and its context bar, `██░░ 27% (…)` (Context).
 */
const REPLACED_PART = /^(5h|7d):|^[█░]+\s+\d+%/

/** Text of a row with its escape codes gone. */
const plain = (row: string) => parseAnsi(row).map(span => span.text).join('')

/**
 * The panel's rows: one per part of the status line, as a sidebar reads (the script's ` | `
 * separators become line breaks), without the parts a meter section shows.
 */
export const panelRows = (lines: StatusLines): string[] =>
  lines
    .flatMap(line => line.split(SEPARATOR))
    .map(row => row.trim())
    .filter(row => row && !REPLACED_PART.test(plain(row).trim()))
