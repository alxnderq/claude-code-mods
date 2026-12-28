# Task tracking

This project uses Backlog.md. Run `backlog agent-instructions` before working with it, and change records only through the CLI.

- Before starting, search the backlog. If the work is more than a trivial edit and has no task, create one.
- Move it to "En curso" when you start, "Por probar" when it needs the user's test, "Bloqueado" (with the reason) when it waits.
- Move it to "Hecho" only after the user accepts it.
- Only the orchestrator changes the backlog; subagents report their result and the orchestrator updates the task.
- Run the CLI from the `main` checkout, never from a worktree.
- Update the task when its state changes, not at the end of the session, and check the board before your final answer.
- Record the commit and the `odd/tasks/` document on the task.
- The backlog holds project tasks that can wait for another session. The Todo list holds the steps of the task at hand, never future work.
- Work you notice and do not do now goes to the backlog.
