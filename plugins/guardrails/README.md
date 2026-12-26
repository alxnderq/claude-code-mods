# guardrails

A Claude Code mod that asks you before Claude runs a shell command that can destroy work. It asks in every permission mode, `bypass permissions` included.

## Install

Inside Claude Code:

```text
/plugin install guardrails --marketplace alxnderq/claude-code-mods
```

Answer `y` to add the marketplace, then choose a scope. The mod is active right away. There is nothing to configure.

## What it catches

It asks before:

- A recursive `rm`, or a `find … -delete` or `find … -exec rm -r`, outside the project, on the whole project or on its `.git`. Folders under `/tmp`, `/var/tmp` and `$TMPDIR` are free. When it cannot tell which folder would go, it asks.
- A `git push` that overwrites or deletes: `--force`, `--force-with-lease`, `--mirror`, `--delete`, `--prune`, `+branch`, `:branch`.
- `git reset --hard` and `git clean -f`.
- `mkfs`, `wipefs`, and `dd` or a redirection onto a disk.

On the terminal the dialog has a red heading, with the part at risk as it would run, its variables filled in. `Block it` comes first. `Run it once` approves that one call. Anything you type instead blocks the command and reaches Claude. With the dialog dismissed, nobody to ask (`claude -p`) or the check itself failing, the command does not run.

## What it does not catch

It reads the command's text, so it stops accidents. It is not a sandbox:

- What a script, an alias, `make` or another language does (`python -c`, `node -e`), or a script piped into a shell.
- A command whose own name comes from an unknown variable, or a link inside the project that leads outside it.
- What happens after a `cd` that fails, except right after `cd … ||`.
- A single file deleted without `-r`, `git checkout -- .`, `git restore` and `git branch -D`.
- Commands you type yourself after `!`, and tools other than `Bash` and `Monitor`.

## Check it

```bash
claude plugin validate plugins/guardrails
claude plugin test plugins/guardrails
```

## License

[MIT](LICENSE).
