/*
 * Stats (from Tokens), Fill and Limit are ported from better-claude:
 * https://github.com/midudev/better-claude/blob/main/plugins/token-meter/types/index.d.ts
 * https://github.com/midudev/better-claude/blob/main/plugins/context-meter/types/index.d.ts
 * https://github.com/midudev/better-claude/blob/main/plugins/sub-meter/types/index.d.ts
 * Copyright (c) 2026 Miguel Ángel Durán (midudev), MIT License (see ../NOTICE).
 */

/** The status line script's latest output, one entry per line, ANSI codes kept. */
export type StatusLines = string[]

/**
 * The session's project as the Status card shows it: its directory, the work tree's top one, the repository's name (the
 * directory's outside one), the linked worktree's or null, and inside a git work tree the branch and the uncommitted changes (files changed or untracked; lines added and deleted in
 * tracked files). `branch` null outside a work tree, the counts 0 then. `remote` is the origin's
 * `owner/repo`, null without one; `pkg` the package the root's manifest names, null without one.
 */
export type ProjectStatus = { dir: string; root: string; name: string; worktree: string | null; branch: string | null; files: number; added: number; deleted: number; remote: string | null; pkg: { name: string; version: string | null } | null }

/**
 * What the STATS card counts in `session`: the conversation's turns and their length, every
 * request's tokens, the tool calls, and the cost as /cost estimates it (null where the host keeps none).
 */
export type Stats = {
  session: string
  turns: number
  durationMs: number
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  /** The conversation's last turn; absent before the first, and in counts an earlier version kept. */
  last?: { input: number; output: number; cached: number }
  tools: number
  /** Tool calls that ended in an error. */
  failed: number
  /** Tokens by the model that answered, its id as the API reports it. */
  models: Record<string, number>
  /** What each agent used and cost so far, by its id: the engine forgets those that ended. */
  agents: Record<string, { tokens: number; usd: number }>
  usd: number | null
}

/** What the bar says of the session's model: its name, the last request's effort, and the tokens at which it compacts. */
export type Engine = { model: string; effort: string; compactAt: number | null }

/** A step of Claude's plan; a note says what goes on or what it waits for. */
export type TodoTask = { title: string; status: 'pending' | 'in_progress' | 'blocked' | 'done'; note?: string }

/** An agent this terminal started with `hc run`: its address, how it stands, how long it has been open. */
export type HelperRow = {
  id: string
  name: string
  program: string
  mark: 'working' | 'blocked' | 'waiting' | 'failed' | 'closed'
  elapsed: string
  title: string
}

/** The one opened in the card and the end of its screen. */
export type HelperView = { id: string; lines: string[] }

/** A file a tool call changed: the call's id, the file's absolute path and the lines it added and removed. */
export type FileChange = { id: string; path: string; added: number; removed: number; state?: 'new' | 'deleted' }

/** The changes of one session, in order. */
export type FileChanges = { session: string; changes: FileChange[] }

/** A prompt the person sent: its row's id in the transcript and its text on one line. */
export type PromptRow = { id: string; text: string }

/** An agent at work, as the AGENTS card shows it. */
export type AgentRow = { id: string; name: string; label: string; elapsed: string; tokens: number }

/**
 * The context window's fill, 0 to 100: the engine's figure from the last response, or, while it has
 * none (a fresh, resumed, compacted or rewound session), /context's count of it (`isEstimate`), with
 * the tokens in use over the window measured against when known. null when there is neither.
 */
export type Fill = { value: number; isEstimate: boolean; tokens?: number; window?: number } | null

/** One rate-limit window of the subscription, as the last API response reported it. */
export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

/** The status panel's tab shown: the cards, the prompts sent, the Git view, Claude's plan or the project's docs. */
/** The Backlog.md board of the project: the columns in progress with their tasks, the first and last counted. */
export type BacklogView = {
  columns: { status: string; tasks: { id: string; title: string }[] }[]
  counts: { status: string; count: number }[]
}

export type PanelTab = 'panel' | 'prompts' | 'files' | 'git' | 'todo' | 'docs'

/** Where a file of the Git tab stands: staged in the index, changed in the work tree, or untracked. */
export type GitGroup = 'staged' | 'unstaged' | 'untracked'

/**
 * A file of the Git tab: its status letter in its group (`M`, `A`, `D`, `R`, `U` for a conflict,
 * `?` untracked), its path from the repository's top, and its lines added and deleted (null for a
 * binary file, or one git gave no count for).
 */
export type GitFile = { group: GitGroup; code: string; path: string; added: number | null; deleted: number | null }

/** A file of the Git tab picked for its diff. */
export type GitPick = { group: GitGroup; path: string }

/**
 * What the Git tab draws, read with git: `root` null outside a work tree, everything else empty
 * then. `branch` is the current one (`(detached)` off any), `branches` the most recent other local
 * ones, `worktrees` the other work trees of the repository, `log` the last commits, and `diff` the
 * picked file's rows from its first hunk, when one is picked.
 */
export type GitView = {
  dir: string
  root: string | null
  branch: { name: string; upstream: string | null; ahead: number; behind: number } | null
  files: GitFile[]
  branches: string[]
  worktrees: { path: string; branch: string | null }[]
  log: { hash: string; subject: string }[]
  diff: (GitPick & { rows: string[] }) | null
}

/** A document of the project's docs index: its path from the project's directory, and its group. */
export type DocEntry = { path: string; group: string }

/**
 * The project's docs index, as `docs.json` holds it: the groups in the order they were first used,
 * and the documents in the order they were added.
 */
export type DocsIndex = { groups: string[]; docs: DocEntry[] }

/**
 * What the Docs tab draws: the index's groups in order, each document with whether its file is
 * missing, and the picked document's rows (null when it is missing or cannot be read), when one is
 * picked.
 */
export type DocsView = {
  groups: { name: string; docs: { path: string; isMissing: boolean }[] }[]
  file: { path: string; rows: string[] | null } | null
}

/** A turn's speed and tokens, as its footer says them. */
export type TurnSpeed = { turnId: string; text: string }

declare module 'claude-code' {
  interface PluginState {
    'quick-look': {
      speeds: TurnSpeed[]
      statusLines: StatusLines
      stats: Stats
      engine: Engine
      agents: AgentRow[]
      helpers: { rows: HelperRow[]; hidden: number }
      helperView: HelperView | null
      prompts: PromptRow[]
      fileChanges: FileChanges
      title: string
      folded: string[]
      docked: number
      footer: number
      contextFill: Fill
      usageLimits: Limit[]
      usageTick: number
      plan: TodoTask[]
      backlog: BacklogView | null
      toggledResults: string[]
      skinPreview: string
      project: ProjectStatus | null
      tab: PanelTab
      gitView: GitView | null
      gitPick: GitPick | null
      changes: { root: string | null; files: GitFile[]; pick: GitPick | null; diff: string[] | null } | null
      docsView: DocsView | null
      docsPick: string | null
    }
  }
}
