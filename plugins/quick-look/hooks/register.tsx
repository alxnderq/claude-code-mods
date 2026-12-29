import type { Register } from 'claude-code'
import { registerTurnStats } from './transcript/activity'
import { ASK_CHOICES_RULE, registerAskReminder } from './ask'
import { drawFramedCommands, SHELL_FENCE_RULE, type CopyContext, type CopyState, splitCommands, type Segment } from './transcript/commands'
import { drawReply, drawSummary, registerOpencode } from './transcript/opencode'
import { registerPrompt } from './look/prompt'
import { registerSkin } from './look/skin'
import { registerStatusPanel } from './panel/statusline'
import { readLeftAlone, readSwitches, readTheme } from './look/theme'

export { splitCommands } from './transcript/commands'
export { formatDuration, formatModel } from './transcript/opencode'
export { color256, outputLines, panelRows, parseAnsi } from './panel/statusline'

/** A reply kept whole, its shell blocks left in the markdown, for when commands are not framed. */
const asProse = (text: string): Segment[] => (text.trim() ? [{ kind: 'prose', text: text.trim() }] : [])

export const register: Register = (on, options) => {
  const theme = readTheme(options)
  const { opencodeStyle, commandFrames } = readSwitches(options)
  const isLeftAlone = readLeftAlone(options)

  const askChoices = options.askChoices !== false

  if (commandFrames || askChoices) {
    on('prompt.compose', async ($, e, next) => {
      const { sections } = await next(e)
      // Nothing is asked for where every surface drawing the session is left alone.
      if (e.surfaces.length > 0 && e.surfaces.every(isLeftAlone)) return { sections }
      const rules = [
        ...(commandFrames ? [SHELL_FENCE_RULE] : []),
        ...(askChoices && e.tools.includes('AskUserQuestion') ? [ASK_CHOICES_RULE] : []),
      ]

      return { sections: [...sections, ...rules] }
    })
  }

  if (askChoices) registerAskReminder(on, isLeftAlone)

  const copyState: CopyState = { copied: new Set() }

  if (opencodeStyle) registerOpencode(on, theme, isLeftAlone, options.foldResults === true)

  // The status band above the prompt has its own switch, on unless explicitly false.
  if (options.statusPanel !== false) registerStatusPanel(on, theme, options)

  registerPrompt(on, options)

  if (options.turnStats !== false) registerTurnStats(on)

  // /skin switches every color at once, whichever parts are on; the same module follows
  // outside edits of the settings file, so an open session takes them without /reload-plugins.
  registerSkin(on, options)

  // With both parts off the engine draws every reply as it would without the mod.
  if (!opencodeStyle && !commandFrames) return

  // The reply and its command frames live in one hook: two mods redrawing the same
  // message have no fixed order, so a separate frame mod could sit beneath and never run.
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (isLeftAlone(e.surface)) return next(e)

    const ui = $.ui.resolve(e)
    const copy: CopyContext = { state: copyState, requestId: e.requestId, isClickable: e.viewport?.isFullscreen !== false }

    if (opencodeStyle) {
      if (e.props.isSummary) return drawSummary(ui, await next({ ...e, props: { ...e.props, isFirstOfReply: false } }))

      const segments = commandFrames ? splitCommands(e.props.text, e.surface === 'terminal') : asProse(e.props.text)

      return drawReply(ui, $, theme, segments, copy, e.surface === 'terminal')
    }

    // Commands framed in the engine's own transcript: a summary or a reply with no
    // command is the engine's alone, and only the reply's first piece keeps its bullet.
    if (e.props.isSummary) return next(e)

    const segments = splitCommands(e.props.text)
    if (!segments.some(segment => segment.kind === 'command')) return next(e)

    return drawFramedCommands(ui, $, theme, segments, (text, i) =>
      next({ ...e, props: { ...e.props, text, isFirstOfReply: i === 0 && e.props.isFirstOfReply } }),
      copy,
      e.surface === 'terminal',
    )
  })
}
