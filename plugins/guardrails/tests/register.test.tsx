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

// --- The dialog's heading ---------------------------------------------------

/** The boxes of the last heading drawn. */
let drawn: Record<string, unknown>[] = []

/** What is drawn over the dialog asking `question`, while the person has not answered. */
const heading = async ($: Engine, question: string, surface: 'terminal' | 'desktop' = 'terminal') => {
  const props = { tool: 'AskUserQuestion', questions: [{ question, header: 'Guardrails', options: [], multiSelect: false }] }
  const ui = await $.ui.mount({ plugin: 'guardrails', component: 'AskUserQuestion', requestId: 'ask', surface, props } as never)
  const texts = (await ui.findAll({ type: 'Text' })).map(({ text, props }) => ({ text, color: props.color }))
  const boxes = (await ui.findAll({ type: 'Box' })).map(({ props }) => props)
  await ui.unmount()
  drawn = boxes
  return texts
}

/** Runs `command`, and draws its dialog while it waits. */
const whileAsked = async ($: Engine, on: On, command: string, surface?: 'terminal' | 'desktop') => {
  let texts: { text: string; color: unknown }[] = []
  on('session.cwd', () => ({ value: '/home/me/app' }) as never)
  on('process.hookEnv', () => ({ value: { CLAUDE_PROJECT_DIR: '/home/me/app' } }) as never)
  on('env.get', () => ({ value: '/home/me' }))
  // The engine's own dialog lies beneath, and must be handed the question as it was asked.
  let handed = ''
  on('ui.render', { component: 'AskUserQuestion' }, ($, e, next) => {
    handed = (e.props.questions as { question: string }[])[0]!.question
    return next(e)
  })
  let question = ''
  on('tool.call', async (_, e) => {
    if (e.tool !== 'AskUserQuestion') return { result: 'ok' } as never
    question = (e as unknown as { questions: { question: string }[] }).questions[0]!.question
    texts = await heading($, question, surface)
    return { deny: 'dismissed' } as never
  })
  await call($, command)
  return { texts, question, handed }
}

test('the dialog has a red heading, over the whole question', async ($, on) => {
  const { texts, question, handed } = await whileAsked($, on, 'git push --force')
  expect(texts.find(({ text }) => text === 'DESTRUCTIVE COMMAND')?.color).toBe('error')
  expect(handed).toBe(question)
  expect(question).toMatch(/remote/)
  // Already the whole command: not said twice.
  expect(texts.some(({ text }) => text === 'git push --force')).toBe(false)
})

test('it stands apart, in line with the transcript, on the terminal\'s own background', async ($, on) => {
  await whileAsked($, on, 'git push --force')
  expect(drawn.some(box => box.marginTop === 1 && box.marginX === 2)).toBe(true)
  expect(drawn.some(box => box.paddingX === 2 && box.paddingY === 1)).toBe(true)
  expect(drawn.map(box => box.backgroundColor).filter(Boolean)).toEqual(['error'])
})

test('it shows what would run once the variables are filled in', async ($, on) => {
  const { texts } = await whileAsked($, on, 'D=/opt/x; ls; rm -rf "$D"')
  expect(texts.some(({ text }) => text === 'rm -rf /opt/x')).toBe(true)
})

test('it never grows past what the engine takes', async ($, on) => {
  const many = Array.from({ length: 9 }, (_, i) => `rm -rf /opt/${'x'.repeat(300)}${i}`).join('; ')
  const { texts } = await whileAsked($, on, many)
  // The bar, the title and three parts at most.
  expect(texts).toHaveLength(5)
  // At 40 columns: the margins, the bar and the padding leave 31 for the text; three rows are air.
  expect(texts.slice(1).reduce((rows, { text }) => rows + Math.ceil(text.length / 31), 3)).toBeLessThanOrEqual(12)
})

test('other surfaces, and any other question, keep the engine\'s drawing alone', async ($, on) => {
  expect((await whileAsked($, on, 'git push --force', 'desktop')).texts).toHaveLength(0)
  expect(await heading($, 'Which color?')).toHaveLength(0)
})
