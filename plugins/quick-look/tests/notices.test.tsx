import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import { THEME_DEFAULTS as D } from '../hooks/look/theme'

/** What the session stores for a notice saying `text`. */
const stored = async ($: Engine, session: ReturnType<typeof mock.session>, text: string) => {
  await $.session.append({ message: { type: 'system', content: [{ type: 'text', text }] }, door: 'notice', origin: { kind: 'engine' }, uuid: 'u1' } as never)
  const block = session.appended().at(-1)!.message.content[0]!
  return block.type === 'text' ? block.text : ''
}

const CASES = [
  [
    "Cross-session message held by the receiving session (recipient: @Other-one). Claude in that session hasn't seen it.",
    '‖ Held by Other-one: approve it in that session.',
  ],
  [
    'Cross-session message released after approval (recipient: @Other-one). It was approved and released to that session.',
    '✓ Approved and released to Other-one.',
  ],
  [
    "Cross-session message denied (recipient: @Other-one). The recipient's user declined it; it was not delivered.",
    '✗ Declined by Other-one: not delivered.',
  ],
  [
    'Held peer message — from uds:/run/x.sock [verified pid 1] (peer claims name: My session); preview: «Hello there» …[2 lines] — not delivered to Claude (1 held).',
    '‖ Held message from a peer claiming to be My session: «Hello there». Review it below.',
  ],
  ["Released 1 held cross-session message to Claude's queue (you approved it).", '✓ Released 1 held message to Claude (you approved it).'],
  ['Mods: Auto-enabled for this session.', 'Mods: Auto-enabled for this session.'],
] as const

test('the cross-session notices are said in one short line, any other as it came', async ($, on) => {
  const session = mock.session(on)
  for (const [long, short] of CASES) expect(await stored($, session, long)).toBe(short)
})

test("another session's message is drawn in a block around the engine's line", async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  for (const kind of ['peer', 'peer-send-message']) {
    const ui = await $.ui.mount({
      plugin: 'quick-look',
      component: 'UserMessage',
      requestId: 'm1',
      surface: 'terminal',
      props: { text: 'hello', origin: { kind }, isExpanded: false },
    } as unknown as Parameters<Engine['ui']['mount']>[0])
    const boxes = await ui.findAll({ type: 'Box' })

    expect(await ui.find({ type: 'Text', text: 'engine' })).toBeDefined()
    expect(boxes.find(box => box.props.width === 1)?.props.backgroundColor).toBe(D.toolBar)
    expect(boxes.find(box => box.props.paddingRight === 2)?.props.backgroundColor).toBe(D.surface)
    await ui.unmount()
  }
})
