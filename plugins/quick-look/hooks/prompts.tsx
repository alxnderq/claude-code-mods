import { atom, read, update } from 'claude-code'
import type { Elements, EngineInterface } from 'claude-code'
import type { PromptRow } from '../types'
import type { Theme } from './theme'

/**
 * The Prompts tab: what the person sent in this conversation, newest first, each a press away. The
 * conversation is read on the panel's timer, and only once a prompt or a turn may have changed it.
 */
const prompts = atom({ plugin: 'quick-look', key: 'prompts' } as const, [] as PromptRow[])

/** The most prompts listed, the newest. */
const SHOWN = 200

/** The most rows read back, tool results included: the engine's own limit. */
const ROWS = 4096

/** Characters kept of a prompt: more than the widest panel shows of it. */
const KEPT = 200

// What Claude Code itself writes as the person's: commands and their output, notices, interruptions,
// an image's path, a skill's text, a compaction's summary, another session's message.
const NOT_OWN =
  /^(?:<(?:command-|local-command-|bash-|task-notification|system-reminder)|\[Request interrupted|\[Image: source:|Base directory for this skill:|This session is being continued from a previous conversation|Another Claude session sent a message)/

export const isOwnPrompt = (text: string): boolean => text.trim() !== '' && !NOT_OWN.test(text.trim())

// Whether the conversation may have changed since it was last read, and what was last written.
let isStale = true
let seen = ''

/** A prompt was sent, a turn ended or another conversation began. */
export const stalePrompts = () => {
  isStale = true
}

/** On the panel's timer: reads the prompts again if they may have changed. */
export async function pollPrompts($: EngineInterface) {
  if (!isStale) return
  isStale = false
  const messages = await $.session.messages({ last: ROWS }).catch(() => null)
  if (!Array.isArray(messages)) return

  const rows = messages.flatMap(({ role, text, uuid }) =>
    role === 'user' && uuid && isOwnPrompt(text) ? [{ id: uuid, text: text.replace(/\s+/g, ' ').trim().slice(0, KEPT) }] : [],
  )
  const now = JSON.stringify(rows)
  if (now === seen) return
  seen = now
  await update($, prompts, () => rows)
}

/**
 * (A function declaration: the engine follows `$` past an import only into one.)
 * Takes the transcript to a prompt. The engine moves it only in answer to the person's own press.
 */
async function goTo($: EngineInterface, id: string) {
  const { deny } = await $.ui.scroll({ to: { requestId: id }, block: 'start' }).catch(() => ({ deny: 'the transcript did not answer' }))
  if (deny) $.ui.toast(`Could not go to that prompt: ${deny}`)
}

/** The card's rows, `columns` wide; null before the first prompt. */
export async function promptRows(
  { Button, Text }: Pick<Elements['terminal'], 'Button' | 'Text'>,
  $: EngineInterface,
  theme: Theme,
  columns: number,
) {
  const all = await read($, prompts)
  if (all.length === 0) return null

  const digits = String(all.length).length
  const rows = all
    .map(({ id, text }, i) => (
      <Button key={`prompt:${id}`} plain onPress={() => goTo($, id)}>
        <Text wrap="truncate-end">
          <Text color={theme.muted}>{String(i + 1).padStart(digits)}</Text>
          {`  ${text.slice(0, Math.max(1, columns - digits - 2))}`}
        </Text>
      </Button>
    ))
    .slice(-SHOWN)
    .reverse()

  return { rows, note: `${all.length}` }
}
