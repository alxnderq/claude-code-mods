import type { EngineInterface } from 'claude-code'
import type { Preset } from './skin'

/**
 * The `matugen` preset: the colors Matugen takes from the wallpaper, as Serpantinum leaves
 * them in its state directory. There is none where that file is missing.
 */
const PALETTE = 'serpantinum/qs_matugen_colors.json'

/** The palette's name for each color option. */
const FROM = {
  accent: 'blue',
  surface: 'mantle',
  promptSurface: 'surface1',
  toolBar: 'sapphire',
  error: 'red',
  muted: 'subtext1',
  command: 'peach',
  background: 'base',
} as const

/** The preset of a parsed palette; null unless every color it needs is a `#rrggbb`. */
export const matugenPreset = (palette: unknown): Preset | null => {
  if (typeof palette !== 'object' || palette === null) return null

  const colors = Object.entries(FROM).map(([field, name]) => [field, (palette as Record<string, unknown>)[name]] as const)
  if (!colors.every(([, value]) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value))) return null

  const preset = Object.fromEntries(colors) as Omit<Preset, 'theme'>
  const [r, g, b] = [1, 3, 5].map(at => parseInt(preset.background.slice(at, at + 2), 16))
  return { theme: 0.299 * r! + 0.587 * g! + 0.114 * b! > 128 ? 'light' : 'dark', ...preset }
}

/** The preset the palette file holds now; null when it cannot be read or parsed. */
export async function readMatugen($: EngineInterface): Promise<Preset | null> {
  try {
    const state = (await $.env.get('XDG_STATE_HOME')) || `${await $.env.get('HOME')}/.local/state`
    return matugenPreset(JSON.parse(await $.fs.read(`${state}/${PALETTE}`)))
  } catch {
    return null
  }
}
