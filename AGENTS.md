# Task tracking

This project uses Backlog.md. Run `backlog agent-instructions` before working with it, and change records only through the CLI.

- Before starting, search the backlog. If the work is more than a trivial edit and has no task, create one.
- Move it to "En curso" when you start, "Por probar" when it needs the user's test, "Bloqueado" (with the reason) when it waits.
- Move it to "Hecho" only after the user accepts it.
- Only the orchestrator changes the backlog; subagents report their result and the orchestrator updates the task.
- Run the CLI from the `main` checkout, never from a worktree.
- Update the task when its state changes, not at the end of the session, and check the board before your final answer.
- Record the commit and the `odd/tasks/` document on the task.
- When creating a task, set `--type` (`bug`, `feature`, `enhancement`, `task`, `chore`, `docs` or `spike`).
- `--priority`: the one the user gives or the severity already recorded on the task; otherwise `medium`. Use `high` unprompted only for something that breaks what is in use.
- `--assignee`: who has to act now. The active orchestrator (`@claude` or `@gentle-shell`) in "En curso", `@alexander` in "Por probar". Check it on every state change.
- `--label`: one or two from this closed list: `quick-look`, `guardrails`, `marketplace`, `interfaz`, `docs`. If none fits, leave it unlabelled; the user approves new ones.
- `--dep`: only when the task cannot move until another one finishes, not because they are related.
- `--milestone`: only a milestone the user has defined.
- Before moving a task to "Por probar", write yes/no acceptance criteria (`--ac`) taken from the request and the spec. Those the user cannot check by hand start with "(Automated test)", with the observed result in a comment.
- Do not check criteria (`--check-ac`) without the user's confirmation, and do not use `--force`. If one fails, note what was seen and move the task back to "En curso".
- When a task needs images (bug, feature, etc.), copy them to `backlog/assets/` and reference them in the task's Markdown as `![description](/assets/<file>)`; they render in `backlog browser`, not in the terminal. Commit them with the task; keep them small and free of sensitive data. An image the user sends that ends up in a task (a bug or any other type) is saved in that task as evidence, without waiting to be asked.
- The backlog holds project tasks that can wait for another session. The Todo list holds the steps of the task at hand, never future work.
- Work you notice and do not do now goes to the backlog.
