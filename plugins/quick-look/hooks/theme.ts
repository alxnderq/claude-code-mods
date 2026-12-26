import type { PluginOptions } from 'claude-code'

/** Every color the mod draws with, as the manifest's `userConfig` names them. */
export const THEME_DEFAULTS = {
  accent: '#f0a6ec',
  /** Behind tool calls and errors. */
  surface: '#24242c',
  /** Behind the person's prompts. */
  promptSurface: '#24242c',
  toolBar: '#55555f',
  error: '#ff6b5b',
  muted: '#7f7f8a',
  command: 'bashBorder',
  /** The band behind each reply; `none` draws it unpainted (see `paint`). */
  background: '#1c1c22',
  /**
   * Behind the whole status panel; `transparent` lets the terminal show through, `none` leaves what
   * the engine draws there.
   * The person's own, to match their terminal: `/skin` presets leave it as it is.
   */
  panelBackground: 'transparent',
}

/** The theme's colors a `/skin` preset leaves alone. */
export const UNSKINNED = ['panelBackground'] as const

export type Theme = typeof THEME_DEFAULTS

/** Reads each color option once, trimmed; an empty or missing one keeps its default. */
export const readTheme = (options: PluginOptions): Theme => {
  const theme = { ...THEME_DEFAULTS }

  for (const name of Object.keys(theme) as (keyof Theme)[]) {
    const value = options[name]
    if (typeof value === 'string' && value.trim()) theme[name] = value.trim()
  }
  return theme
}

/**
 * A color as a `backgroundColor` prop: `none` (any case) or `transparent` is no color at all, so the box
 * is left out of the painting rather than handed a value the surface would reject.
 */
export const paint = (color: string): string | undefined => (/^(none|transparent)$/i.test(color) ? undefined : color)

/** How much of the color a tinted surface takes. */
const TINT = 0.12

const channels = (color: string): number[] | null => {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(color)?.[1]
  if (!hex) return null
  const full = hex.length === 3 ? [...hex].map(digit => digit + digit).join('') : hex

  return [0, 2, 4].map(at => parseInt(full.slice(at, at + 2), 16))
}

/** `surface` with a little of `color` in it; as it is when either is not a hex, whose channels are not known. */
export const tint = (surface: string, color: string): string => {
  const [under, over] = [channels(surface), channels(color)]
  if (!under || !over) return surface

  return `#${under.map((value, i) => Math.round(value + (over[i]! - value) * TINT).toString(16).padStart(2, '0')).join('')}`
}

/**
 * Whether the mod leaves a surface with its own drawing: every one but the terminal, unless the
 * `terminalOnly` option is explicitly `false`.
 */
export const readLeftAlone = (options: PluginOptions) => (surface: string) => options.terminalOnly !== false && surface !== 'terminal'

/** The two parts of the mod, each one its own switch in the manifest. */
export type Switches = { opencodeStyle: boolean; commandFrames: boolean }

/** A part is on unless its option is explicitly `false`, so a missing value keeps the default look. */
export const readSwitches = (options: PluginOptions): Switches => ({
  opencodeStyle: options.opencodeStyle !== false,
  commandFrames: options.commandFrames !== false,
})
