---
id: TASK-16
title: >-
  quick-look: cantidad de contexto, flechas en tokens, repo y versión en el
  panel
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-29T09:41:34Z'
updated_date: '2026-12-29T10:01:09Z'
field_updated_at:
  status: '2026-12-29T09:53:09.331Z'
  assignee: '2026-12-29T09:47:03.158Z'
  content: '2026-12-29T10:01:09.753Z'
labels:
  - quick-look
dependencies: []
priority: medium
type: enhancement
ordinal: 16000
workflow_history:
  - at: '2026-12-29T09:41:34Z'
    status: En curso
  - at: '2026-12-29T09:43:20Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T09:46:08Z'
    from: Por probar
    status: En curso
  - at: '2026-12-29T09:47:03Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T09:51:58Z'
    checked: {ac: [1]}
  - at: '2026-12-29T09:51:59Z'
    checked: {ac: [2]}
  - at: '2026-12-29T09:52:01Z'
    checked: {ac: [3]}
  - at: '2026-12-29T09:52:29Z'
    checked: {ac: [6]}
  - at: '2026-12-29T09:53:09Z'
    from: Por probar
    status: Hecho
    checked: {ac: [4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Ideas tomadas de openskin. Barra: usado/ventana junto al porcentaje. STATS: flechas con color en lugar de in/out. PROJECT: owner/repo del origin y versión de Claude Code.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 La barra muestra usado y total del contexto junto al porcentaje, por ejemplo 36% · 360k/1M
- [x] #2 STATS muestra ↑ entrada y ↓ salida con color
- [x] #3 PROJECT muestra owner/repo del origin; sin origin no muestra nada
- [x] #4 (Automated test) Las pruebas cubren los cuatro cambios
- [x] #5 STATS muestra los tokens del último turno: ↑, ↓ y cache
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T09:43:20Z

---

Rama feat/openskin-status-details.

| # | Evidencia | Qué mirar | Cubre |
|---|---|---|---|
| 1 | task-16-ac1.png | Barra: 68.9k/1M junto al porcentaje | Sí |
| 2 | task-16-ac1.png | STATS: ↑ y ↓ | Sí (con ceros) |
| 3 | task-16-ac1.png | PROJECT: alxnderq/claude-code-mods | Parcial: el caso sin origin lo cubre una prueba |
| 4 | task-16-ac1.png | PROJECT: Claude Code v2.1.358 | Sí |
| 5 | claude plugin test | 345 pasan, 0 fallan | Sí |

![barra y panel](/assets/task-16-ac1.png)

---

created: 2026-12-29T09:45:11Z

---

Revisión review-0c1338db5923bb28 aprobada. Su única advertencia (un origin host:owner/repo sin usuario no mostraba el repo) quedó corregida con una prueba que falló primero; 345 pasan.

---

created: 2026-12-29T09:46:08Z

---

El usuario pidió sumar los tokens del último turno (como openskin) antes de aprobar.

---

created: 2026-12-29T09:47:03Z

---

Sumada la línea 'last' en STATS (commit 9f05575); 346 pasan. scripts/shot no la muestra: la sesión capturada no tiene ningún turno. Probar a mano: en una sesión de scripts/dev, mandar un mensaje y mirar STATS.

---

created: 2026-12-29T09:51:29Z

---

La línea 'last' de STATS ahora se llama 'turn' (pedido del usuario); el usuario confirmó que la línea se ve. 346 pasan.

---

created: 2026-12-29T09:52:41Z

---

El usuario pidió quitar la versión de Claude Code de PROJECT; se retiró ese criterio.

---

created: 2026-12-29T09:53:09Z

---

Aceptada por el usuario; versión 0.7.9. Pruebas: 346 pasan, 0 fallan.

---

created: 2026-12-29T10:01:09Z

---

Historial reescrito antes del primer push: el commit 9f05575 ahora es 012a5e1.

---
<!-- COMMENTS:END -->
