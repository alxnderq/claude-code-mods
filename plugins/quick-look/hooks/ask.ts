import type { On, RenderSurface } from 'claude-code'

/** Asks Claude to offer closed questions as a pick, so the person taps an answer instead of typing it. */
export const ASK_CHOICES_RULE = {
  id: 'quick-look:ask-choices',
  text:
    'When a question to the person has a closed set of answers, such as yes or no or a few alternatives, ' +
    'ask it with the AskUserQuestion tool instead of writing it in your reply, so they can pick without typing. ' +
    'Put what they need to decide in the question itself. Open questions stay in your reply.',
  scope: 'session',
} as const

/**
 * A session keeps the system prompt it started with through /reload-plugins, so the rule also goes
 * beside its next prompt: once per session, and again after a compaction sums it up.
 */
export const registerAskReminder = (on: On, isLeftAlone: (surface: RenderSurface) => boolean) => {
  let told = ''
  // A matcher: the panel hooks this event without one, and only one such hook is allowed.
  on('prompt.submit', { text: /[\s\S]/ }, async ($, e, next) => {
    if (e.command) return next(e)
    const session = await $.session.id()
    if (session === told) return next(e)
    const surfaces = await $.session.surfaces().catch((): RenderSurface[] => [])
    if (surfaces.length > 0 && surfaces.every(isLeftAlone)) return next(e)
    told = session

    return next({ ...e, context: [...(e.context ?? []), ASK_CHOICES_RULE.text] })
  }).catch(($, e, next) => next(e))

  on('session.compact', ($, e, next) => {
    told = ''

    return next(e)
  })
}
