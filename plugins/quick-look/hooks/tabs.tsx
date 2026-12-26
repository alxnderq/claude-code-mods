import { atom, read, update } from 'claude-code'
import type { Elements, EngineInterface } from 'claude-code'
import type { PanelTab } from '../types'

/**
 * The status panel's tabs: Panel (the cards), Prompts (what the person sent), Files (what Claude changed), Git (the repository at a glance), Summary (the
 * session summary) and Docs (the project's reference documents). The tab shown is kept in `$.state`, so a press or `/panel <tab>` redraws the
 * panel. A tab's letter presses it while the panel holds the keys (ctrl+x tab, or a click), the
 * engine's rule for a Button's `hotkey`.
 */
export const TABS: readonly { id: PanelTab; label: string; hotkey: string }[] = [
  { id: 'panel', label: 'Panel', hotkey: 'p' },
  { id: 'prompts', label: 'Prompts', hotkey: 'r' },
  { id: 'files', label: 'Files', hotkey: 'f' },
  { id: 'git', label: 'Git', hotkey: 'g' },
  { id: 'summary', label: 'Summary', hotkey: 's' },
  { id: 'docs', label: 'Docs', hotkey: 'd' },
]

const shown = atom({ plugin: 'quick-look', key: 'tab' } as const, 'panel' as PanelTab)

/** The tab `/panel` names (any case, spaces around ignored), null for none of them. */
export const tabNamed = (name: string): PanelTab | null => {
  const wanted = name.trim().toLowerCase()

  return TABS.find(tab => tab.id === wanted)?.id ?? null
}

/** The tab the panel shows. */
export async function shownTab($: EngineInterface): Promise<PanelTab> {
  return read($, shown)
}

/** Shows `tab`; the panel redraws. */
export async function showTab($: EngineInterface, tab: PanelTab): Promise<void> {
  await update($, shown, () => tab)
}

export type TabBarUi = Pick<Elements['terminal'], 'Box' | 'Button' | 'Text'>

/** Where the first label starts: over the cards' text. */
const TAB_START = 2

/** Columns between two tabs in a body of `width`: fewer where they would not fit. */
const tabGap = (width: number) => {
  const labels = TABS.reduce((sum, tab) => sum + tab.label.length, 0)

  return [3, 2].find(gap => TAB_START + labels + gap * (TABS.length - 1) <= width) ?? 1
}

/** The line under the tabs, `width` columns: what is before the shown tab, under it, and after it. */
export const tabLine = (current: PanelTab, width: number): [string, string, string] => {
  const at = TABS.findIndex(tab => tab.id === current)
  const before = TABS.slice(0, at).reduce((sum, tab) => sum + tab.label.length + tabGap(width), TAB_START)
  const under = TABS[at]!.label.length

  return ['─'.repeat(before), '━'.repeat(under), '─'.repeat(Math.max(0, width - before - under))]
}

/**
 * How the bar is drawn: `color` for the shown tab and the line under it, `idleColor` for the other
 * tabs, `lineColor` for the rest of the line. While the panel holds the keys each tab's letter is
 * underlined: only then it works.
 */
export type TabBarLook = { isFocused: boolean; width: number; color: string; idleColor: string; lineColor: string }

type OnShow = (tab: PanelTab) => Promise<void>

/** The tab bar: a plain Button per tab, over a line. `onShow` runs once a pressed tab is shown. */
export function drawTabBar({ Box, Button, Text }: TabBarUi, $: EngineInterface, current: PanelTab, onShow: OnShow, look: TabBarLook) {
  const [before, under, after] = tabLine(current, look.width)

  return (
    <Box flexDirection="column">
      <Box flexDirection="row" gap={tabGap(look.width)} paddingLeft={TAB_START}>
        {TABS.map(tab => {
          const letter = tab.label.toLowerCase().indexOf(tab.hotkey)

          return (
            <Button
              key={`tab:${tab.id}`}
              label={tab.label}
              plain
              onPress={async () => {
                await showTab($, tab.id)
                await onShow(tab.id)
              }}
            >
              <Text bold={tab.id === current} color={tab.id === current ? look.color : look.idleColor}>
                {tab.label.slice(0, letter)}
                <Text underline={look.isFocused}>{tab.label[letter]}</Text>
                {tab.label.slice(letter + 1)}
              </Text>
            </Button>
          )
        })}
      </Box>
      <Text color={look.lineColor}>
        {before}
        <Text color={look.color}>{under}</Text>
        {after}
      </Text>
    </Box>
  )
}

/**
 * The tabs' letters. The engine writes a Button's `hotkey` before its label, so the tabs carry none
 * and these Buttons, in a Box with no height, hear them. They come last in the panel, for the
 * Tab key to reach what shows before them.
 */
export function drawTabKeys({ Box, Button }: TabBarUi, $: EngineInterface, onShow: OnShow) {
  return (
    <Box flexDirection="row" height={0} overflow="hidden">
      {TABS.map(tab => (
        <Button
          key={`key:${tab.id}`}
          label={tab.label}
          hotkey={tab.hotkey}
          plain
          onPress={async () => {
            await showTab($, tab.id)
            await onShow(tab.id)
          }}
        />
      ))}
    </Box>
  )
}
