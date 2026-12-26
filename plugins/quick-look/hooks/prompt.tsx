import type { On, PluginOptions } from 'claude-code'
import { ICONS } from './icons'

/** The example in a new session's empty prompt. */
const PLACEHOLDER = 'type, or / for commands'

const textOption = (value: PluginOptions[string] | undefined, fallback: string) => (typeof value === 'string' ? value.trim() : fallback)

/** The icon before the project's name in the panel: the `symbol` option. */
export const readSymbol = (options: PluginOptions) => textOption(options.symbol, ICONS.project)

export const registerPrompt = (on: On, options: PluginOptions) => {
  const placeholder = textOption(options.placeholder, PLACEHOLDER)
  if (!placeholder) return

  on('ui.render', { component: 'Placeholder' }, ($, e, next) => next({ ...e, props: { ...e.props, text: placeholder } }))
}
