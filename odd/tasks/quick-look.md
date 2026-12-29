# quick-look

Objective: a fork of openskin that makes Claude Code look like `docs/reference/gentle-shell.png`.
Branch: `main`, local only. Delivery: ask-on-risk.
Tests: `claude plugin test plugins/quick-look`, `claude plugin validate plugins/quick-look`.

## Specs

- S1. Fork openskin as `plugins/quick-look`, renamed, with its tests passing and the MIT credits kept.
- S2. Swap the plugins: openskin disabled, `quick-look` enabled, never both.
- S3. Transcript colors follow the reference; the user's prompts get a background of their own, separate from tool blocks. A `plum` preset joins `/skin`.
- S4. The panel's main tab shows the project and session title, then AGENTS, CHANGES and STATS; INTEGRATIONS lists the MCP servers and their connection. CONTEXT and USAGE stay until the bottom bar shows them. The Git, Summary and Docs tabs and the scrollbar stay.
- S5. Bottom bar: branch, model, effort, `ctx` meter, cost, and `usage 5h` / `week` with their reset times. No profile. In a narrow window the reset times hide first. `ai-usage claude-statusline` keeps running.
- S6. The placeholder `type, or / for commands`; it and the panel's symbol are options. The `waiting for input` label was tried and dropped by the user.
- S7. The mod is agnostic: no mention of Gentle Shell in its name, code or texts.
- S8. A running tool call closes its own block instead of being cut at the bottom. Above its text there is one blank row, not two.
- S9. The turn footer shows only the duration (`▣ 56s`); the model goes in the bottom bar.
- S10. A `panelWidth` option, 48 columns by default, sets the width the panel asks for; a width the user dragged wins.
- S11. What a slash command prints is a tool-style block right under its echo; errors keep the red bar. The echo itself is drawn by the engine alone.
- S12. No scrollbar for the transcript: the engine lets no mod drag it, so the one inherited from openskin is removed, as Claude Code itself has none.
- S13. The panel's cards have a thin line at the left, a row of padding above and below, and a `▾` title that folds the card on a press.
- S14. The prompt ends where the docked panel starts, and follows its width; option `narrowPrompt`.
- S15. The divider beside the docked panel shows and meets the prompt's line at the corner; option `hideDivider` (off) blanks it but for its first and last cells, which the engine keeps. The bar runs across the whole window, its end drawn in the cell beside the prompt. The session title comes from the transcript when the hooks carry none.
- S16. The panel's top holds a row each, told apart by Nerd Font icons: the project (the repository's name), the worktree when in a linked one, the work tree's top directory (it does not follow the session into its subdirectories), the session title. The bar's branch has an icon. The branch is read again as soon as a tool that may change it ends.
- S17. Every tab draws the same cards: the project's facts are one without a title, every title folds, and rows are set in under the title's text. An integration's state is written only when it is not connected. A path too long for its row loses its start.
- S18. The panel's tabs are labels over a line, heavier under the shown one, with no letter before them; each letter still shows its tab and is underlined while the panel has the keys.
- Out of scope: the Subscriptions box and `alt+u` (dropped by the user), and the better-claude behavior plugins.
- S19. A background task's notification is a tool-style block, its bar the error color when the task failed. The spinner starts where the replies' text does and says what the turn is doing, keeping the engine's time and tokens. The permission mode's label stays the engine's: no mod can redraw it.
- S20. `ctrl+b to run in background` goes on with the block of the call it belongs to.
- S21. On the terminal, every other fenced block of a reply has a frame like the commands' one, quieter, named after its language (`text` when it has none), with its `[copy]`. Open, empty and indented fences stay in the markdown.
- S22. In the desktop app: one frame and one copy button per command, no broken icons, a whole bar beside the panel's cards, tool rows as the app draws them. The terminal does not change.
- S23. `terminalOnly`, on by default: outside the terminal nothing of the mod is drawn and no panel opens unasked; `/panel` still opens it. Off is S22.
- S24. A Prompts tab lists the prompts the person sent, numbered, newest first; a press takes the transcript to that prompt. The tabs stay in sight while a tab scrolls.
- S25. On the terminal a folded run of tool calls says what it did: a single call that went well by its command or file; otherwise the engine's count, then the last call that failed or else the last one. A click still opens it, and nothing shown before is hidden.
- S26. A Files tab lists the files Claude changed in the session, committed or not, latest first, with lines added and removed and whether each is new or deleted. Files only read are left out: shell commands do not report them.
- S27. The AGENTS card also lists the agents the terminal started with `hc run`: those still open first, then the latest closed, six at most, each with its program, how it stands and how long it was open. A press shows its task and the end of its screen. Outside `hc` nothing changes and nothing is run.
- S28. The Panel tab's first card has a title, PROJECT, and folds like the others.
- S29. A Todo tab takes the place of Summary: the plan of the conversation's work, which Claude writes and ticks through a `todo` tool, with pending, in progress, blocked (and what it waits for) and done steps. Another conversation starts empty, a resumed or compacted one keeps its list, and a subagent cannot change it. A finished list goes with the next prompt, and Claude is reminded, once, of an open list it left alone for ten tool calls.
- S30. A finished folded line starts in the column of the replies. A result with ten lines of code or more shows them as before and ends in a click that hides them, leaving a row for each file; another brings them back. `foldResults`, off, starts them hidden. Errors and ctrl+o always show everything.
- S31. The Panel tab has a TASKS card while there is a plan: how many are done, the step at work and those that wait, with their notes (the next step when none is at work), and how many are left. A press on a step opens the Todo tab.
- S32. The STATS card also says how many tool calls failed (a refused one is not a failure), how many agents ran with their tokens and estimated cost, and, with two models or more, the tokens of each. Counts kept by an earlier version go on. The engine gives a mod no cost by model.
- S33. A changes viewer over the whole window, opened with `/changes` or from the CHANGES card: files by group at the left, the picked one's diff at the right, `j`/`k`/click to pick, `r` to read again, esc to close. It only reads.
- S34. A tool row's bar says how it stands: yellow at work, red over a slightly red surface once failed, the usual one when it went well. A folded line is red when any of its calls failed. A call the person stopped did not fail.
- S35. The turn footer says, after the time, the turn's tok/s, output, input, cache read/write and total tokens, aligned with the text; option `turnStats`, on.
- S36. An engram memory call and its result are a short line each (`🧠 search “…”`, `↳ ✓ 4 results`); ctrl+o and a failed call keep the engine's drawing.
- S37. A delegated agent's call is a card: `→ Delegating`, its type, its model and effort when the call names them, and its description.
- S38. The line waiting on background agents is in the footer style, `▣ waiting for 1 agent · <task>`; one that waits on a workflow keeps the engine's text.
- S39. The welcome header takes the skin's style: the engine's logo in an accent-barred block, part of the OpenCode look.
- S40. In a fullscreen terminal too narrow for the dock, a `[ Panel ]` button sits over the prompt at the right; a press opens the panel whole, and `esc` or a press on the pane's `×` returns.
- S41. A question with a closed set of answers is asked as a pick (`AskUserQuestion`), so the person does not type; the `askChoices` option turns it off. A session already open gets the rule beside its next prompt.
- S42. In a narrow fullscreen terminal the panel is never boxed over the prompt: it closes, comes back once it can dock, and `/panel` opens it whole.

