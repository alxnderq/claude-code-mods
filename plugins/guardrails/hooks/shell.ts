/**
 * A reader of shell scripts, just deep enough to see which commands one runs and with which words:
 * quotes, variables with a known value, substitutions, heredocs, redirections and subshells. It runs
 * nothing. What it cannot know (an unset variable, a command's output) becomes UNKNOWN in the word.
 */

export const UNKNOWN = '\0'

/** The directory and the variables at a point of the script; a subshell gets a copy. */
export type Scope = { cwd: string; vars: Record<string, string>; stack: string[] }

/**
 * One command as the shell would run it. `files` are those it writes through a redirection, `body` its
 * heredocs. `isMaybe`: it follows `&&` or `||`, so it may not run. A `;;` comes as a command of its own.
 */
export type Command = { words: string[]; files: string[]; body: string; isMaybe?: boolean }

export type Visit = (command: Command, scope: Scope) => void

export const copyScope = ({ cwd, vars, stack }: Scope): Scope => ({ cwd, vars: { ...vars }, stack: [...stack] })

/** Unquoted braces and commas, marked while a word is read so a quoted one stays plain text. */
const OPEN = '\x01'
const COMMA = '\x02'
const CLOSE = '\x03'
const BRACES = new RegExp(`${OPEN}([^${OPEN}${CLOSE}]*${COMMA}[^${OPEN}${CLOSE}]*)${CLOSE}`)
const LITERAL: Record<string, string> = { [OPEN]: '{', [COMMA]: ',', [CLOSE]: '}' }

/** `a{b,c}` is `ab` and `ac`. */
const expandBraces = (word: string): string[] => {
  const match = word.includes(CLOSE) ? BRACES.exec(word) : null
  if (!match) return [word.replace(/[\x01-\x03]/g, mark => LITERAL[mark]!)]

  const before = word.slice(0, match.index)
  const after = word.slice(match.index + match[0].length)
  return match[1]!.split(COMMA).flatMap(choice => expandBraces(before + choice + after))
}

