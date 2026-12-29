import { atom, read, update } from 'claude-code'
import type { Elements, EngineInterface, On, PluginOptions } from 'claude-code'
import { catchUp, startFollowing } from './follow'
import { readMatugen } from './matugen'
import { drawBlock } from '../transcript/opencode'
import { paint, THEME_DEFAULTS, type Theme, UNSKINNED } from './theme'

/**
 * A color preset: every quick-look color option but those the person keeps whatever the preset
 * (UNSKINNED), plus Claude Code's own `theme` to match.
 */
export type Preset = Omit<Theme, (typeof UNSKINNED)[number]> & { theme: 'dark' | 'light' }

const { panelBackground: _, ...SKINNED_DEFAULTS } = THEME_DEFAULTS

/** The presets `/skin` applies, in the order it lists them. */
export const PRESETS: Record<string, Preset> = {
  default: { theme: 'dark', ...SKINNED_DEFAULTS },
  tokyonight: { theme: 'dark', accent: '#bb9af7', surface: '#1f2335', promptSurface: '#1f2335', toolBar: '#414868', error: '#f7768e', muted: '#737aa2', command: '#7dcfff', background: '#16161e' },
  'catppuccin-mocha': { theme: 'dark', accent: '#cba6f7', surface: '#313244', promptSurface: '#313244', toolBar: '#585b70', error: '#f38ba8', muted: '#9399b2', command: '#94e2d5', background: '#181825' },
  'catppuccin-latte': { theme: 'light', accent: '#8839ef', surface: '#ccd0da', promptSurface: '#ccd0da', toolBar: '#acb0be', error: '#d20f39', muted: '#5c5f77', command: '#179299', background: '#e6e9ef' },
  'gruvbox-dark': { theme: 'dark', accent: '#fabd2f', surface: '#3c3836', promptSurface: '#3c3836', toolBar: '#665c54', error: '#fb4934', muted: '#a89984', command: '#8ec07c', background: '#1d2021' },
  nord: { theme: 'dark', accent: '#88c0d0', surface: '#3b4252', promptSurface: '#3b4252', toolBar: '#4c566a', error: '#bf616a', muted: '#81a1c1', command: '#a3be8c', background: '#2e3440' },
  'rose-pine': { theme: 'dark', accent: '#c4a7e7', surface: '#26233a', promptSurface: '#26233a', toolBar: '#403d52', error: '#eb6f92', muted: '#908caa', command: '#9ccfd8', background: '#191724' },
  'rose-pine-dawn': { theme: 'light', accent: '#907aa9', surface: '#f2e9e1', promptSurface: '#f2e9e1', toolBar: '#cecacd', error: '#b4637a', muted: '#797593', command: '#56949f', background: '#faf4ed' },
  'kanagawa-wave': { theme: 'dark', accent: '#d27e99', surface: '#2a2a37', promptSurface: '#2a2a37', toolBar: '#54546d', error: '#e46876', muted: '#938aa9', command: '#7fb4ca', background: '#16161d' },
  everforest: { theme: 'dark', accent: '#a7c080', surface: '#343f44', promptSurface: '#343f44', toolBar: '#475258', error: '#e67e80', muted: '#9da9a0', command: '#83c092', background: '#232a2e' },
  'one-dark': { theme: 'dark', accent: '#61afef', surface: '#2c313c', promptSurface: '#2c313c', toolBar: '#3e4451', error: '#e06c75', muted: '#828997', command: '#56b6c2', background: '#21252b' },
  plum: { theme: 'dark', accent: '#f095c8', surface: '#151316', promptSurface: '#2a1523', toolBar: '#563040', error: '#e5675f', muted: '#a18a95', command: '#dcbe76', background: 'none' },
  obsidian: { theme: 'dark', accent: '#ffffff', surface: '#1a1a1a', promptSurface: '#2a2a2a', toolBar: '#3a3a3a', error: '#e5675f', muted: '#a0a0a0', command: '#c0c0c0', background: '#000000' },
  'obsidian-light': { theme: 'light', accent: '#7c3aed', surface: '#f2f2f2', promptSurface: '#ede8fb', toolBar: '#cfcfcf', error: '#c9313b', muted: '#5c5c5c', command: '#00807a', background: '#ffffff' },
}

/** The preset that follows the wallpaper, listed where its palette file is. */
const WALLPAPER = 'matugen'
/** The store key of the colors last applied from the wallpaper; absent once another preset is. */
const FOLLOWED = 'skin.wallpaper'
const WALLPAPER_MS = 3000

