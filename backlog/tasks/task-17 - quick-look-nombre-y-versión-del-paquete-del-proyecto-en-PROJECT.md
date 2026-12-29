---
id: TASK-17
title: 'quick-look: nombre y versión del paquete del proyecto en PROJECT'
status: Por probar
assignee:
  - '@alexander'
created_date: '2026-12-29T09:49:12Z'
updated_date: '2026-12-29T10:23:20Z'
field_updated_at:
  status: '2026-12-29T10:23:20.044Z'
  assignee: '2026-12-29T10:23:20.044Z'
  content: '2026-12-29T10:23:20.044Z'
labels:
  - quick-look
dependencies: []
priority: medium
type: feature
ordinal: 3000
workflow_history:
  - at: '2026-12-29T09:49:12Z'
    status: Pendiente
  - at: '2026-12-29T10:09:17Z'
    from: Pendiente
    status: En curso
  - at: '2026-12-29T10:23:20Z'
    from: En curso
    status: Por probar
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Pedido al comparar con openskin. Leer nombre y versión del manifiesto del proyecto (package.json, plugin.json u otros según el lenguaje) y mostrarlos en PROJECT; sin manifiesto, no mostrar nada. Falta decidir qué manifiestos se leen. openskin no lo trae.
<!-- SECTION:DESCRIPTION:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T10:23:20Z

---

Rama feat/project-package. 355 pruebas pasan, 0 fallan. Manifiestos en la raíz del repositorio, gana el primero: package.json, .claude-plugin/plugin.json, Cargo.toml, pyproject.toml, pom.xml, go.mod. claude-code-mods no tiene ninguno en la raíz, así que aquí no muestra nada.

| Evidencia | Qué mirar | Cubre |
|---|---|---|
| task-17-ac1.png | sample-app v1.2.0 en PROJECT, proyecto de ejemplo | Parcial: solo package.json; los demás formatos los cubren las pruebas, y el caso sin manifiesto también |

![paquete en PROJECT](/assets/task-17-ac1.png)

---
<!-- COMMENTS:END -->