const HEREDOC = /^<<(-?)[ \t]*(?:(['"\\])?([\w.-]+)['"]?)/

/** Where a heredoc's body, starting at `from`, ends, and where the text goes on after its delimiter. */
const heredocEnd = (text: string, from: number, delimiter: string, hasTabs: boolean): { end: number; after: number } => {
  for (let at = from; at < text.length; ) {
    const next = text.indexOf('\n', at)
    const line = text.slice(at, next < 0 ? undefined : next)
    if ((hasTabs ? line.replace(/^\t+/, '') : line) === delimiter) return { end: at, after: next < 0 ? text.length : next + 1 }
    if (next < 0) break
    at = next + 1
  }
  return { end: text.length, after: text.length }
}

/** Where the arithmetic opened just before `from` closes (`))`), on the same line; -1 when it is none. */
const arithmeticEnd = (text: string, from: number): number => {
  const end = text.indexOf('))', from)
  return end < 0 || text.slice(from, end).includes('\n') ? -1 : end + 2
}

/** Where the `$'…'` opened just before `from` closes: unlike in plain quotes, a backslash escapes there. */
const closingAnsiQuote = (text: string, from: number): number => {
  for (let i = from; i < text.length; i++) {
    if (text[i] === '\\') i++
    else if (text[i] === "'") return i
  }
  return text.length
}

/** Where the double quote opened just before `from` closes. */
const closingQuote = (text: string, from: number): number => {
  for (let i = from; i < text.length; i++) {
    if (text[i] === '\\') i++
    else if (text[i] === '"') return i
    else if (text.startsWith('$(', i)) i = closingParen(text, i + 2)
  }
  return text.length
}

/** Where the parenthesis opened just before `from` closes; the end of the text when it never does. */
const closingParen = (text: string, from: number): number => {
  const heredocs: { delimiter: string; hasTabs: boolean }[] = []
  let depth = 1
  for (let i = from; i < text.length; i++) {
    const c = text[i]
    if (c === '\\') i++
    else if (c === '$' && text[i + 1] === "'") i = closingAnsiQuote(text, i + 2)
    else if (c === "'") {
      const end = text.indexOf("'", i + 1)
      if (end < 0) return text.length
      i = end
    } else if (c === '"') i = closingQuote(text, i + 1)
    else if (c === '#' && (i === from || /[\s;&|(]/.test(text[i - 1]!))) {
      const end = text.indexOf('\n', i)
      if (end < 0) return text.length
      i = end - 1
    } else if (c === '<' && text[i + 1] === '<') {
      const [head, dash, , delimiter] = text[i + 2] === '<' ? [] : (HEREDOC.exec(text.slice(i, i + 200)) ?? [])
      if (delimiter) heredocs.push({ delimiter, hasTabs: dash === '-' })
      i += (head?.length ?? (text[i + 2] === '<' ? 3 : 2)) - 1
    } else if (c === '\n' && heredocs.length) {
      let after = i + 1
      for (const { delimiter, hasTabs } of heredocs.splice(0)) after = heredocEnd(text, after, delimiter, hasTabs).after
      i = after - 1
    } else if (c === '(') {
      const end = text[i + 1] === '(' ? arithmeticEnd(text, i + 2) : -1
      if (end < 0) depth++
      else i = end - 1
    } else if (c === ')' && --depth === 0) return i
  }
  return text.length
}

const closingTick = (text: string, from: number): number => {
  for (let i = from; i < text.length; i++) {
    if (text[i] === '\\') i++
    else if (text[i] === '`') return i
  }
  return text.length
}

/** Calls `visit` for each command of `script`, in order and at any depth, keeping `scope` up to date. */
export const readScript = (script: string, scope: Scope, visit: Visit): void => {
  const outer: Scope[] = []
  let command: Command = { words: [], files: [], body: '' }
  let word = ''
  let hasWord = false
  /** What the next word is: one of the command's, a file written, a file read or a here-string. */
  let next: 'words' | 'files' | 'read' | 'body' = 'words'
  let isMaybe = false
  // After `cd x ||`: the directory the next command runs in, where that `cd` failed.
  let failedCd: string | null = null
  // Where the text goes on once this line ends: past the bodies of its heredocs.
  let afterBodies = -1
  let i = 0

  const endWord = () => {
    if (hasWord) {
      if (next === 'body') command.body += word
      else if (next !== 'read') command[next].push(...expandBraces(word))
      next = 'words'
    }
    word = ''
    hasWord = false
  }

  const endCommand = (operator = '') => {
    endWord()
    next = 'words'
    const ended: Command = { ...command, isMaybe }
    command = { words: [], files: [], body: '' }
    isMaybe = operator === '&&' || operator === '||'
    if (!ended.words.length && !ended.files.length) return

    if (failedCd !== null) {
      visit(ended, { ...copyScope(scope), cwd: failedCd })
      // `cd x || true` goes on wherever it stands.
      if (/^(?:true|:)$/.test(ended.words[0] ?? '')) scope.cwd = UNKNOWN
      failedCd = null
      return
    }
    const before = scope.cwd
    visit(ended, scope)
    if (operator === '||' && ended.words[0] === 'cd') failedCd = before
  }

  /** Reads the `$` or backtick at `i`, moves past it and gives its value. Null: a plain `$`. */
  const readExpansion = (): string | null => {
    const isTick = script[i] === '`'
    const sum = script.startsWith('$((', i) ? arithmeticEnd(script, i + 3) : -1
    if (sum >= 0) {
      i = sum
      return UNKNOWN
    }
    if (isTick || script[i + 1] === '(') {
      const from = i + (isTick ? 1 : 2)
      const end = isTick ? closingTick(script, from) : closingParen(script, from)
      readScript(script.slice(from, end), copyScope(scope), visit)
      i = end + 1
      return madeByMktemp(script.slice(from, end))
    }
    if (script[i + 1] === '{') {
      const end = script.indexOf('}', i)
      const name = script.slice(i + 2, end < 0 ? undefined : end)
      i = end < 0 ? script.length : end + 1
      return valueOf(name)
    }
    const name = /^(?:[A-Za-z_]\w*|[0-9@*#?$!-])/.exec(script.slice(i + 1, i + 200))?.[0]
    if (!name) return null
    i += 1 + name.length
    return valueOf(name)
  }

  const valueOf = (name: string) => (name === 'PWD' ? scope.cwd : Object.hasOwn(scope.vars, name) ? scope.vars[name]! : UNKNOWN)

  /** `$(mktemp -d)` alone makes a new folder: under its template, or among the temporary ones. */
  const madeByMktemp = (text: string): string => {
    const commands: string[][] = []
    readScript(text, copyScope(scope), ({ words }) => commands.push(words))
    const [name, ...args] = commands[0] ?? []
    if (commands.length !== 1 || name !== 'mktemp' || !args.every(arg => /^-[dqu]+$/.test(arg) || !arg.startsWith('-'))) return UNKNOWN

    return args.find(arg => !arg.startsWith('-')) ?? `${scope.vars.TMPDIR || '/tmp'}/tmp.XXXXXXXXXX`
  }

  const readHeredoc = () => {
    const [head, dash, quote, delimiter] = HEREDOC.exec(script.slice(i, i + 200)) ?? []
    if (!head || !delimiter) {
      i += 2
      return
    }
    i += head.length
    if (afterBodies < 0) {
      const line = script.indexOf('\n', i)
      afterBodies = line < 0 ? script.length : line + 1
    }
    const from = afterBodies
    const { end, after } = heredocEnd(script, from, delimiter, dash === '-')
    afterBodies = after
    const body = script.slice(from, end)
    command.body += body
    if (quote) return

    // An unquoted heredoc runs the substitutions in its text.
    for (const match of body.matchAll(/(?<!\\)(?:\$\(|`)/g)) {
      const start = match.index + match[0].length
      const stop = match[0] === '`' ? closingTick(body, start) : closingParen(body, start)
      readScript(body.slice(start, stop), copyScope(scope), visit)
    }
  }

  while (i < script.length) {
    const c = script[i]!
    const after = script[i + 1]

    if (c === '\\') {
      if (after !== '\n') {
        word += after ?? ''
        hasWord = true
      }
      i += 2
    } else if (c === "'" || (c === '$' && after === "'")) {
      const from = i + (c === '$' ? 2 : 1)
      const found = c === '$' ? closingAnsiQuote(script, from) : script.indexOf("'", from)
      const end = found < 0 ? script.length : found
      const text = script.slice(from, end)
      word += c === '$' && text.includes('\\') ? UNKNOWN : text
      hasWord = true
      i = end + 1
    } else if (c === '"') {
      hasWord = true
      i++
      while (i < script.length && script[i] !== '"') {
        if (script[i] === '\\') {
          const escaped = script[i + 1] ?? ''
          if (escaped !== '\n') word += '$`"\\'.includes(escaped) ? escaped : `\\${escaped}`
          i += 2
        } else {
          const value = script[i] === '$' || script[i] === '`' ? readExpansion() : null
          if (value === null) word += script[i++]
          else word += value
        }
      }
      i++
    } else if (c === '$' || c === '`') {
      const value = readExpansion()
      if (value === null) {
        word += c
        hasWord = true
        i++
      } else {
        // Unquoted, a value with spaces is several words.
        value.split(/\s+/).forEach((piece, n) => {
          if (n > 0) endWord()
          word += piece
          hasWord ||= piece !== ''
        })
      }
    } else if (c === '#' && !hasWord) {
      const end = script.indexOf('\n', i)
      i = end < 0 ? script.length : end
    } else if (c === ' ' || c === '\t' || c === '\r') {
      endWord()
      i++
    } else if ((c === '<' || c === '>') && after === '(') {
      const end = closingParen(script, i + 2)
      readScript(script.slice(i + 2, end), copyScope(scope), visit)
      word += UNKNOWN
      hasWord = true
      i = end + 1
    } else if (c === '<' || c === '>' || (c === '&' && after === '>')) {
      // `2>` names a descriptor, not a word.
      if (/^\d+$/.test(word)) {
        word = ''
        hasWord = false
      }
      endWord()
      if (script.startsWith('<<', i) && script[i + 2] !== '<') readHeredoc()
      else {
        const [operator] = /^(?:&>>?|<<<|[<>][<>&|]?)/.exec(script.slice(i, i + 3))!
        i += operator.length
        next = operator === '<<<' ? 'body' : operator === '<' || operator === '<&' ? 'read' : 'files'
      }
    } else if (c === '\n') {
      endCommand()
      i = afterBodies < 0 ? i + 1 : afterBodies
      afterBodies = -1
    } else if (c === ';' || c === '&' || c === '|') {
      const operator = after === c ? c + c : c
      endCommand(operator)
      if (operator === ';;') visit({ words: [operator], files: [], body: '' }, scope)
      i += operator.length
    } else if (c === '(' && after === '(' && !hasWord && arithmeticEnd(script, i + 2) >= 0) {
      i = arithmeticEnd(script, i + 2)
    } else if (c === '(' && /^\w+\+?=$/.test(word)) {
      // An array's items are not followed.
      const end = closingParen(script, i + 1)
      readScript(script.slice(i + 1, end), copyScope(scope), visit)
      word += UNKNOWN
      i = end + 1
    } else if (c === '(') {
      endCommand()
      outer.push(copyScope(scope))
      i++
    } else if (c === ')') {
      endCommand()
      const before = outer.pop()
      if (before) Object.assign(scope, before)
      i++
    } else if (c === '~' && (!hasWord || /^\w+=$/.test(word))) {
      word += /^(?:$|[/\s;&|)])/.test(script.slice(i + 1, i + 2)) ? valueOf('HOME') : UNKNOWN
      hasWord = true
      i++
    } else {
      word += c === '{' ? OPEN : c === ',' ? COMMA : c === '}' ? CLOSE : c
      hasWord = true
      i++
    }
  }
  endCommand()
}
