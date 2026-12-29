---
id: TASK-7
title: 'marketplace: separar la versión estable de la de desarrollo'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-29T06:43:24Z'
updated_date: '2026-12-29T07:35:01Z'
field_updated_at:
  status: '2026-12-29T07:35:01.937Z'
  assignee: '2026-12-29T06:43:43.162Z'
  content: '2026-12-29T07:35:01.937Z'
labels:
  - marketplace
dependencies: []
references:
  - scripts/dev
  - scripts/publish
priority: medium
type: chore
ordinal: 7000
workflow_history:
  - at: '2026-12-29T06:43:24Z'
    status: En curso
  - at: '2026-12-29T06:43:43Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T07:35:01Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2, 3]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Las sesiones normales leen claude-code-mods-worktrees/stable (fija en un tag); scripts/dev abre una sesión que lee la carpeta de trabajo.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Una sesión normal en otro proyecto usa la versión publicada y conserva tus colores
- [x] #2 scripts/dev abre una sesión que refleja al guardar lo que cambia en plugins/quick-look, con tus colores
- [x] #3 (Automated test) La sesión normal lee la carpeta estable y la de scripts/dev lee la carpeta de trabajo
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T06:43:43Z

---

Verificado con claude -p: normal -> worktrees/stable; dev -> quick-look@inline desde el repo. Los colores en la sesión dev no se verificaron en pantalla.

---

created: 2026-12-29T07:34:52Z

---

Evidencia del usuario. #1, sesión normal en otro proyecto: card BACKLOG (estable v0.7.3), colores conservados. (screenshot removed: it showed another project) #2, sesión de scripts/dev: un cambio temporal en backlog.ts apareció al guardar como BACKLOG DEV, con los colores. El cambio ya se revirtió. ![sesión dev](/assets/task-7-ac2.png)

---

created: 2026-12-29T07:35:01Z

---

Aceptado por el usuario. Implementado en 71a39f6.

---
<!-- COMMENTS:END -->
