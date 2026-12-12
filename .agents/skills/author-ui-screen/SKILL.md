---
name: author-ui-screen
description: Autorar ui.screen e acoes ui.action.semantics com reports e preview UI opt-in. Use para UI declarativa do engine; nao para React, novo widget ou gameplay disparado por actionId.
---

# Autorar uma tela declarativa

Consulte `docs/UI_SYSTEM_V1.md` e `docs/UI_ACTION_SEMANTICS_LITE_V1.md` para os
campos permitidos. Parta do brief de tela/acoes, nao de um redesign do renderer.
Use MCP `validate_scene` antes de editar a cena base e mantenha IDs estaveis.

`ui.screen` v1 usa apenas `panel` e `label`: label exige texto, panel nao aceita
texto; IDs sao unicos por screen e `screenId` por cena. `ui.action.semantics`
fica na mesma entidade, com o mesmo `screenId`, actions em labels folha e foco
inicial apontando para uma action. Nao invente `button`, hit-testing ou binding.

Valide a cena por `validate_scene_strict`. Use `inspect_ui_system`,
`inspect_ui_action_semantics` e `inspect_ui_local_screen_state` para conferir
arvore, ordem e scope `topmost-active-screen`. Para next/previous/activate, use
`UiExplicitInput v1` e `inspect_ui_explicit_input_step`; confirme argumentos no
catalogo MCP. Cubra um negativo ligado a autoria, como action em panel ou foco
inexistente, e compare com o report positivo.

## Escolher o consumidor

Com `--ui-system` a Browser Demo e os exports renderizam overlay passivo.
`--ui-system --ui-input-preview` ou `uiSystem: true, uiInputPreview: true` habilita
navegacao/ativacao somente no preview da Browser Demo. Consulte
`docs/BROWSER_UI_INPUT_PREVIEW_V1.md` e confira `actionId` observado, nao a
execucao de uma mecanica que o contrato nao implementa.

Se a entrega pedir interacao, use
[verify-browser-runtime](../verify-browser-runtime/SKILL.md) para foco do canvas,
teclado e limites reais; o overlay nao ganha cliques por existir no DOM.
Preserve exports passivos, HUD Lite separado, `RenderSnapshot v1` e savegame.
Estado/foco UI persistente exige outro recorte autorizado.

Registre tela/actions, reports e consumidor exercitado; feche o pacote com
[close-engine-slice](../close-engine-slice/SKILL.md).
