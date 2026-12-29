import type { On } from 'claude-code'

/**
 * Claude Code's cross-session notices are a paragraph each. Each known one is said in a line;
 * a wording not listed here stays as the engine wrote it.
 */
const SHORT: [start: RegExp, say: (notice: string) => string | null][] = [
  [/^Cross-session message held by/, notice => said(recipient(notice), who => `‖ Held by ${who}: approve it in that session.`)],
  [/^Cross-session message released/, notice => said(recipient(notice), who => `✓ Approved and released to ${who}.`)],
  [/^Cross-session message denied/, notice => said(recipient(notice), who => `✗ Declined by ${who}: not delivered.`)],
  [
    // The name is what the peer claims, and the line keeps saying so.
    /^Held peer message/,
    notice => {
      const who = /\(peer claims name: ([^)]+)\)/.exec(notice)?.[1]
      const preview = /preview: «([\s\S]*?)»/.exec(notice)?.[1]
      return who && preview ? `‖ Held message from a peer claiming to be ${who}: «${preview}». Review it below.` : null
    },
  ],
  [
    /^Released \d+ held cross-session message/,
    notice => {
      const count = Number(/\d+/.exec(notice)![0])
      return `✓ Released ${count} held ${count === 1 ? 'message' : 'messages'} to Claude (you approved it).`
    },
  ],
]

const recipient = (notice: string) => /\(recipient: @?([^)]+)\)/.exec(notice)?.[1]
const said = (who: string | undefined, line: (who: string) => string) => (who ? line(who) : null)

/** The short form of `notice`; null for one to leave as it is. */
export const shortNotice = (notice: string): string | null => SHORT.find(([start]) => start.test(notice))?.[1](notice) ?? null

/** Rewrites the notices as they join the transcript; rows already there keep their words. */
export const registerNotices = (on: On) => {
  on('session.append', { door: 'notice' }, ($, e, next) => {
    const short = shortNotice(e.message.content.map(block => (block.type === 'text' ? block.text : '')).join(''))

    return next(short === null ? e : { ...e, message: { ...e.message, content: [{ type: 'text', text: short }] } })
  })
}
