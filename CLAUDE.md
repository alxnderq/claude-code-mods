# claude-code-mods

Personal mods for the Claude Code CLI, kept as a local plugin marketplace.

Read `docs/context.md` before working on `quick-look`: it holds the goal, the decisions, what the engine allows and what is still open.

- Load the `plugin-authoring` skill before writing or changing a mod.
- Each mod lives in `plugins/<mod>/` and is listed in `.claude-plugin/marketplace.json`.
- Test a change in `scripts/dev`; other sessions run the last release (`scripts/publish`). See `docs/context.md`.
- Check a mod with `claude plugin validate plugins/<mod>` and `claude plugin test plugins/<mod>`.

@AGENTS.md
