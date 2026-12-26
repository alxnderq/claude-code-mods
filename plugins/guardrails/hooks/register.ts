import type { EngineInterface, Register } from 'claude-code'
import { findRisks, type Place } from './rules'

const BLOCK = 'Block it'
const RUN = 'Run it once'

/** The most of a command the dialog shows. */
const SHOWN = 600

const placeOf = async ($: EngineInterface): Promise<Place> => {
  const [cwd, hookEnv, home, tmp] = await Promise.all([$.session.cwd(), $.process.hookEnv(), $.env.get('HOME'), $.env.get('TMPDIR')])
  const project = hookEnv.CLAUDE_PROJECT_DIR || cwd

  return { cwd, project, env: { CLAUDE_PROJECT_DIR: project, ...(home ? { HOME: home } : {}), ...(tmp ? { TMPDIR: tmp } : {}) } }
}

/** Why a command does not run, for Claude to read. */
const refusal = (risks: string[], answer: string | null) => {
  const said = answer === null ? 'It was not approved (dismissed, or nobody to ask).' : answer === BLOCK ? 'The person blocked it.' : `The person answered: ${answer}`

  return `guardrails: this command would ${risks.join('; ')}. ${said} Do not reach the same result another way: say what was blocked and let the person decide.`
}

export const register: Register = on => {
  // Every tool that takes a shell command. A failure of the guard itself refuses the command.
  on('tool.call', { tool: /^(?:Bash|Monitor)$/ }, async ($, e, next) => {
    const { command } = e as { command?: unknown }
    if (typeof command !== 'string') return next(e)

    const risks = findRisks(command, await placeOf($))
    if (!risks.length) return next(e)

    const shown = command.length > SHOWN ? `${command.slice(0, SHOWN)}…` : command
    const answer = await $.ui
      .ask(`This command would ${risks.join('; ')}.\n\n${shown}\n\nRun it?`, { header: 'Guardrails', options: [BLOCK, RUN] })
      .catch(() => null)

    return answer === RUN ? next(e) : { deny: refusal(risks, answer) }
  }).catch(($, e, next) => (next.called ? next(e) : { deny: 'guardrails: its check failed, so the command did not run.' }))
}
