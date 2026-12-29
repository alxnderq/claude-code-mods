import type { EngineInterface } from 'claude-code'
import type { Section, Span } from './statusline'
import type { Theme } from '../look/theme'

/** The INTEGRATIONS card: the session's MCP servers and how each one's connection stands. */
type Server = { name: string; scope: string; state: 'connected' | 'pending' | 'failed' | 'needs-auth' | 'disabled' }

const SHOWN = 6
/** In the order they are listed: what needs the person first. */
const STATES = ['failed', 'needs-auth', 'pending', 'connected'] as const
const WORDS = { failed: 'failed', 'needs-auth': 'needs sign-in', pending: 'connecting' }

/** The card's rows and its count of connected servers; a disabled server is left out. */
export const integrationRows = (servers: readonly Server[], theme: Theme): { note: string; rows: Span[][] } => {
  const colors = { failed: theme.error, 'needs-auth': 'warning', pending: theme.muted, connected: 'success' }
  const listed = STATES.flatMap(state => servers.filter(server => server.state === state).map(({ name }) => ({ name, state })))
  // A server that is well says nothing: the count covers it, and the card stays a line.
  const troubled = listed.filter(({ state }) => state !== 'connected')
  const connected = listed.length - troubled.length

  return {
    note: `${connected} of ${listed.length}`,
    rows: [
      ...troubled.slice(0, SHOWN).map(({ name, state }) => [
        { text: '● ', color: colors[state] },
        { text: name },
        { text: ` · ${WORDS[state as keyof typeof WORDS]}`, color: theme.muted },
      ]),
      ...(troubled.length > SHOWN ? [[{ text: `… ${troubled.length - SHOWN} more`, color: theme.muted }]] : []),
    ],
  }
}

/** Reading the engine's value while drawing draws the panel again when a connection changes. */
export async function integrationsSection($: EngineInterface, theme: Theme): Promise<Section | null> {
  const { value } = await $.state.get({ plugin: 'engine', key: 'servers' })
  if (!value?.some(server => server.state !== 'disabled')) return null

  return { heading: 'INTEGRATIONS', ...integrationRows(value, theme) }
}
