# quick-look

A Claude Code mod that redraws the CLI: the transcript and a status panel. It is a fork of [openskin](https://github.com/nahuel893/refined-claude-code) 0.13.0 with a look of its own.

- Prompts, tool calls and errors in barred blocks, and replies on a background band.
- A folded run of tool calls says which command or file it was: `Ran git log`, or the engine's count with the last call, or the one that failed, after it. A click still opens it.
- A background task's notification in a block, its bar red when the task failed, and a spinner that says what the turn is doing.
- Shell commands in a frame with a `[copy]` button, other code in a quieter one named after its language, and tables fitted to the transcript.
- A status panel with Panel, Prompts, Files, Git, Todo and Docs tabs: `/panel`, or `/panel git` for one tab. Panel shows the agents at work, with those this terminal started with `hc run` (herdr-core) when it is one of its terminals (press one to see its task and the end of its screen), the uncommitted changes, the session's turns, tokens and estimated cost, and the MCP servers. Prompts lists what you sent, newest first: press one to go back to it. Files lists what Claude changed in this session, committed or not; what shell commands changed shows only with the models Claude Code reports it for (Opus, not Sonnet or Haiku, in 2.1.358). Todo is the plan of the work at hand: Claude keeps it through a tool of the mod, in work of three steps or more, a finished one goes with your next prompt, and another conversation starts with none. A click shows a tab, and so does its letter, underlined while the panel has the keys. Every tab is made of the same cards: press a card's title to fold it.
- A bar under the prompt, in the status line's place: branch, model and effort, context window, estimated cost and subscription usage. Your status line command keeps running. The `statusBar` option turns it off.
- The prompt ends where the docked panel starts (`narrowPrompt`), its line meeting the divider, while the bar runs across the window. `hideDivider` blanks the divider; dragging there still resizes the panel.
- A new session's empty prompt shows a text of your own (`placeholder`). The `symbol` option is the icon before the project's name.
- The icons of the panel's header and the branch need a [Nerd Font](https://www.nerdfonts.com) in the terminal.
- Only the terminal changes: the desktop app keeps its own look, and the panel opens there only with `/panel`. Turn the `terminalOnly` option off to have the look there too.
- The panel opens 48 columns wide; the `panelWidth` option changes it, and dragging its left edge wins over both.
- Color presets: `/skin` lists them, `/skin plum` applies one. Your prompts and the tool blocks have a background option each, `promptSurface` and `surface`.

Do not enable it together with openskin: both draw the same components, and Claude Code gives them no fixed order.

## Check it

```bash
claude plugin validate plugins/quick-look
claude plugin test plugins/quick-look
```

## License

MIT. [LICENSE](LICENSE) is openskin's; [NOTICE](NOTICE) credits openskin and better-claude, by midudev.
