---
id: TASK-8
title: 'marketplace: endurecer scripts/dev y scripts/publish'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-29T06:45:45Z'
updated_date: '2026-12-29T10:17:04Z'
field_updated_at:
  status: '2026-12-29T10:15:20.205Z'
  assignee: '2026-12-29T10:14:55.220Z'
  content: '2026-12-29T10:17:04.558Z'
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
  - at: '2026-12-29T10:14:55Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T10:15:20Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2, 3, 4, 5, 6]}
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 scripts/dev con un nombre de mod mal escrito lo dice y no abre la sesión
- [x] #2 scripts/dev avisa si settings.json no se puede leer
- [x] #3 scripts/publish usa el tag aunque haya una rama con el mismo nombre
- [x] #4 scripts/publish no toca la carpeta estable si tiene cambios, y lo dice
- [x] #5 scripts/publish funciona desde un worktree de rama, y sin carpeta estable explica cómo crearla
- [x] #6 docs/context.md dice cómo crear la carpeta estable y registrar el marketplace
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T10:14:55Z

---

Rama fix/harden-scripts. No hay tests automatizados para los scripts: probé cada caso en un repositorio y un HOME temporales, con un claude falso. Antes del cambio se reprodujeron los fallos; después: nombre mal escrito sale con 'no mod quik-look'; settings ilegible avisa; una rama homónima del tag ya no gana; carpeta estable con cambios se rechaza; desde un worktree funciona; sin carpeta estable muestra el comando para crearla. scripts/shot sigue capturando una sesión real. Límite: solo se detecta el error de tipeo si el primer argumento es una palabra suelta.

---

created: 2026-12-29T10:15:20Z

---

Aceptada por el usuario.

---

created: 2026-12-29T10:17:04Z

---

La revisión review-6e1b82c4d3b27a6a halló que scripts/dev quick-look <palabra> abortaba; corregido en 388b792 y aprobado.

---
<!-- COMMENTS:END -->
