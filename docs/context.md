# Context: a Gentle Shell look for Claude Code

Carried over from the session of 2026-12-25/26 (`de54ca8e-99f0-4c3c-92c4-695627870fee`), on Claude Code 2.1.358.

## Goal

The user wants the Claude Code CLI to look similar to `docs/reference/gentle-shell.png`.

## Current state

- This repository exists on `main` with no commits and no mods yet.
- openskin 0.13.0 (`openskin@refined-claude-code`, from `nahuel893/refined-claude-code`) is installed at user scope with default options. The user has not said yet how it looks on screen.
- The status line command is `ai-usage claude-statusline`, the user's own Go binary. It prints `Claude 5h 15% · 7d 7%` and records the quota in its SQLite ledger, so it must keep running.
- An earlier `system-monitor` mod (CPU, RAM) was deleted at the user's request.

## Proposed plan (offered, not yet confirmed)

Keep openskin for the transcript, turn its `statusPanel` option off, and write a small mod, `quick-look`, for the rest:

| Part of the reference | Feasible | How |
|---|---|---|
| Tool and message blocks | Yes | openskin, with adjusted colors |
| AGENTS, CHANGES, STATS | Yes | A `Pane` drawn by `quick-look` |
| INTEGRATIONS | Partly | Which integration status a mod can read is still to be checked |
| Bottom bar: model, effort, context, cost, usage | Yes | A `ui.render` hook on `StatusLine` |
| `type, or / for commands` | Yes | `Placeholder`; new sessions with an empty prompt only |
| `✿ waiting for input` | Approximate | A row in `AbovePrompt` |
| Fixed header: project and title | No way found | Put them at the top of the pane |

Costs of this plan: openskin's Git, Summary and Docs tabs go away with its panel, and user prompts keep the same background as tool blocks, because openskin has one `surface` color for both.

## Engine facts

Checked in the 2.1.358 type definitions or in openskin's source:

- Redrawable components: Ask, UserMessage, AssistantMessage, CodeBlock, ToolUse, ToolResult, ToolGroup, CommandOutput, ToolProgress, Spinner, TurnDuration, InfoNotice, Welcome, SessionMode, PromptHint, StatusLine, Placeholder, AbovePrompt, AbovePromptList, BesidePrompt, BesidePromptList, ContextMenu, Pane, Placed, Backdrop.
- `StatusLine` is asked even with no command set. Its `text` prop is the command's output, so redrawing it leaves `ai-usage` running. At most five rows; terminal only.
- Data: `$.agent.list()`, `$.session.usage()` (context and rate limits), the `SessionCost` type (`usd`), `turn.complete` (tokens per turn), `$.process.run` (git).
- A pane docks beside the transcript only in fullscreen (`/tui fullscreen`): from 144 columns when opened unasked, 110 when the person opened it.
- A module may hook an event only once without a matcher. Two mods that redraw the same component have no fixed order, so `quick-look` should not touch the components openskin draws.
- Functions that receive `$` must be declared at the module's top level, or the engine refuses the mod.

## openskin review

All of commit `5e49fa3` was read except the start of `scrollbar.tsx` and the end of `git.tsx`. No network calls or credential handling were found, and its 197 tests pass. Later versions are not reviewed.

- Its panel reads `~/.claude/statusline.sh`, which does not exist here. A wrapper script was considered and left out, because its Usage card already shows the quota.
- Useful patterns to learn from: the fullscreen docking logic and git polling.

## Next step

Confirm the plan with the user, then build `plugins/quick-look/`.

