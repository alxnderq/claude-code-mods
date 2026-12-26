import { copyScope, readScript, UNKNOWN, type Command, type Scope } from './shell'

/** Where a command would run. `env` holds the variables whose value is known. */
export type Place = { cwd: string; project: string; env: Record<string, string> }

const KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{', 'time', 'coproc'])
/** The words that start and end a block; `for`, `select` and `case` are read with their own words. */
const OPENS = new Set(['if', 'while', 'until'])
const CLOSES = new Set(['fi', 'done', 'esac'])
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh'])
/** Commands that run the command named in their own words. */
const WRAPPERS = new Set(['sudo', 'doas', 'env', 'command', 'builtin', 'exec', 'nohup', 'nice', 'ionice', 'setsid', 'timeout', 'stdbuf', 'xargs', 'find', 'watch'])
const DECLARES = new Set(['export', 'local', 'declare', 'readonly', 'typeset'])
/** `find` tests that pick some of what a folder holds; without one it takes all of it. */
const PICKS = /^-(?:i?name|i?path|i?wholename|i?regex|empty|size|perm|user|group|newer\w*|[acm](?:time|min))$/
/** The `find` actions that run the words after them, up to `;` or `+`. */
const RUNS = /^-(?:exec|ok)(?:dir)?$/
/** Options whose value is a person's name, never a command's. */
const NAMES_A_USER = new Set(['-u', '-g', '-U', '--user', '--group'])
/** Git's own options that take the next word as their value. */
const GIT_VALUES = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path'])

const ASSIGNMENT = /^([A-Za-z_]\w*)(\+?)=(.*)$/s
const DISK = /^\/dev\/(?:\0|sd|hd|vd|xvd|nvme|mmcblk|disk|mapper|dm-|md)/

const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1)

const isKnown = (name: string) =>
  ['rm', 'git', 'dd', 'wipefs', 'eval'].includes(name) || name.startsWith('mkfs') || SHELLS.has(name) || WRAPPERS.has(name)

/** An absolute path without `.`, `..` or doubled slashes. Links are not followed. */
const normalize = (path: string): string => {
  const parts: string[] = []
  for (const part of path.split('/')) {
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  }
  return `/${parts.join('/')}`
}

const resolve = (cwd: string, path: string) => (path.startsWith('/') ? normalize(path) : cwd.startsWith('/') ? normalize(`${cwd}/${path}`) : UNKNOWN)

/** The part of `path` under `root`; empty for the root itself or all it holds (`*`), null outside it. */
const under = (root: string, path: string): string | null => {
  if (path === root) return ''
  if (!path.startsWith(root === '/' ? root : `${root}/`)) return null

  const rest = path.slice(root === '/' ? 1 : root.length + 1)
  return /^[*.?]+$/.test(rest) ? '' : rest
}

