---
id: TASK-8
title: 'marketplace: endurecer scripts/dev y scripts/publish'
status: En curso
assignee: []
created_date: '2026-12-29T06:45:45Z'
updated_date: '2026-12-29T10:09:11Z'
field_updated_at:
  status: '2026-12-29T10:09:11.284Z'
labels:
  - marketplace
dependencies: []
priority: medium
type: enhancement
ordinal: 1000
workflow_history:
  - at: '2026-12-29T06:45:45Z'
    status: Pendiente
  - at: '2026-12-29T09:09:03Z'
    from: Pendiente
    status: En curso
  - at: '2026-12-29T09:09:17Z'
    from: En curso
    status: Pendiente
  - at: '2026-12-29T10:09:11Z'
    from: Pendiente
    status: En curso
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Hallazgos no bloqueantes de la revisión nativa (review-9c3096ff6b3c798c) sobre el commit 71a39f6:
- scripts/dev: un nombre de mod mal escrito carga quick-look y pasa el texto a claude como prompt, sin error.
- scripts/dev: si settings.json no se puede leer, arranca sin las opciones y sin avisar.
- scripts/publish: verifica refs/tags/<tag> pero hace checkout del nombre corto (una rama homónima ganaría).
- scripts/publish: no comprueba que la carpeta estable esté limpia.
- scripts/publish: desde un worktree de rama calcula mal la ruta estable y falla con un error crudo de git.
- docs/context.md: no dice cómo crear la carpeta estable ni registrar el marketplace.
<!-- SECTION:DESCRIPTION:END -->
