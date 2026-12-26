import type { EngineInterface, Register } from 'claude-code'
import { findRisks, type Place, type Risk } from './rules'

const BLOCK = 'Block it'
const RUN = 'Run it once'

/** The most characters the dialog shows of a command, and of each part of it that is at risk. */
const SHOWN = 600
const SHOWN_PART = 160

const cut = (text: string, most: number) => (text.length > most ? `${text.slice(0, most)}…` : text)

/** What the person is asked. A command too long to show whole is preceded by the parts at risk. */
const questionOf = (risks: Risk[], command: string) => {
  const would = `This command would ${risks.map(({ risk }) => risk).join('; ')}.`
  if (command.length <= SHOWN) return `${would}\n\n${command}\n\nRun it?`

  const parts = risks.map(risk => cut(risk.command, SHOWN_PART)).join('\n')
  return `${would}\n\n${parts}\n\nThe first ${SHOWN} of ${command.length} characters:\n${cut(command, SHOWN)}\n\nRun all of it?`
}

const placeOf = async ($: EngineInterface): Promise<Place> => {
  const [cwd, hookEnv, home, tmp] = await Promise.all([$.session.cwd(), $.process.hookEnv(), $.env.get('HOME'), $.env.get('TMPDIR')])
  const project = hookEnv.CLAUDE_PROJECT_DIR || cwd

  return { cwd, project, env: { CLAUDE_PROJECT_DIR: project, ...(home ? { HOME: home } : {}), ...(tmp ? { TMPDIR: tmp } : {}) } }
}

/** Why a command does not run, for Claude to read. */
const refusal = (risks: Risk[], answer: string | null) => {
  const said = answer === null ? 'It was not approved (dismissed, or nobody to ask).' : answer === BLOCK ? 'The person blocked it.' : `The person answered: ${answer}`

  return `guardrails: this command would ${risks.map(({ risk }) => risk).join('; ')}. ${said} Do not reach the same result another way: say what was blocked and let the person decide.`
}

/** The parts at risk the heading shows, and the most characters of each: the engine takes 12 rows of 40 columns. */
const HEADED = 3
const HEADED_PART = 70

export const register: Register = on => {
  // The questions waiting for an answer, with the parts at risk as they would run.
  const waiting = new Map<string, string[]>()

  // Every tool that takes a shell command. A failure of the guard itself refuses the command.
  on('tool.call', { tool: /^(?:Bash|Monitor)$/ }, async ($, e, next) => {
    const { command } = e as { command?: unknown }
    if (typeof command !== 'string') return next(e)

    const risks = findRisks(command, await placeOf($))
    if (!risks.length) return next(e)

    const question = questionOf(risks, command)
    waiting.set(question, risks.map(risk => risk.command).filter(part => part !== command.trim()))
    const answer = await $.ui
      .ask(question, { header: 'Guardrails', options: [BLOCK, RUN] })
      .catch(() => null)
      .finally(() => waiting.delete(question))

    return answer === RUN ? next(e) : { deny: refusal(risks, answer) }
  }).catch(($, e, next) => (next.called ? next(e) : { deny: 'guardrails: its check failed, so the command did not run.' }))

  // A red heading over that dialog; the engine lets a mod change nothing else of it. The question keeps
  // every word: were this drawing refused, the person would still read what the command does.
  on('ui.render', { component: 'AskUserQuestion' }, async ($, e, next) => {
    const [asked] = e.props.questions as { question?: string }[]
    const parts = waiting.get(asked?.question ?? '')
    if (e.surface !== 'terminal' || !parts) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        <Box flexDirection="row" alignItems="stretch">
          <Box backgroundColor="error">
            <Text> </Text>
          </Box>
          <Box flexDirection="column" flexGrow={1} flexShrink={1} backgroundColor="userMessageBackground" paddingX={1}>
            <Text bold color="error">
              DESTRUCTIVE COMMAND
            </Text>
            {parts.slice(0, HEADED).map((part, i) => (
              <Text key={`part:${i}`}>{cut(part.replace(/\s+/g, ' '), HEADED_PART)}</Text>
            ))}
          </Box>
        </Box>
        {await next(e)}
      </Box>
    )
  })
}