/** What is wrong with deleting `target` and all it holds; null when it is the project's or temporary. */
const deleteRisk = (target: string, { cwd }: Scope, { project, env }: Place): string | null => {
  const at = target.indexOf(UNKNOWN)
  // With an unknown part, what is known before it decides: `dist/$name` stays in `dist`.
  const known = at < 0 ? target : target.slice(0, target.lastIndexOf('/', at) + 1)
  const path = at >= 0 && (!known || target.slice(at).includes('..')) ? UNKNOWN : resolve(cwd, known)
  if (path.includes(UNKNOWN)) return 'delete a folder, and guardrails cannot tell which one'

  const inProject = under(normalize(project), path)
  if (inProject === '') return 'delete the whole project'
  if (/^\.git(?:$|[/*])/.test(inProject ?? '')) return "delete the project's git history"
  if (inProject) return null
  const folder = path.replace(/(?:\/[^/]*[*?[][^/]*)+$/, '')
  const holdsProject = normalize(project).startsWith(`${folder}/`)
  if (!holdsProject && ['/tmp', '/var/tmp', env.TMPDIR].some(root => root && under(normalize(root), path))) return null

  return `delete a folder outside the project: ${path}`
}

const hasShort = (word: string, letters: RegExp) => /^-[A-Za-z]+$/.test(word) && letters.test(word)

const gitRisk = (words: string[]): string | null => {
  let i = 1
  while (words[i]?.startsWith('-')) i += GIT_VALUES.has(words[i]!) ? 2 : 1
  const args = words.slice(i + 1)
  const has = (letters: RegExp, ...names: string[]) => args.some(arg => names.includes(arg.replace(/=.*$/s, '')) || hasShort(arg, letters))

  switch (words[i]) {
    case 'push':
      if (has(/n/, '--dry-run')) return null
      return has(/^-[^o]*[fd]/, '--force', '--force-with-lease', '--mirror', '--delete', '--prune') || args.some(arg => /^[+:]./.test(arg))
        ? 'overwrite or delete commits or branches on the remote'
        : null
    case 'reset':
      return args.includes('--hard') ? 'discard every uncommitted change (git reset --hard)' : null
    case 'clean':
      return has(/f/, '--force') && !has(/n/, '--dry-run') ? 'delete untracked files, which git cannot bring back' : null
    default:
      return null
  }
}

/** The text xargs replaces with what it reads (`-I{}`, `-I %`, `-i`, `--replace`); empty when it adds it at the end. */
const placeholderOf = (options: string[]): string => {
  for (const [i, option] of options.entries()) {
    const [, given] = /^(?:-I|-i|--replace=?)(.*)$/s.exec(option) ?? []
    if (given !== undefined) return given || (option === '-I' ? (options[i + 1] ?? '') : '{}')
  }
  return ''
}

/** Whether a `find` takes only what its tests name: each side of an `-o` must name something, not just spare it. */
const picksSome = (args: string[]): boolean => {
  let picks = false
  let isNegated = false
  // How many parentheses deep inside a negated one.
  let depth = 0
  for (const [i, arg] of args.entries()) {
    if (arg === '!' || arg === '-not') {
      isNegated = !isNegated
      continue
    }
    if (arg === '(') depth += isNegated || depth ? 1 : 0
    else if (arg === ')') depth -= depth ? 1 : 0
    else if ((arg === '-o' || arg === '-or') && !depth) {
      if (!picks) return false
      picks = false
    } else if (PICKS.test(arg) && !isNegated && !depth && !/^\*+$/.test(args[i + 1] ?? '')) picks = true
    isNegated = false
  }
  return picks
}

/**
 * A block that may not run (`if`, a loop, `case`): what each branch starts from, and all the values given
 * inside. An `if` starts at its first `then`: its condition always runs.
 */
type Block = { before: Scope; hasThen: boolean; given: Map<string, Set<string>>; folders: Set<string> }

/** Something a script could destroy, and the command that would, with its variables filled in. */
export type Risk = { risk: string; command: string }

/** What `script` could destroy, each thing said once, in the order it would run. Empty: nothing found. */
export const findRisks = (script: string, place: Place): Risk[] => {
  const risks = new Map<string, string>()
  const blocks: Block[] = []

  const openBlock = (scope: Scope) => blocks.push({ before: copyScope(scope), hasThen: false, given: new Map(), folders: new Set([scope.cwd]) })
  /** Past a condition, whose effects every later branch keeps. A `cd` in it may be what failed. */
  const enterThen = (scope: Scope) => {
    const block = blocks.at(-1)
    if (!block) return
    const hasMoved = block.before.cwd !== scope.cwd
    if (!block.hasThen) Object.assign(block, { hasThen: true, given: new Map(), folders: new Set([scope.cwd]) })
    block.before = { ...copyScope(scope), cwd: hasMoved ? UNKNOWN : scope.cwd }
  }
  const nextBranch = (scope: Scope) => {
    const block = blocks.at(-1)
    if (!block) return
    block.folders.add(scope.cwd)
    Object.assign(scope, copyScope(block.before))
  }
  /** After a block, what it may have changed is no longer known. */
  const closeBlock = (scope: Scope) => {
    const block = blocks.pop()
    if (!block) return
    for (const [name, values] of block.given) {
      const value = values.size === 1 ? [...values][0]! : UNKNOWN
      scope.vars[name] = value
      blocks.at(-1)?.given.get(name)?.add(value)
    }
    if (block.folders.add(scope.cwd).size > 1) scope.cwd = UNKNOWN
  }
  const setVar = (scope: Scope, name: string, value: string, isMaybe = false) => {
    const old = scope.vars[name]
    const now = isMaybe && old !== undefined && old !== value ? UNKNOWN : value
    for (const { before, given } of blocks) {
      const values = given.get(name) ?? new Set([before.vars[name] ?? UNKNOWN])
      given.set(name, values.add(now))
    }
    scope.vars[name] = now
  }

  const visit = ({ words, files, body, isMaybe }: Command, scope: Scope): void => {
    const add = (risk: string | null) => {
      if (risk && !risks.has(risk)) risks.set(risk, [...words, ...files.map(file => `> ${file}`)].join(' ').replaceAll(UNKNOWN, '<unknown>'))
    }
    if (files.some(file => DISK.test(file))) add('write over a disk')

    let rest = words
    while (rest[0] !== undefined && (KEYWORDS.has(rest[0]) || rest[0] === 'function')) {
      if (OPENS.has(rest[0])) openBlock(scope)
      if (rest[0] === 'then') enterThen(scope)
      if (rest[0] === 'else' || rest[0] === 'elif') nextBranch(scope)
      rest = rest.slice(rest[0] === 'function' ? 2 : 1)
    }
    if (rest[0] === ';;') return nextBranch(scope)
    if (CLOSES.has(rest[0] ?? '')) return closeBlock(scope)
    const assigned = rest.findIndex(word => !ASSIGNMENT.test(word))
    const assign = (list: string[]) => {
      for (const word of list) {
        const [, name, added, value = ''] = ASSIGNMENT.exec(word) ?? []
        if (name) setVar(scope, name, added ? UNKNOWN : value, isMaybe)
      }
    }
    if (assigned < 0) return assign(rest)
    rest = rest.slice(assigned)

    const name = baseName(rest[0]!)
    const args = rest.slice(1)

    if (WRAPPERS.has(name)) {
      if (name === 'find') {
        const from = args.findIndex(arg => !/^-(?:[HLP]|O\d*)$/.test(arg))
        const paths = from < 0 ? [] : args.slice(from)
        const end = paths.findIndex(arg => /^[-(!]/.test(arg))
        const roots = end < 0 ? paths : paths.slice(0, end)
        const found = (roots.length ? roots : ['.']).map(root => (picksSome(paths) ? `${root}/{}` : root))
        if (args.includes('-delete')) found.forEach(path => add(deleteRisk(path, scope, place)))
        args.forEach((arg, i) => {
          if (!RUNS.test(arg)) return
          const run = args.slice(i + 1)
          const stop = run.findIndex(word => word === ';' || word === '+')
          const inner = stop < 0 ? run : run.slice(0, stop)
          for (const path of found) visit({ words: inner.map(word => word.replaceAll('{}', path)), files: [], body }, copyScope(scope))
        })
        return
      }
      // `watch 'git push'` runs its words as a script.
      const isNamed = (arg: string) => isKnown(baseName(name === 'watch' ? arg.trim().split(/\s/)[0]! : arg))
      const at = args.findIndex((arg, i) => isNamed(arg) && !NAMES_A_USER.has(args[i - 1] ?? ''))
      if (at >= 0 && name === 'watch') return readScript(args.slice(at).join(' '), copyScope(scope), visit)
      if (at < 0) return
      const inner = args.slice(at)
      if (name !== 'xargs') return visit({ words: inner, files: [], body }, scope)

      // What xargs reads is unknown: it goes where its placeholder stands, or at the end.
      const mark = placeholderOf(args.slice(0, at))
      return visit({ words: mark ? inner.map(word => word.replaceAll(mark, UNKNOWN)) : [...inner, UNKNOWN], files: [], body }, scope)
    }
    if (SHELLS.has(name)) {
      const flag = args.findIndex(arg => hasShort(arg, /c/))
      const inline = flag < 0 ? undefined : args.slice(flag + 1).find(arg => !arg.startsWith('-'))
      return readScript(inline ?? body, copyScope(scope), visit)
    }
    if (name === 'eval') return readScript(args.join(' '), scope, visit)
    if (DECLARES.has(name)) return assign(args)
    if (name === 'for' || name === 'select' || name === 'read' || name === 'mapfile' || name === 'readarray') {
      if (name === 'for' || name === 'select') openBlock(scope)
      for (const arg of name === 'for' || name === 'select' ? args.slice(0, 1) : args) if (/^\w+$/.test(arg)) setVar(scope, arg, UNKNOWN)
      return
    }
    if (name === 'case') return void openBlock(scope)
    if (name === 'cd' || name === 'pushd') {
      if (name === 'pushd') scope.stack.push(scope.cwd)
      const to = args.find(arg => !/^-./.test(arg)) ?? scope.vars.HOME ?? UNKNOWN
      scope.cwd = to === '-' || to.includes(UNKNOWN) ? UNKNOWN : resolve(scope.cwd, to)
      return
    }
    if (name === 'popd') {
      scope.cwd = scope.stack.pop() ?? UNKNOWN
      return
    }
    if (name === 'rm') {
      const end = args.indexOf('--')
      const options = (end < 0 ? args : args.slice(0, end)).filter(arg => arg.startsWith('-'))
      if (!options.some(arg => /^--r/.test(arg) || hasShort(arg, /r/i))) return
      const targets = args.filter((arg, i) => i !== end && (!arg.startsWith('-') || (end >= 0 && i > end)))
      return targets.forEach(target => add(deleteRisk(target, scope, place)))
    }
    if (name === 'git') return void add(gitRisk(rest))
    const erases =
      (name.startsWith('mkfs') && args.some(arg => !arg.startsWith('-'))) ||
      (name === 'wipefs' && args.some(arg => arg === '--all' || arg === '--offset' || hasShort(arg, /[ao]/))) ||
      (name === 'dd' && args.some(arg => arg.startsWith('of=') && DISK.test(arg.slice(3))))
    if (erases) add('write over a disk')
  }

  readScript(script, { cwd: place.cwd, vars: { ...place.env }, stack: [] }, visit)
  return [...risks].map(([risk, command]) => ({ risk, command }))
}
