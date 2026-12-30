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
- The footer that closes a turn says its time, speed and tokens. Turn `turnStats` off to keep the time alone.
- Engram memory calls are a short line each, with a second one for the result. `ctrl+o` and failed calls show them whole.
- While a turn waits on background agents, its footer says which.
- A delegated agent is a card with its type, its task, and the model and effort when the call names them.
- A background task's notification is a block, its bar red when the task failed, and the spinner says what the turn is doing.
- Another session's message is a block, and the cross-session notices (held, released, declined) are said in one line.

## The panel

`/panel` opens it, and `/panel git` opens it on one tab. Click a tab to show it, or press its letter while the panel has the keys. Press a card's title to fold it.

In a fullscreen terminal too narrow for the dock (under 110 columns, such as a phone), a `[ Panel ]` button over the prompt opens the panel whole; `esc` or a press on `×` returns. Beside it, while Claude is idle, a line says what waits for you: a blocked or open todo step, a backlog task, uncommitted files, or a clean tree. A panel left boxed over the prompt, as after picking up a wide session on a phone, closes and comes back with the width.

| Tab | Key | What it shows |
| --- | --- | --- |
| Panel | `p` | The project, the step of the plan at work, the agents running, uncommitted changes, the session's turns, tokens, failed tool calls, what its agents used and the estimated cost, and the MCP servers, listed only when one is not connected. |
| Prompts | `r` | What you sent, newest first. Press one to go back to it. |
| Files | `f` | The files Claude changed in this session, committed or not. |
| Git | `g` | Status, branches and the last commits, read only. Press a file to see its diff. |
| Todo | `t` | Claude's plan for the work at hand. |
| Docs | `d` | The project's reference documents. Press one to read it. |

![The Git tab, with changed files, the branch and the last commits](../../docs/images/quick-look-git.png)

![The narrow view: the idle message and the Panel button over the prompt, the bar in two rows under it](../../docs/images/quick-look-narrow.png)

*At about 72 columns, as on a phone.*

### Backlog

In a project with Backlog.md, a BACKLOG card in the Panel tab lists the tasks of the middle columns and counts the first and last, listing the first one while the middle ones are empty; it only reads. A task moved on the board or in the browser is told to Claude beside your next prompt.

### Changes over the whole window

`/changes`, or `▸ view changes` in the Panel tab, shows what is not committed: the files on the left and the diff of the picked one on the right. It only reads.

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

Under the prompt, in the status line's place: branch, model and effort, context window, estimated cost and subscription usage. Your own status line command keeps running, but its text is not drawn. The cost is an estimate at API prices, not your bill. Under 110 columns, such as on a phone, a bar that does not fit one row takes two: model and context, then cost and usage.

## Colors

`/skin` opens a picker with a sample of the preset the keys are on (arrows to move, Enter to apply, Esc to leave) and `/skin plum` applies one directly: `default`, `tokyonight`, `catppuccin-mocha`, `catppuccin-latte`, `gruvbox-dark`, `nord`, `rose-pine`, `rose-pine-dawn`, `kanagawa-wave`, `everforest`, `one-dark`, `plum`, `obsidian` and `obsidian-light`. A preset also sets Claude Code's own light or dark theme.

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