/** Every preset there is now: the fixed ones, and the wallpaper's where there is one. */
async function allPresets($: EngineInterface): Promise<Record<string, Preset>> {
  const wallpaper = await readMatugen($)
  return wallpaper ? { ...PRESETS, [WALLPAPER]: wallpaper } : PRESETS
}

/** Whether the wallpaper's preset is the one applied. */
async function isFollowingWallpaper($: EngineInterface) {
  return typeof (await $.store.get(FOLLOWED).catch(() => undefined)) === 'string'
}

const presetList = (presets: Record<string, Preset>) =>
  Object.entries(presets)
    .map(([name, preset]) => `  ${name} (${preset.theme})`)
    .join('\n')

/**
 * Sets Claude Code's theme first (a row of its own, no reload), then each quick-look color
 * option, which reloads the mod with the new colors. A refused row is named, the rest applied.
 */
async function applyPreset($: EngineInterface, name: string, preset: Preset) {
  const { theme, ...colors } = preset
  const rows: [string, string][] = [['theme', theme], ...Object.entries(colors).map(([field, value]): [string, string] => [`quick-look.${field}`, value])]
  const refused: string[] = []

  for (const [key, value] of rows) {
    const { deny } = await $.config.set({ key, value })
    if (deny !== undefined) refused.push(`${key} (${deny})`)
  }

  if (refused.length === 0) return `Applied the ${name} preset with Claude Code's ${theme} theme.`
  return `Applied the ${name} preset, except: ${refused.join(', ')}.`
}

const PICKER = 'quick-look-skin'

/** The preset the sample beside the picker shows: the one the keys are on. */
const previewing = atom({ plugin: 'quick-look', key: 'skinPreview' } as const, 'default')

/** The sample's text: the person's own theme may not suit the preset's surfaces. */
const INK = { dark: '#e6e6e6', light: '#1f1f1f' }

/** A few transcript rows in the colors of `preset`, as quick-look would draw them. */
function drawSample({ Box, Text }: Pick<Elements['terminal'], 'Box' | 'Text'>, name: string, preset: Preset) {
  const ink = INK[preset.theme]
  const air = { above: 1, top: 1, bottom: 1 }

  return (
    <Box flexDirection="column" flexGrow={1} backgroundColor={paint(preset.background)} paddingBottom={1}>
      <Box paddingLeft={2} paddingTop={1}>
        <Text color={preset.muted}>{`Preview: ${name} (${preset.theme})`}</Text>
      </Box>
      {drawBlock({ Box }, preset.promptSurface, preset.accent, air, <Text color={ink}>Your prompt looks like this</Text>)}
      {drawBlock({ Box }, preset.surface, preset.toolBar, air, <Text color={preset.muted}>Ran git status</Text>)}
      {drawBlock({ Box }, preset.surface, preset.error, air, <Text color={preset.muted}>A command that failed</Text>)}
      <Box paddingLeft={5} marginTop={1} flexDirection="column">
        <Text color={ink}>A reply, with a command:</Text>
        <Text color={preset.command}>$ claude plugin test</Text>
        <Text>
          <Text color={preset.accent}>▣</Text> <Text color={preset.muted}>6.7s</Text>
        </Text>
      </Box>
    </Box>
  )
}

/** The preset whose colors the options hold; none once one of them was changed by hand. */
const presetInUse = (options: PluginOptions, presets: Record<string, Preset>, isFollowing: boolean) =>
  isFollowing && presets[WALLPAPER] ? WALLPAPER : Object.keys(presets).find(name => {
    const { theme: _, ...colors } = presets[name]!
    return Object.entries(colors).every(([field, value]) => (options[field] ?? THEME_DEFAULTS[field as keyof Theme]) === value)
  })

/** Applies `preset` unless the settings changed outside the session, and says what happened. */
async function choose($: EngineInterface, options: PluginOptions, name: string, preset: Preset, writing: (isWriting: boolean) => void) {
  if (await catchUp($, options).catch(() => false)) {
    return `Settings changed outside this session, so nothing was written: reloading them first. Run /skin ${name} again once the reload is done.`
  }

  writing(true)
  try {
    // Before the colors: each one written reloads the mod.
    if (name === WALLPAPER) await $.store.set(FOLLOWED, JSON.stringify(preset))
    else await $.store.delete(FOLLOWED).catch(() => undefined)
    return await applyPreset($, name, preset)
  } finally {
    writing(false)
  }
}

