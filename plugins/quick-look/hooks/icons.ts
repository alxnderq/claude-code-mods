/** The icons of the panel's header and the bar, from a Nerd Font: the terminal's font must hold them. */
export const ICONS = {
  /** nf-md-cube_outline */
  project: '\u{f01a7}',
  /** nf-fa-tree */
  worktree: '\uf1bb',
  /** nf-md-folder */
  folder: '\u{f024b}',
  /** nf-md-message_text */
  title: '\u{f0369}',
  /** nf-md-git */
  branch: '\u{f02a2}',
}

/** `icon` where it can be drawn: an app's font holds no Nerd Font glyph, so one is left out there. */
export const iconOn = (surface: string, icon: string) =>
  surface !== 'terminal' && /[\ue000-\uf8ff\u{f0000}-\u{ffffd}]/u.test(icon) ? '' : icon