## Tasks

- [x] T1 (S1, inline): copy, rename, credits, marketplace entry. Evidence in the log.
- [x] T2 (S2, inline): swap the installed plugins.
- [x] T7 (S8, S9, inline): tool block spacing and turn footer, RED then GREEN.
- [x] T8 (S10, inline): `panelWidth`, RED then GREEN.
- [x] T3 (S3, inline): `promptSurface` option and `plum` preset, colors measured on the reference. RED then GREEN.
- [x] T9 (S11, inline): command output block, RED then GREEN.
- [x] T4 (S4, inline): panel cards, RED then GREEN, 205 tests pass.
- [x] T5 (S5, inline): bottom bar (`hooks/bar.ts`, option `statusBar`), RED then GREEN, 212 tests pass. CONTEXT and USAGE left the panel.
- [x] T10 (S12, inline): scrollbar removed, with its state and tests; RED then GREEN.
- [x] T11 (S13, inline): card design, RED then GREEN, checked in a virtual terminal.
- [x] T6 (S6, inline): placeholder and symbol (`hooks/prompt.tsx`), checked in a virtual terminal.
- [x] T12 (S14, inline): prompt beside the panel, RED then GREEN, checked in a virtual terminal with the panel open and closed.

- [x] T13 (S15, inline): divider, whole-width bar, session title; RED then GREEN, checked in a virtual terminal at 180 and 209 columns.

- [x] T14 (S16, inline): panel header, RED then GREEN, checked in a virtual terminal.

- [x] T15 (S16, inline): icon rows, worktree, immediate branch; RED then GREEN, rows checked in a virtual terminal.

- [x] T16 (S17, inline): one card for every tab; RED then GREEN, Panel, Git and Docs checked in a virtual terminal.

