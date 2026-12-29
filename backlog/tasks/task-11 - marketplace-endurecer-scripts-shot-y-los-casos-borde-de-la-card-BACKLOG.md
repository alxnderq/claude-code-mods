---
id: TASK-11
title: 'marketplace: endurecer scripts/shot y los casos borde de la card BACKLOG'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-29T07:43:11Z'
updated_date: '2026-12-29T09:29:35Z'
field_updated_at:
  status: '2026-12-29T09:29:35.959Z'
  assignee: '2026-12-29T09:28:18.930Z'
  content: '2026-12-29T09:29:35.959Z'
labels:
  - marketplace
dependencies: []
references:
  - scripts/shot
priority: medium
type: chore
ordinal: 1000
workflow_history:
  - at: '2026-12-29T07:43:11Z'
    status: Pendiente
  - at: '2026-12-29T08:51:12Z'
    from: Pendiente
    status: Bloqueado
  - at: '2026-12-29T08:51:36Z'
    from: Bloqueado
    status: Pendiente
  - at: '2026-12-29T09:25:19Z'
    from: Pendiente
    status: En curso
  - at: '2026-12-29T09:28:18Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T09:29:35Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2, 3]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Advertencias no bloqueantes de la revisión review-31a37092578a21dd.
- scripts/shot:29-37 captura el área de la ventana sin comprobar que esté visible: puede guardar otra cosa y salir bien (R3-001, R4-001).
- scripts/shot:15-26 descarta los errores de kitty y no nota que murió: espera 40 s y pierde la causa (R4-002).
- scripts/shot:8: explicar por qué espera PROJECT por defecto (R2-001).
- backlog.ts:66-72: sin prueba para todo en Hecho, ni para configuraciones con menos de tres columnas (R3-002; hoy se descartan antes).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Con tu herramienta de recorte u otra ventana encima, scripts/shot guarda solo la sesión de prueba, o falla sin guardar nada
- [x] #2 (Automated test) Ventana en un workspace no visible, kitty cerrado o carpeta inexistente: termina con error y no guarda imagen
- [x] #3 (Automated test) Casos borde de la card BACKLOG: todo en Hecho y menos de tres columnas
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T09:23:06Z

---

Reproducido el 2026-12-29: con la herramienta de recorte abierta, scripts/shot guardó la pantalla en vez de su ventana y salió con éxito. La imagen se borró.

---

created: 2026-12-29T09:28:18Z

---

Arreglo: grim -T captura la ventana, no un área de la pantalla. Se probó además ocultarla: deja de dibujarse y la captura salía negra, así que la ventana sigue visible y el script falla si su workspace no se muestra o la imagen es de un color.

| # | Evidencia | Qué mirar | Cubre |
|---|---|---|---|
| 1 | task-11-ac1.png | Una captura normal con el método nuevo | Parcial: no probé con tu herramienta de recorte encima. Probalo corriendo scripts/shot y abriéndola mientras se ve la ventana |
| 2 | salida de terminal | Ocultada antes y después de dibujar, kitty matado y carpeta inexistente: exit 1, sin imagen | Sí |
| 3 | claude plugin test | 338 pasan, 0 fallan | Sí |

![captura con el método nuevo](/assets/task-11-ac1.png)

Sin commit.

---

created: 2026-12-29T09:29:35Z

---

Aceptada por el usuario (cumple); /tmp/prueba.png salió con solo la ventana de prueba.

---
<!-- COMMENTS:END -->
