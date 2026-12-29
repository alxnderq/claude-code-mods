/** The icons of the panel's header and the bar, from a Nerd Font: the terminal's font must hold them. */
export const ICONS = {
  /** nf-md-cube_outline */
  project: '\u{f01a7}',
  /** nf-fa-tree */
  worktree: '\uf1bb',
  /** nf-md-folder */
  folder: '\u{f024b}',
  /** nf-fa-github */
  remote: '\uf09b',
  /** nf-fa-tag */
  version: '\uf02b',
  /** nf-md-message_text */
  title: '\u{f0369}',
  /** nf-md-git */
  branch: '\u{f02a2}',
}

/** The icon before each card's title, by the title. */
export const CARD_ICONS: Record<string, string> = {
  /** nf-fa-info_circle: none of the rows' own icons, which would read twice. */
  PROJECT: '\uf05a',
  /** nf-fa-columns */
  BACKLOG: '\uf0db',
  /** nf-fa-tasks */
  TASKS: '\uf0ae',
  TODO: '\uf0ae',
  /** nf-fa-users */
  AGENTS: '\uf0c0',
  /** nf-fa-pencil */
  CHANGES: '\uf040',
  /** nf-fa-bar_chart */
  STATS: '\uf080',
  /** nf-fa-database */
  CONTEXT: '\uf1c0',
  /** nf-fa-tachometer */
  USAGE: '\uf0e4',
  /** nf-fa-plug */
  INTEGRATIONS: '\uf1e6',
  /** nf-fa-thumb_tack */
  /** nf-fa-comment */
  PROMPTS: '\uf075',
  /** nf-fa-file_o */
  'CHANGED THIS SESSION': '\uf016',
  /** nf-fa-book */
  DOCS: '\uf02d',
  STATUS: ICONS.branch,
  /** nf-fa-code_fork */
  BRANCHES: '\uf126',
  /** nf-fa-history */
  LOG: '\uf1da',
}

/** `icon` where it can be drawn: an app's font holds no Nerd Font glyph, so one is left out there. */
export const iconOn = (surface: string, icon: string) =>
  surface !== 'terminal' && /[\ue000-\uf8ff\u{f0000}-\u{ffffd}]/u.test(icon) ? '' : icon