- [x] T17 (S18, inline): tab bar, RED then GREEN, clicks and letters tried in a real session.

- [x] T18 (S19, inline): notifications and spinner, RED then GREEN, both seen in a real session.

- [x] T19 (S20, inline): the background hint, RED then GREEN, seen in a real session.
- [x] T20 (S21, inline): code frames, RED then GREEN, seen in a real reply.
- [x] T21 (S22, inline): the app's drawing, RED then GREEN, confirmed by the user's screenshot of the app (grouped tool rows not seen there yet).
- [x] T22 (S23, inline, b6f2ce9): the option, RED then GREEN; not confirmed on the app's screen.
- [x] T23 (S24, inline, ae418ed): the Prompts tab, seen in a real session with a real click.
- [x] T24 (S25, inline, 95e174b): the folded group's line, RED then GREEN, seen in a real session with a real click.
- [x] T25 (S26, inline, 5b88641): the Files tab, RED then GREEN, seen in real sessions with Opus and Sonnet and after `/clear`.
- [x] T26 (S27, inline, a6e2304): agents started with `hc`, RED then GREEN, seen live with probe terminals, with a real session's list, and with a gentle-shell at work and a Claude waiting for a permission.
- [x] T27 (S28, inline, 4176343): the PROJECT title, seen live.
- [x] T28 (S29, inline, a1f9ce4): the Todo tab and its tool, RED then GREEN; Claude used it unasked in a real session, and in real sessions the list came back after a compaction and a resume, the reminder came once, at the tenth quiet call, and a finished list went with the next prompt.
- [x] T29 (S28, S29, inline): the project, the branch, the agents, the meters and the board stay after `/clear` and `/branch`, RED on the previous code then GREEN, seen in real sessions. An independent check found no blocker; a board read under way at the very moment of a `/clear` could still show the old board.
- [x] T30 (S30, inline): the column and the click, RED then GREEN, seen in a real session with real clicks. ctrl+o is covered by a test only.
- [x] T31 (S31, inline): RED then GREEN, seen in a real session with a real click.
- [x] T32 (S32, inline): RED then GREEN, seen in a real session with a foreground agent: two failures counted, the agent's cost as /cost has it. Not seen live: background agents, `/branch`.
- [x] T33 (S33, inline): tests with the viewer; in a real session, both ways of opening, keys, clicks, scrolling and esc. The clicks on the list failed there first (the diff lay over it) and were fixed. Not seen live: outside fullscreen.
- [x] T34 (S34, inline): RED then GREEN, the three seen in a real session. Not seen live: a refused call (the engine marks it as failed) and light presets.
- [x] T35 (S35, inline): RED then GREEN, seen in a real session.
- [x] T36 (S36, inline): RED then GREEN, seen in a real session (the call row; the result row not confirmed).
- [x] T37 (S37, inline): RED then GREEN, seen in a real session.
- [x] T38 (S38, inline): RED then GREEN, seen in a real session, confirmed by the user.
- [x] T39 (S39, inline): RED then GREEN, 315 tests pass, seen in a real session over herdr mobile, confirmed by the user.
- [x] T40 (S40, inline): RED then GREEN, 317 tests pass; button and panel seen on the phone.
- [x] T41 (S41, inline): RED then GREEN, 325 tests pass; seen in an already-open portal-cursos session, the rule in its transcript and the pick answered.
- [x] T42 (S42, inline): RED then GREEN, 328 tests pass; the box seen closing on the phone, confirmed by the user; reopening when widened confirmed by the user on the phone on 2026-12-27.

## Log

