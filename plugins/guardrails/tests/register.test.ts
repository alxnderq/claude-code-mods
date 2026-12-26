import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

/** The session beneath: what ran, and a person who gives `answer` to the dialog (null dismisses it). */
const world = (on: On, answer: string | null, isBroken = false) => {
  const ran: string[] = []
  const asked: string[] = []
  on('session.cwd', () => (isBroken ? { deny: 'no session' } : { value: '/home/me/app' }) as never)
  on('process.hookEnv', () => ({ value: { CLAUDE_PROJECT_DIR: '/home/me/app' } }) as never)
  on('env.get', () => ({ value: '/home/me' }))
  on('tool.call', ($, e) => {
    if (e.tool === 'AskUserQuestion') {
      const { questions } = e as unknown as { questions: { question: string }[] }
      const { question } = questions[0]!
      asked.push(question)
      return (answer === null ? { deny: 'dismissed' } : { result: { questions, answers: { [question]: answer } } }) as never
    }
    ran.push((e as unknown as { command: string }).command)
    return { result: 'ok' } as never
  })
  return { ran, asked }
}

const call = ($: Engine, command: string, tool = 'Bash') => $.tool.call({ tool, command, description: 'x' } as never) as Promise<{ deny?: string }>

test('a harmless command runs with nobody asked', async ($, on) => {
  const { ran, asked } = world(on, null)
  expect((await call($, 'rm -rf dist')).deny).toBeUndefined()
  expect(ran).toEqual(['rm -rf dist'])
  expect(asked).toEqual([])
})

test('a risky one says what it does and shows the command, and runs once approved', async ($, on) => {
  const { ran, asked } = world(on, 'Run it once')
  expect((await call($, 'git reset --hard')).deny).toBeUndefined()
  expect(asked[0]).toMatch(/uncommitted/)
  expect(asked[0]).toMatch(/git reset --hard/)
  expect(ran).toEqual(['git reset --hard'])
  // The approval was for that one call.
  await call($, 'git reset --hard')
  expect(asked).toHaveLength(2)
})

test('blocked or dismissed, it does not run and Claude is told not to go around', async ($, on) => {
  const { ran } = world(on, 'Block it')
  expect((await call($, 'git push --force')).deny).toMatch(/another way/)
  expect(ran).toEqual([])
})

test('with the dialog dismissed, or nobody to ask, it does not run', async ($, on) => {
  const { ran } = world(on, null)
  expect((await call($, 'git push --force')).deny).toMatch(/not approved/)
  expect(ran).toEqual([])
})

test('words typed in place of a choice block it and reach Claude', async ($, on) => {
  const { ran } = world(on, 'push to a new branch')
  expect((await call($, 'git push --force')).deny).toMatch(/push to a new branch/)
  expect(ran).toEqual([])
})

test('a watched command is held to the same rules', async ($, on) => {
  const { ran, asked } = world(on, 'Block it')
  await call($, 'rm -rf ~', 'Monitor')
  expect(asked).toHaveLength(1)
  expect(ran).toEqual([])
})

test('a guard that fails refuses the command', async ($, on) => {
  const { ran } = world(on, 'Run it once', true)
  expect((await call($, 'rm -rf dist')).deny).toMatch(/guardrails/)
  expect(ran).toEqual([])
})

test('of a long command, the part at risk is shown wherever it stands', async ($, on) => {
  const { asked } = world(on, 'Block it')
  await call($, `echo ${'x'.repeat(5000)}\ngit push --force origin main`)
  expect(asked[0]).toMatch(/git push --force origin main/)
  expect(asked[0]).toMatch(/first 600 of 50\d\d characters/)
  expect(asked[0]!.length).toBeLessThan(1200)
})
