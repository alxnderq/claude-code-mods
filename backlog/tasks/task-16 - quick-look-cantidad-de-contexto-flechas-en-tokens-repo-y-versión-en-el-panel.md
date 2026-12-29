---
id: TASK-16
title: >-
  quick-look: cantidad de contexto, flechas en tokens, repo y versión en el
  panel
status: En curso
assignee:
  - '@claude'
created_date: '2026-12-29T09:41:34Z'
labels:
  - quick-look
dependencies: []
priority: medium
type: enhancement
ordinal: 16000
workflow_history:
  - at: '2026-12-29T09:41:34Z'
    status: En curso
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Ideas tomadas de openskin. Barra: usado/ventana junto al porcentaje. STATS: flechas con color en lugar de in/out. PROJECT: owner/repo del origin y versión de Claude Code.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 La barra muestra usado y total del contexto junto al porcentaje, por ejemplo 36% · 360k/1M
- [ ] #2 STATS muestra ↑ entrada y ↓ salida con color
- [ ] #3 PROJECT muestra owner/repo del origin; sin origin no muestra nada
- [ ] #4 PROJECT muestra la versión de Claude Code
- [ ] #5 (Automated test) Las pruebas cubren los cuatro cambios
<!-- AC:END -->
