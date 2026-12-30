# quick-look

A Claude Code mod that redraws the CLI: a calmer transcript, a status panel beside it and a bar under the prompt.

![A session with quick-look: Claude's reply at the left, the status panel at the right](../../docs/images/quick-look.png)

*Shown with the `plum` colors: `/skin plum`.*

## Install

Inside Claude Code:

```text
/plugin install quick-look --marketplace alxnderq/claude-code-mods
```

Answer `y` to add the marketplace, then choose a scope. The mod is active right away. The icons need a [Nerd Font](https://www.nerdfonts.com) in the terminal. The panel sits beside the transcript in the fullscreen layout (`/tui fullscreen`): it opens by itself from 144 columns, and with `/panel` from 110.

Do not enable it together with openskin: both draw the same components, and Claude Code gives them no fixed order.

## The transcript

- The welcome header sits in a block with an accent bar; the logo itself is Claude Code's.
- Prompts, tool calls and errors come in barred blocks, and replies on a background band.
- Shell commands get a frame with a `[copy]` button. Other code gets a quieter one named after its language, and tables fit the transcript.
- A folded run of tool calls says which command or file it was, such as `Ran git log`. For several, it is the engine's count with the last call, or the one that failed. A click still opens it.
- A result with ten lines of code or more, such as a diff, ends in `▾ hide 45 lines`. A click leaves a row for each file with its lines added and removed, and another brings the code back. `ctrl+o` shows everything, and errors always show whole. Turn `foldResults` on to start with them hidden.
- The bar beside a tool call is yellow while it runs and red when it failed, with a slightly red background. A folded line turns red when any of its calls failed.
- The footer that closes a turn says its time, speed and tokens, such as `▣ 6.7s · 42 tok/s · out 281 · in 3.1k · cache 58k/1.2k · total 62.6k`. `cache` is what was read from the prompt cache and what was written to it. Turn `turnStats` off to keep the time alone.
- The spinner says `Thinking`, `Preparing`, `Working` or `Writing` in place of Claude Code's random word.
- What a slash command prints comes in a block, red when the command failed.
- The `[copy]` button and the click that hides a result need the fullscreen layout.
- The mod changes colors, spacing and marks, never the font, which is your terminal's.
- Engram memory calls are a short line each, with a second one for the result. `ctrl+o` and failed calls show them whole.
- While a turn waits on background agents, its footer says which.
- A delegated agent is a card with its type, its task, and the model and effort when the call names them.
- A background task's notification is a block, its bar red when the task failed, and the spinner says what the turn is doing.
- Another session's message is a block, and the cross-session notices (held, released, declined) are said in one line.

## The prompt

The input box itself stays Claude Code's. The mod changes what is around it:

- In a new session the empty prompt reads `type, or / for commands`. `placeholder` changes the text, and empty keeps Claude Code's own.
- With the panel docked, the prompt ends where the panel starts, and takes the width back when the panel closes. `narrowPrompt` turns this off.
- Under 110 columns, the `[ Panel ]` button and the idle line sit over it (see below).
- The [bar](#the-bar) goes under it.

## The panel

`/panel` opens it, and `/panel git` opens it on one tab. Click a tab to show it, or press its letter while the panel has the keys. Press a card's title to fold it: a folded `BACKLOG` keeps how many tasks each listed column holds, and `PROJECT` the repository's name.

In a fullscreen terminal too narrow for the dock (under 110 columns, such as a phone), a `[ Panel ]` button over the prompt opens the panel whole; `esc` or a press on `×` returns. There the cards drop the blank row above and below their content. Beside it, while Claude is idle, a line says what waits for you: a blocked or open todo step, a backlog task, uncommitted files, or a clean tree. A panel left boxed over the prompt, as after picking up a wide session on a phone, closes and comes back with the width.

| Tab | Key | What it shows |
| --- | --- | --- |
| Panel | `p` | The [cards](#cards): project, backlog, tasks, agents, changes, stats and MCP servers. |
| Prompts | `r` | What you sent, newest first. Press one to go back to it. |
| Files | `f` | The files Claude changed in this session, committed or not. |
| Git | `g` | Status, branches and the last commits, read only. Press a file to see its diff. |
| Todo | `t` | Claude's plan for the work at hand. |
| Docs | `d` | The project's reference documents. Press one to read it. |

![The Git tab, with changed files, the branch and the last commits](../../docs/images/quick-look-git.png)

![The Prompts, Files and Docs tabs side by side](../../docs/images/quick-look-tabs.png)

![The narrow view: the idle message and the Panel button over the prompt, the bar in two rows under it](../../docs/images/quick-look-narrow.png)

*At about 72 columns, as on a phone.*

### Cards

A card shows only when it has something to say; `AGENTS` and `STATS` always show.

![The Panel tab with the PROJECT, BACKLOG, TASKS, AGENTS, CHANGES, STATS and INTEGRATIONS cards](../../docs/images/quick-look-panel.png)

| Card | What it shows |
| --- | --- |
| `PROJECT` | The repository's name, the linked worktree, the directory, the origin's `owner/repo`, the package name and version, and the session's title. The package comes from the first of `package.json`, `.claude-plugin/plugin.json`, `Cargo.toml`, `pyproject.toml`, `pom.xml` or `go.mod` at the root that names one. |
| `BACKLOG` | The project's [Backlog.md tasks](#backlog). |
| `TASKS` | The short version of [Claude's todo list](#todo). |
| `AGENTS` | Up to four agents at work, each with its task, time and tokens, or `none running`. |
| `CHANGES` | The branch, how many files are not committed and the lines added and deleted, or `clean`. `▸ view changes` opens [the whole window](#changes-over-the-whole-window). |
| `STATS` | Turns and their time, the last turn's and the session's tokens (`↑` input, `↓` output), the share of input served by the cache, tool calls and how many failed, what agents used, tokens by model when more than one answered, and the estimated cost. |
| `INTEGRATIONS` | How many MCP servers are connected, such as `2 of 2`, and a row for each one that is not: failed, needs sign-in or connecting. |

With `statusBar` off, two more cards, `CONTEXT` and `USAGE`, show what the bar would.

![The CONTEXT and USAGE cards](../../docs/images/quick-look-context-usage.png)

#### Your status line script

If `~/.claude/statusline.sh` exists, its output can be part of the `PROJECT` card, one row for each part separated by ` | `. Its context bar and its `5h:` and `7d:` parts are left out, since the mod draws its own. It is optional, and the script has to take part:

1. Each time Claude Code runs it, it saves the JSON it gets on stdin to `~/.cache/quick-look/sessions/<session_id>.json`. The panel runs it again with that input when the file changes.
2. The panel runs it with `QUICK_LOOK_PANEL=1`, and only then does it need to print for the panel.
3. While `~/.cache/quick-look/docked/<session_id>` exists and that variable is not set, it can print nothing, so the status line does not repeat the panel.

The directory named in that input is also the one git is read in. Without the script, the panel reads the directory the session started in.

### Backlog

In a project with Backlog.md, a BACKLOG card in the Panel tab lists the tasks of the middle columns and counts the first and last, listing the first one while the middle ones are empty; it only reads. A task moved on the board or in the browser is told to Claude beside your next prompt.

### Changes over the whole window

`/changes`, or `▸ view changes` in the Panel tab, shows what is not committed: the files on the left and the diff of the picked one on the right. It only reads.

![The changes view: three changed files and the diff of the picked one](../../docs/images/quick-look-changes.png)

| Key | What it does |
| --- | --- |
| `j`, `k` | Next and previous file. A click picks one too. |
| `↑`, `↓`, `PgUp`, `PgDn`, the wheel | Scroll the diff. |
| `r` | Read the files again. It also happens by itself when Claude changes something. |
| `esc` | Close. |

The whole window needs fullscreen (`/tui fullscreen`). Without it, the viewer opens above the prompt.

### Todo

![The Todo tab, with three steps done and one waiting](../../docs/images/quick-look-todo.png)

The Panel tab has a short version: what is done, the step at work and how many are left. Press that step to open this tab.

Claude keeps this list by itself in work of three steps or more, through a tool the mod gives it. You can also ask: "add to the todo: update the changelog".

- `○` is pending, `◐` in progress, `⊘` blocked, with what it waits for, and `✓` done.
- The list belongs to the conversation. It survives a compaction and a resume, and a new conversation starts with none.
- A finished list goes with your next prompt. If Claude leaves an open one alone for ten tool calls, the mod reminds it once.

### Files

Edits always show. What a shell command changed shows only with the models Claude Code reports it for: Opus, and not Sonnet or Haiku, in 2.1.358.

### Docs

Claude keeps this list through another tool of the mod: it adds the architecture, design and notes documents it writes or relies on, and you can ask it to add or remove one. The list is kept in your home folder, not in your repository.

### Agents from herdr-core

If your terminal belongs to herdr-core, the agents it started with `hc run` are listed too. Press one to see its task and the end of its screen. Thirty minutes after one closed, it is removed with `hc rm`, and its screen and history cannot be recovered; one that failed or crashed, one on another machine and the one open in the card stay. Elsewhere this does nothing.

## The bar

Under the prompt, in the status line's place:

```text
 main     Opus 5.6 · high │ ctx ▰▰▱▱▱▱▱▱ 27% · 270k/1M (697.0k to compact) │ ≈ $1.20 │ usage 5h ▰▱▱▱▱▱▱▱ 15% ↻ 3h 5m · week ▰▱▱▱▱▱▱▱ 7% ↻ 2d 4h
```

| Part | What it says |
| --- | --- |
| Branch | The git branch, at the left. |
| Model and effort | The effort shows after the first tool call or the end of the first turn. |
| `ctx` | The context window's fill, the tokens in use and, with automatic compaction on, what is left before it. `~` marks an estimate, shown until the first response of a new, resumed or compacted session. |
| `≈ $` | The session's cost, an estimate at API prices and not your bill. |
| `usage` | The subscription's 5-hour and weekly windows, with the time until each one resets. Off a subscription it is left out. |

The context meter turns yellow from `contextWarnAt` (50%) and red from `contextDangerAt` (75%). The usage meters turn yellow from 75% and red from 90%.

As the row narrows, the bar gives up, in this order: the reset times, what is left to compact, the meters, the cost and the weekly window. Under 110 columns, such as on a phone, a bar that does not fit one row takes two: model and context, then cost and usage.

The bar needs the panel: with `statusPanel` off there is no bar either, and the status line stays Claude Code's. With the bar on, your own status line command keeps running, but its text is not drawn there.

## Colors

`/skin` opens a picker with a sample of the preset the keys are on (arrows to move, Enter to apply, Esc to leave) and `/skin plum` applies one directly: `default`, `tokyonight`, `catppuccin-mocha`, `catppuccin-latte`, `gruvbox-dark`, `nord`, `rose-pine`, `rose-pine-dawn`, `kanagawa-wave`, `everforest`, `one-dark`, `plum`, `obsidian` and `obsidian-light`. A preset also sets Claude Code's own light or dark theme. `/skin` saves the colors as the mod's options, all but `panelBackground`, which stays yours.

![The /skin picker, previewing the default preset and catppuccin-latte](../../docs/images/quick-look-skin.png)

When `settings.json` changes outside the session, such as through another session or a dotfiles tool, the mod runs `/reload-plugins` by itself to take the new options and theme. If `/skin` finds the session behind that file, it writes nothing, reloads and asks you to run it again.

Where Serpantinum's palette file exists (`~/.local/state/serpantinum/qs_matugen_colors.json`) there is also `matugen`: the colors Matugen takes from the wallpaper, applied again when they change, until another preset is chosen.

## Options

Change them in `/config`. A color is a hex, a color name or a Claude Code theme key.

| Option | Default | What it changes |
| --- | --- | --- |
| `terminalOnly` | on | Change the terminal only. Off, the desktop app gets the look and the panel too. |
| `opencodeStyle` | on | The barred blocks and reply band. Off keeps Claude Code's own transcript. |
| `turnStats` | on | The speed and tokens in each turn's footer. |
| `commandFrames` | on | Frames around commands and code. On, it also asks Claude to tag each command block with its shell. |
| `askChoices` | on | Claude asks a yes or no question, or one with a few answers, as a pick instead of in prose. |
| `foldResults` | off | Start with the code of long results hidden, until you click. |
| `statusPanel` | on | The status panel. |
| `statusBar` | on | The bar under the prompt. Off leaves the status line to Claude Code and moves context and usage to the panel. |
| `symbol` | a cube icon | The icon before the project's name. Empty draws none. |
| `narrowPrompt` | on | The prompt ends where the docked panel starts. |
| `hideDivider` | off | Blank the line between the transcript and the panel. Dragging it still resizes the panel. |
| `placeholder` | `type, or / for commands` | The dim text in a new session's empty prompt. Empty keeps Claude Code's own. |
| `panelWidth` | `48` | The columns the panel asks for. A width you dragged wins over it. |
| `contextWarnAt` | `50` | Context fill, in percent, where the meter turns yellow. |
| `contextDangerAt` | `75` | Context fill, in percent, where it turns red. |
| `accent` | `#f0a6ec` | The bar beside your prompts and the panel's highlights. |
| `surface` | `#24242c` | Background of tool and error blocks. |
| `promptSurface` | `#24242c` | Background of your prompts. |
| `toolBar` | `#55555f` | The bar beside finished tool calls and cards. |
| `error` | `#ff6b5b` | The bar beside errors and failed tool calls. |
| `muted` | `#7f7f8a` | Secondary text. |
| `command` | `bashBorder` | The frame of shell commands. |
| `background` | `#1c1c22` | The band behind Claude's replies, or `none`. |
| `panelBackground` | `transparent` | Background of the panel. `/skin` leaves it as it is. |

## Check it

```bash
claude plugin validate plugins/quick-look
claude plugin test plugins/quick-look
```

## License

MIT. `quick-look` is a fork of [openskin](https://github.com/nahuel893/refined-claude-code) 0.13.0, by nahuel893, whose license is in [LICENSE](LICENSE). It includes code from [better-claude](https://github.com/midudev/better-claude), by midudev. [NOTICE](NOTICE) says which parts.
