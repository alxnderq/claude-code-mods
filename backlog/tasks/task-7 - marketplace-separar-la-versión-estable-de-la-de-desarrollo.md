---
id: TASK-7
title: 'marketplace: separar la versión estable de la de desarrollo'
status: En curso
assignee:
  - '@claude'
created_date: '2026-12-29T06:43:24Z'
labels:
  - marketplace
dependencies: []
priority: medium
type: chore
ordinal: 7000
workflow_history:
  - at: '2026-12-29T06:43:24Z'
    status: En curso
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Las sesiones normales leen claude-code-mods-worktrees/stable (fija en un tag); scripts/dev abre una sesión que lee la carpeta de trabajo.
<!-- SECTION:DESCRIPTION:END -->
