# Context: a new look for Claude Code

Carried over from the session of 2026-12-25/26 (`de54ca8e-99f0-4c3c-92c4-695627870fee`), on Claude Code 2.1.358.

## Goal

The user wants the Claude Code CLI to look similar to `docs/reference/gentle-shell.png`. The image is a visual reference only: the mod must stay as agnostic as possible, with no mention of Gentle Shell in its name, code or texts.

## Current state

- `main` holds the work, published at https://github.com/alxnderq/claude-code-mods. Commits use GitHub's private address, set in this clone. `plugins/quick-look/` holds the fork, installed at user scope as `quick-look@claude-code-mods`.
- Stable and dev are two folders. The marketplace points at `../claude-code-mods-worktrees/stable`, detached at a release tag, so every session runs a release. `scripts/dev [mod]` opens a session that runs a mod from this checkout instead, reloading on save.
- On a new machine, from the main checkout: `git worktree add --detach ../claude-code-mods-worktrees/stable <latest tag>`, then `claude plugin marketplace add ../claude-code-mods-worktrees/stable` and `claude plugin install quick-look@claude-code-mods`. `scripts/publish` refuses a stable folder with local changes.
- A new feature goes on a branch, a small fix on `main`. Once the user accepts it: merge to `main`, raise the version, tag, `scripts/publish <tag>`. Pushing to GitHub is a separate step the user asks for.
- `scripts/shot` screenshots a real `scripts/dev` session (kitty and grim, under Hyprland) as test evidence; the window shows for a few seconds. It captures that window only, and fails if its workspace is not shown or the image is blank.
- openskin was uninstalled on 2026-12-26. Its marketplace, `refined-claude-code`, is still configured.
- The status line command is `ai-usage claude-statusline`, the user's own Go binary. It prints `Claude 5h 15% · 7d 7%` and records the quota in its SQLite ledger, so it must keep running.
- An earlier `system-monitor` mod (CPU, RAM) was deleted at the user's request.

## Plan (confirmed 2026-12-26)

`quick-look` is a fork of openskin 0.13.0, so one mod draws every component. The specs, tasks and progress are in `odd/tasks/quick-look.md`. This replaces the earlier idea of keeping openskin and adding a small mod beside it.

## Engine facts

Checked in the 2.1.358 type definitions or in openskin's source:

- Redrawable components: Ask, UserMessage, AssistantMessage, CodeBlock, ToolUse, ToolResult, ToolGroup, CommandOutput, ToolProgress, Spinner, TurnDuration, InfoNotice, Welcome, SessionMode, PromptHint, StatusLine, Placeholder, AbovePrompt, AbovePromptList, BesidePrompt, BesidePromptList, ContextMenu, Pane, Placed, Backdrop.
- `StatusLine` is asked even with no command set. Its `text` prop is the command's output, so redrawing it leaves `ai-usage` running. At most five rows; terminal only.
- Data: `$.agent.list()`, `$.session.usage()` (context and rate limits), the `SessionCost` type (`usd`), `turn.complete` (tokens per turn), `$.process.run` (git).
- A pane docks beside the transcript only in fullscreen (`/tui fullscreen`): from 144 columns when opened unasked, 110 when the person opened it.
- `$.session.usage()` gives `cost.usd` (an estimate at API prices), `context.tokens/window/percent` and `rateLimits` with `percentUsed` and `resetsAt`.
- `$.state.get({ plugin: 'engine', key: 'servers' })` gives the MCP servers and their state; `$.state.set(..., { lasts: 'transcript' })` keeps a value with the conversation.
- The permission mode's label under the prompt (`⏵⏵ bypass permissions on`) is the engine's alone: `PromptHint` is handed only what follows it (`(shift+tab to cycle) · esc to interrupt`), and `SessionMode` holds the labels at the right (`focus`).
- `Spinner` carries its word, not its time, tokens or color: a mod that wants those keeps `next(e)` in its tree.
- `AskUserQuestion` takes a tree only above the engine's dialog, at most 12 rows counted at 40 columns, and rewritten questions; its options and borders are the engine's. A refused tree still leaves the rewritten question, so nothing the person must read may move out of it.
- The desktop app loads both mods in a local session. The user wants `quick-look` in the terminal alone, so `terminalOnly` is on by default; what follows is for when it is off. It has no icon font, leaves space between lines (a bar made of glyphs is cut), frames code and copies it itself, and puts tool rows in cards that a taller row makes scroll: there the mod paints its bars, drops the icons and leaves tool rows alone.
- `$.ui.scroll({ to: { requestId } })` moves the transcript to a row, even one off the screen, but only in answer to the person's own press or command. A prompt's row has the `uuid` that `$.session.messages({ last })` gives it. That list also holds rows Claude Code writes as the person's (`hooks/tabs/prompts.tsx` leaves them out).
- A `Box` with `overflowY="scroll"` in a pane is the part that scrolls, terminal only: the panel's tabs stay above it.
- A folded `ToolGroup` keeps its click to open whatever a hook draws in it. `isCallsOnly` is false once a call failed or the group holds other rows, so `hooks/transcript/groups.tsx` then keeps the engine's line and adds to it.
- A Bash result carries `bashEditDiff`, the files the command changed, in `tool.call` and in `$.session.messages`. It is marked internal, and in 2.1.358 it came with Opus 5.6 and not with Sonnet or Haiku. No result says which files a shell command read.
- Agents started with `hc run` are programs of their own: `$.agent.list()` does not know them. `hc ls --all --json` gives each one's `parent`, which matches `HC_TERMINAL_ID`; `hc get` adds the times and the title. Closing a finished agent reads as `killed`, so that is no failure (`hooks/panel/helpers.tsx`).
- Agents closed for 30 minutes are removed with `hc rm` (decided 2026-12-27); only those that were killed or exited with 0, on this machine and not open in the card.
- The pane's close mark cannot be taken away: no option hides it, and a `Box` drawn over its row (`top={-1}`) stays under it, unlike the divider.
- `$.state.set(..., { lasts: 'transcript' })`, or `update`'s fourth argument, keeps a value with the conversation: a resume, a rewind and a compaction carry it, `/clear` drops it. The Todo list uses it (`hooks/tabs/todo.tsx`).
- `/clear`, `/branch` and a resume inside the session empty `$.state` and change the session id while the module goes on: `session.end` comes, and `/clear` brings no `session.start`. So a poll compares with the value held (`hooks/same.ts`), never with a copy of its last write, and what is named after the session id follows it (`followSession` in `hooks/panel/statusline.tsx`).
- The engine's `ToolGroup` line has two columns before it, for the mark it shows only while at work. A `ToolResult` hook can draw in place of the engine's rows, and a `Button` in it hears clicks in fullscreen (`hooks/transcript/results.tsx`).
- A pane with `placement: 'full'` takes the whole window when `$.ui.open` runs inside the person's command or press; a delayed open does not earn it. A list beside a scrolling `Box` is an absolute `Box` drawn after it: before it, the scrolling one takes its clicks (`hooks/tabs/changes.tsx`).
- `ToolProgress` is a row of its own under a running call's block.
- `InfoNotice` is only the lines under the logo. A background task's notice is a `UserMessage` of origin `task-notification`, whose `task.status` says how it ended.
- The echo's background and the spinner's color come from the theme, and the person can have one of their own in `~/.claude/themes/<name>.json` (`userMessageBackground`, `claude`), chosen with `/theme`. The prompt that stays at the top while scrolled back is the engine's too, with no component of its own.
- The echo of a slash command (`❯ /skin`) is no component a mod can redraw; its output is `CommandOutput`.
- `$.session.usage({ breakdown: 'summary' })` counts locally and gives `autoCompactThreshold`. The effort comes with the settings hooks (`classic.Stop`, `classic.PostToolUse`).
- In a docked pane, a Box with `position="absolute" left={-1}` paints over the engine's divider; further left is clipped.
- A mod cannot scroll the transcript from a drag: a `Client` hears the pointer, but `$.ui.scroll` to a transcript row answers `not person-initiated` (tried in a virtual terminal). Only a press, a pick or a key counts, and it goes to a message, never to a row.
- A `BesidePrompt` cell of width 0 can float over the prompt's rules, within `floatColumns` (40) of the right edge: `anchor="above" bottom={-2}` is the top rule, however tall the prompt.
- A `BesidePrompt` cell with a width takes those columns from the prompt and its footer, a third of the terminal at most (`maxColumns`).
- A `plain` Button with a `hotkey` always shows it (`g: Git`). A second Button with the `hotkey`, in a Box of `height={0}`, hears the letter without showing it. A click on a Button does not give the panel the keys; one on its body does.
- `session.start`'s `cwd` is where the session stands, a subdirectory on some reloads; `$.process.hookEnv()` gives `CLAUDE_PROJECT_DIR`, where it was started. A reload runs `session.start` again only for a mod whose files changed.
- Trying things in a virtual terminal with `--resume … --fork-session` leaves a copy of the conversation among the project's sessions; start a new session instead.
- Trying things in a virtual terminal uses the real configuration: dragging or closing the panel there changes `pluginPanes` in `~/.claude.json` (width, and whether the person asked for the pane).
- `ui.key` lets a mod hear keys at the prompt, 50 ms at most to answer.
- A module may hook an event only once without a matcher. Two mods that redraw the same component have no fixed order, so `quick-look` and openskin must never be enabled together.
- Functions that receive `$` must be declared at the module's top level, or the engine refuses the mod.

## openskin review

All of commit `5e49fa3` was read except the start of `scrollbar.tsx` and the end of `git.tsx`. No network calls or credential handling were found, and its 197 tests pass. Later versions are not reviewed.

- Its panel reads `~/.claude/statusline.sh`, which does not exist here. A wrapper script was considered and left out, because its Usage card already shows the quota.
- Useful patterns to learn from: the fullscreen docking logic and git polling.

## guardrails

A second mod, `plugins/guardrails`, asks before Claude runs a destructive shell command; its README holds the scope and the limits. Kept apart from `quick-look`, which is only looks.

- `$.ui.ask` opens its dialog in `bypass permissions` too; it rejects when dismissed and in `claude -p`.
- A guard needs `.catch` that refuses: the engine skips a hook that fails and runs the tool.
- `$.session.cwd()` follows a `cd` made by an earlier Bash call.
- Replaying the Bash commands kept in `~/.claude/projects` through `findRisks` shows how often it would ask: 53 of 5,525 on 2026-12-26.

## Next step

None agreed: every task in `odd/tasks/quick-look.md` is closed. `Welcome` wraps the engine's logo in a block; the logo itself keeps its own drawing. Code blocks need no `CodeBlock` hook: a reply is already split at its fences (`hooks/transcript/commands.tsx`).