/** Applies the wallpaper's colors again once they differ from the ones last applied, while `matugen` is the preset. */
async function followWallpaper($: EngineInterface, options: PluginOptions, writing: (isWriting: boolean) => void) {
  const applied = await $.store.get(FOLLOWED)
  if (typeof applied !== 'string') return

  const preset = await readMatugen($)
  if (preset && JSON.stringify(preset) !== applied) await choose($, options, WALLPAPER, preset, writing)
}

/**
 * `/skin`: opens a picker of the presets, or lists them where no pane can be drawn, and `/skin <name>` applies one. The command is registered at
 * the start of an interactive session; the matcher keeps this `session.start` apart from the
 * status panel's, as a module may hook an event only once without one. The same start begins
 * following the settings file (`./follow`), whether the status panel is on or not.
 *
 * Claude Code writes its settings back whole from what the session holds, so before `/skin`
 * changes any it makes sure the session is not behind the file: if it is, nothing is written,
 * the settings are reloaded, and the person runs `/skin` again.
 */
export const registerSkin = (on: On, options: PluginOptions) => {
  // While /skin writes, the follower waits: those writes reload the mod by themselves.
  let isApplying = false
  const writing = (isWriting: boolean) => {
    isApplying = isWriting
  }

  on('session.start', { isInteractive: true }, async ($, e, next) => {
    await $.command.register({ name: 'skin', description: "Switch quick-look's colors to a preset", argumentHint: '[preset]' })
    await startFollowing($, options, () => isApplying).catch(() => undefined)
    $.clock.every(WALLPAPER_MS, () => {
      if (!isApplying) void followWallpaper($, options, writing).catch(() => undefined)
    })
    return next(e)
  })

  on('command.run', { command: 'skin' }, async ($, e) => {
    const name = e.args.trim().toLowerCase()

    if (!name) {
      const inUse = presetInUse(options, await allPresets($), await isFollowingWallpaper($)) ?? 'default'
      await update($, previewing, () => inUse)
      const isPlaced = await $.ui
        .open({ id: PICKER, title: 'Skin', placement: 'full', focus: true, closeOnEscape: true })
        .then(opened => opened.isPlaced)
        .catch(() => false)

      return {
        text: isPlaced
          ? 'Arrows to move, Enter to apply, Esc to leave. /skin <name> applies one directly.'
          : `Presets:\n${presetList(await allPresets($))}\nRun /skin <name> to apply one.`,
      }
    }

    const presets = await allPresets($)
    const preset = presets[name]
    if (!preset) return { text: `No preset named "${name}". Presets:\n${presetList(presets)}` }

    return { text: await choose($, options, name, preset, writing) }
  })

  on('ui.focus', { requestId: PICKER }, async ($, e, next) => {
    const name = e.element?.replace(/^skin:/, '')
    if (name && (PRESETS[name] || name === WALLPAPER)) await update($, previewing, () => name)
    return next(e)
    // A sample that fails to follow must not stop the keys from moving.
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Pane', requestId: PICKER }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e) as Pick<Elements['terminal'], 'Box' | 'Text' | 'Button'>
    const shown = await read($, previewing)
    const presets = await allPresets($)
    const inUse = presetInUse(options, presets, await isFollowingWallpaper($))

    return (
      <Box flexDirection="column" paddingX={2} paddingY={1} gap={1}>
        <Text>Arrows to move, Enter to apply, Esc to leave.</Text>
        <Box flexDirection="row" gap={3}>
          <Box flexDirection="column" flexShrink={0}>
            {Object.entries(presets).map(([name, { theme }]) => (
              <Button
                key={`skin:${name}`}
                plain
                autoFocus={name === (inUse ?? 'default') || undefined}
                onPress={async () => {
                  // Closed first: each color written reloads the mod.
                  await $.ui.close({ id: PICKER }).catch(() => undefined)
                  $.ui.toast(await choose($, options, name, presets[name]!, writing))
                }}
              >
                <Text>{`${name === inUse ? '●' : ' '} ${name} (${theme})`}</Text>
              </Button>
            ))}
          </Box>
          {drawSample({ Box, Text }, shown, presets[shown] ?? presets.default!)}
        </Box>
      </Box>
    )
  })
}