- L1 (2026-12-26), user: "y como reemplazariamos openskin, manteniendo sus features?"
- 2026-12-26, user on the Subscriptions box: "pero, seria necesario? si aqui es claude code y es la unica suscripcion. para que me serviria esto?"
- 2026-12-26, user on "¿Arranco con el paso 1: copiar openskin, renombrarlo y correr sus tests?": "si"
- 2026-12-26, T1: openskin's 197 tests passed before the copy. The rename broke two test fixtures (an unquoted `gentle-look` key, and a column width that depends on the name's length); both were corrected. The 18 type warnings of `validate` are the original's.
- 2026-12-26, user on the first name, `gentle-look`: "gentle-look no me suena, porque no quiero que este amarrado a gentle-shell, sino que sea lo mas agnostico posible"
- 2026-12-26, user: "quick-lock, llamalo asi..." The fork was renamed from `gentle-look`.
- 2026-12-26, user, on a screenshot of a running tool call: "esta forma de verse la interfaz es un bug?"
- 2026-12-26, user: "ahhh era quick-look, tienes razon. tambien corrige el bug visual y desinstala openskin." Renamed from `quick-lock`, openskin uninstalled, `quick-look@claude-code-mods` installed.
- 2026-12-26, user on leaving only the duration in the turn footer: "si, esta bien."
- 2026-12-26: a screenshot showed two blank rows above tool text where the mod adds one, so the terminal's own drawing adds the other; the mod now adds none there.
- 2026-12-26, user on the `panelWidth` option with 48 columns by default: "agregalo"
- 2026-12-26, user on the command output block, then the panel: "si"
- 2026-12-26, T4: `panelBackground` now defaults to `transparent`; STATS replaces the Tokens card and is kept with the conversation.
- 2026-12-26: the user confirmed the panel on screen with a screenshot after "Si se ve bien, sigo con la barra inferior."
- 2026-12-26, user on the scrollbar without its line and with a plum thumb: "ok, hazlo. quiero ver como queda"
- 2026-12-26, user on the scrollbar thumb: "y no se le puede colocar encima del separador?" A probe in a virtual terminal showed `position="absolute" left={-1}` paints over the divider (-2 is clipped).
- 2026-12-26, user on the scrollbar (recording): the thumb does not reach the end at the bottom, it changes size, the click to jump is not wanted, and it should drag like a normal scrollbar. Dragging is refused by the engine; whether to remove the bar or keep a fixed indicator is open.
- 2026-12-26, user on removing the scrollbar: "ok, sacalo"
- 2026-12-26, user with a crop of the reference's cards: "se puede cambiar el diseño de los cards?"
- 2026-12-26, user: "si quitamos ese texto e icon de \"waiting for input\"... tambien se puede reducir el cuadro de texto?"
- 2026-12-26, user with the reference marked: "se puede cerrar el borde del panel, para que sea similar a [Image #14] ? es posible que la barra de abajo sea una linea aparte?"
- 2026-12-26, user, asked whether the divider should stay hidden or close the corner with the prompt's line: "si, esquina cerrada". The engine lets no mod paint the corner glyph itself (40 columns from the right at most), so the line ends right under the divider.
- 2026-12-26, user on the panel's first three lines: "y es posible mejorar esta parte: [Image #16] ? que me quiere decir cada linea ?", then "si" to the proposal.
- 2026-12-26, user: "ejecute el rename, pero no se actualiza el titulo". The title was read only on a prompt; it now follows the transcript on the panel's timer.
- 2026-12-26, user: "si estos datos representan a proyecto, ruta de carpeta y titulo de la sesion, no se verian mejor si estuviesen una linea para cada uno? y que icons podria usar para diferenciarlos"; "si estuviese en un worktree, como se veria?"; "si en una sesion se decide crear nuevo branch, este cambia automaticamente?"; then "si, y usa nerd font icons... por ahora este es mod personal. tmabien puedes agregarle un icon de branch al "main" que aparece en la barra inferior?"
- 2026-12-26, user on the path row: "aqui que muestra ahora: la ruta de lo que se esta modificando, o la ruta del proyecto?"; then "si" to keeping it at the project's root.
- 2026-12-26, user: "genera los commits atomicos de lo implementado hasta ahora". The history was rebuilt by replaying the session's recorded edits, one commit per unit; the tests and `validate` pass at each one that holds the mod. `git log` holds which commit made each task.
- 2026-12-26, user with the whole panel: "podemos darle consistencia al diseño del panel?", then "si" to the proposal.
- 2026-12-26, found: after a `/reload-plugins` while the session is in a subdirectory, the docs index and the notes are looked up under that subdirectory (`session.start`'s `cwd`), so they come up empty. Fixed with the engine's `CLAUDE_PROJECT_DIR`, seen failing and then working in a real session.
- 2026-12-26, user with a crop of the tab bar: "y se puede modificar esa seccion [Image #23] se podra mostrar como tabs?"
- 2026-12-26, user: "que mas se puede editar o personalizar en claude code?", then "si" to restyling the permission mode, the notices and the spinner. A probe mod showed that the engine never hands over the mode's label, so that part was removed.
- 2026-12-26, user, asked whether the seven tasks with a pending on-screen check look right: "si, estan bien. cierralo". Every task is closed.
- 2026-12-26, user: "queda alguna sugerencia para mejora visual?", then "si" to the question dialog and the background hint. The dialog's heading lives in `guardrails`.
- 2026-12-26, user: "ok, que otra mejora visual queda pendiente?", then "si" to framing the code blocks.
- 2026-12-26, user, with a screenshot of the desktop app and asked about five details of its drawing: "si, arreglalo".
- 2026-12-26, user: "y es posible que este mod solo aplique para la terminal? y no para desktop?", then "si" to the `terminalOnly` option, on, with no panel in the app either.
- 2026-12-26, user: "realicemos una tarea exploratoria: mods de la comunidada para mejorar la parte visual de claude code terminal", then "ok" to the list of prompts first and the edit cards later. The idea comes from oikon48/prompt-rail; no code was taken.
- 2026-12-26, user, on the PROMPTS card in the Panel tab: "ese panel de prompts no podria estar en otro tab?". It has a tab of its own, letter `r`.
- 2026-12-26, user, with a screenshot of the scrolled Prompts tab: "el titulo del tab se pierde cuando bajo el scroll".
- 2026-12-26, user, asked about other ideas in community mods: "ok" to quieter tools, then "si" to saying which command or file a folded line was, as Claude Code already folds them. The idea of the last call comes from NahumLitvin/prismantis; no code was taken.
- 2026-12-26, user: "sigamos con las otras ideas", then "sii" to the Files tab and "ok" to listing changed files only.
- 2026-12-26, user: "uso otros agentes (gentle shell, antigravity, opencode) usando herdr-app (hc run interactivo) como medio para esto, y claude como orquestador. me ayudaria esta vista a mi forma de trabajo?", then "si, hazlo" to listing them in AGENTS.
- 2026-12-26, user, with a screenshot of the Panel tab: "puede tener la misma forma que los otros cards: title, details, etc. ?", "nos sirve la seccion summary del panel? se podria reemplazar por un TODO (como funciona en gentle shell)?" and "Se puede quitar esa X del panel?". The title is done; the close mark is the engine's and stays; the TODO got a "si" and took the place of Summary, which had never had a file to show.
- 2026-12-26, user: "y como funciona el TODO de gentle shell? tiene persistencia por conversacion?", then "si" to the reminder, clearing a finished list and keeping it through a compaction and a resume.
- 2026-12-26, user, after a resume and a fork: "no se ve la info del branch, carpeta y nombre del proyecto". The mod kept a copy of its last write and took the emptied values for unchanged.
- 2026-12-26, user: "realiza el push y genera la documentacion correspondiente para el readme, el mod y demas que consideres necesario", then "Solo ocultar el email": every commit was rewritten with GitHub's private address, so the hashes here are the new ones.
- 2026-12-26, user: "he notado que en algunos casos las sangrias de los textos y respuestas no son consistentes. puedes validarlo? lo otro, es posible agregar un modo compacto en las secciones que se muestra mucho codigo", then, on having it on by default: "o que por defecto que aparezca como esta, pero tendria la opcion de ocultar lineas o el ctrl+o".
- 2026-12-26, user, on ideas taken from Gentle Shell's look: "ok, agregalo. mientras tanto para la 2 a la 4 se puede investigar usando algun otro agente en paralelo?" (2: fuller STATS, 3: session topic, 4: wide changes viewer). The topic is already in the PROJECT card.
- 2026-12-26, user, on how Gentle Shell colors its bars by outcome: "si, agregalo".
- 2026-12-27, user, with a Gentle Shell screenshot marking the TPS line, the cards and the memory rows, after "¿Implemento esas tres?": "si, agregalos al TODO y el card de tasks". 311 tests pass, validate passes.
- 2026-12-27, user, with a screenshot of the line under each answer: "estos textos no se pueden modificar? la sangria?", then "si" to moving it into the turn footer (the engine draws a mod's turn note).
- 2026-12-27, user, with a screenshot of the engine's "Waiting for 1 background agent to finish": "este mensaje", after asking if it could be customized.
- 2026-12-27, user: "y no se puede integrar al skin?", then "si". Not done: `$.config.set` refuses a custom theme ("takes one of: auto, dark, light, ..."), seen in an isolated config.
- (2026-12-27) user: "si" to giving the welcome header the skin's style.
- (2026-12-27) user, with screenshots of a tappable panel button: "es posible hacer algo asi", then "si".
- (2026-12-27) user: "ahora en la parte superior derecha, aparece doble texto de esc". The engine draws its own close mark; `esc back` removed.
- (2026-12-27) user: "si el agnete realiza una pregunta que solo tiene dos unicas opciones para responder (ejm, si o no), se pueda lanzar como pregunta y yo elijo la opcion", then "si" to the rule option.
- (2026-12-27) user, with a screenshot of the panel boxed over the prompt: "en modo angosto o desde mobile se ve asi el panel"; it was open by default on desktop.
