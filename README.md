# claude-code-mods

Mods for the [Claude Code](https://claude.com/claude-code) CLI: small plugins that change how it looks and what it asks you first. This repository is also the plugin marketplace that installs them.

![quick-look in a session: Claude's reply at the left, the status panel at the right](docs/images/quick-look.png)

*`quick-look` with its `plum` colors.*

| Mod | What it does |
| --- | --- |
| [quick-look](plugins/quick-look) | Redraws the transcript and adds a status panel with your project, prompts, changed files, git, Claude's todo list and reference documents, and a bar under the prompt with model, context, cost and usage. It adapts to narrow terminals, such as a phone's. |
| [guardrails](plugins/guardrails) | Asks you before Claude runs a shell command that can destroy work, in every permission mode. |

## Install

Inside Claude Code, install the one you want, or both:

```text
/plugin install quick-look --marketplace alxnderq/claude-code-mods
/plugin install guardrails --marketplace alxnderq/claude-code-mods
```

Answer `y` to add the marketplace, then choose a scope. A mod is active right away.

From a shell:

```bash
claude plugin marketplace add alxnderq/claude-code-mods
claude plugin install quick-look@claude-code-mods
claude plugin install guardrails@claude-code-mods
```

### Stay on one version

The commands above follow `main`, and you get an update when a mod's version number goes up. To stay on one [release](https://github.com/alxnderq/claude-code-mods/releases) instead, add the marketplace with its tag:

```bash
claude plugin marketplace add alxnderq/claude-code-mods#v0.7.16
claude plugin install quick-look@claude-code-mods
```

## What you need

- Claude Code with support for mods. These were written and tested on 2.1.358; the mod interface is young, so another version may behave differently.
- For `quick-look`, a [Nerd Font](https://www.nerdfonts.com) in the terminal for its icons, and the fullscreen layout (`/tui fullscreen`) for the panel beside the transcript.

They have been used on Linux only.

## Working on a mod

Each mod lives in `plugins/<mod>/` and is listed in `.claude-plugin/marketplace.json`. To run your own copy, add the cloned folder as the marketplace; Claude Code then reads the mods from it, and `/reload-plugins` picks up each edit.

```bash
git clone https://github.com/alxnderq/claude-code-mods.git
claude plugin marketplace add ./claude-code-mods
```

Check a mod before committing:

```bash
claude plugin validate plugins/quick-look
claude plugin test plugins/quick-look
```

### Release a version

People who installed a mod get your changes only when its `version` in `plugins/<mod>/.claude-plugin/plugin.json` goes up. Raise it for each mod that changed, push, then tag the commit and create the GitHub release.

## License

[MIT](LICENSE). `quick-look` is a fork of [openskin](https://github.com/nahuel893/refined-claude-code), by nahuel893, and includes code from [better-claude](https://github.com/midudev/better-claude), by midudev. Its [NOTICE](plugins/quick-look/NOTICE) says which parts.

This is a personal project, not affiliated with Anthropic.
