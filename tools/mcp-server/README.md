# Servidor MCP do AI-Native Engine

O servidor local `ai-engine-tools` adapta o runtime Node.js para JSON-RPC por stdio. O projeto o registra como `ai_engine_tools` em [config.toml](../../.codex/config.toml). O [catálogo](src/tool-catalog.mjs) define os argumentos. Consulte `tools/list` na conexão ativa para conhecer os contratos efetivamente anunciados.

## Verificação local

Na raiz do repositório, execute `npm run verify:codex` ou `node --test tools/mcp-server/test/codex-integration.test.mjs`. O [teste](test/codex-integration.test.mjs) inicia o servidor, negocia o protocolo, confere inventário e instruções, valida o tutorial nos dois modos, verifica a rejeição de um argumento extra e executa as ações de Lantern Trail da skill do plugin. O teste usa um cliente Node local e não grava cenas, saves ou exports. O [guia de integração](../../docs/CODEX_ENGINE_INTEGRATION.md) detalha o teste opcional do cliente Codex e os limites da prova.

Para usar outro cliente, configure o comando `node` com argumento `tools/mcp-server/src/index.mjs` e diretório de trabalho na raiz. Reserve stdout para mensagens JSON-RPC, uma por linha. Diagnósticos vão para stderr.

1. Envie `initialize` com versão `2025-06-18` ou `2025-03-26`, aguarde a resposta e envie `notifications/initialized`.
2. Consulte `tools/list`, depois invoque `tools/call` com os parâmetros abaixo.
3. Confira erros JSON-RPC, `result.isError` e o relatório em `result.structuredContent`. O [validador H04B](../../docs/MCP_INPUT_SCHEMA_ENFORCEMENT_V1.md) rejeita argumentos incompatíveis antes do despacho. Por exemplo, adicionar `debug: true` à chamada abaixo produz `ToolInputError` em `$.debug`.

```json
{ "name": "validate_scene", "arguments": { "path": "scenes/tutorial.scene.json" } }
```

Use `validate_scene` antes de editar uma cena. Ele verifica leitura, JSON e sistemas conhecidos. Repita com `validate_scene_strict` para verificar também schema, invariantes e prefabs. Compare `valid`, erros e avisos dos [relatórios estritos](../../docs/SCENE_STRICT_VALIDATION_REPORT_V1.md) antes de consumir a cena.

## Inventário por atividade

| Atividade | Ferramentas |
| --- | --- |
| Cena e composição | `validate_scene`, `validate_scene_strict`, `inspect_scene_transition`, `inspect_scene_composition` |
| Prefabs e assets | `validate_prefab`, `inspect_prefab_usage`, `inspect_prefab_usage_v2`, `validate_asset_manifest`, `inspect_atlas_material_manifest` |
| Entrada | `validate_input_intent`, `validate_ui_explicit_input`, `keyboard_to_input_intent`, `keyboard_to_ui_explicit_input` |
| Estado e execução | `inspect_state`, `simulate_state`, `plan_loop`, `run_loop`, `run_replay`, `run_replay_artifact`, `emit_world_snapshot` |
| Persistência | `validate_save`, `save_state_snapshot`, `load_save` |
| Colisão e ocupação | `inspect_collision_bounds`, `inspect_collision_overlaps`, `inspect_tile_collision`, `inspect_pathfinding_grid`, `inspect_movement_blocking` |
| Interface | `inspect_ui_system`, `inspect_ui_navigation_focus`, `inspect_ui_action_semantics`, `inspect_ui_local_screen_state`, `inspect_ui_input_step`, `inspect_ui_explicit_input_step` |
| Feedback e animação | `inspect_audio_lite`, `inspect_audio_event_bank`, `inspect_sprite_animation` |
| Render e prévia | `render_snapshot`, `render_svg`, `inspect_visual_regression_baseline`, `render_canvas_demo`, `render_browser_demo` |
| Export e jogo integrado | `export_html_game`, `export_portable_html_game`, `run_v2_game`, `export_v2_game` |

Os diagnósticos de transição e composição inspecionam referências. Para jogar duas cenas, consulte o [fluxo H09](../../docs/V2_INTEGRATED_GAME_H09.md). O grid descreve ocupação e o snapshot de rede representa dados. Resolver rotas e transportar mensagens entre jogadores continuam fora desses contratos.

A prévia de navegador admite UI, animação de sprites e feedback sintetizado sob opções específicas. O consumo de atlas é limitado a sprites. O baseline visual compara dados e hashes de snapshot e SVG. Para comprovar interação, execute os testes de navegador documentados no [guia do projeto](../../README.md).

## Escritas e confiança

Use um checkout confiável e destinos dedicados, sem sobrescrever trabalho existente. O servidor verifica a contenção lexical dos caminhos recebidos em relação à raiz. Essa verificação não isola links simbólicos ou junções. Revise os caminhos e seus ancestrais antes de autorizar gravações.

| Ferramenta | Efeito em disco |
| --- | --- |
| `save_state_snapshot` | Grava envelope e payload de save em `outDir` |
| `run_v2_game` | Grava e recarrega um save canônico quando recebe `saveOutDir`. Para apenas simular, omita esse campo |
| `export_v2_game` | Escreve o jogo H09 em `outputPath` a partir de `path` |
| `export_html_game` | Escreve o HTML simples em `outputPath` a partir de `scenePath` |
| `export_portable_html_game` | Escreve o HTML portátil em `outputPath` a partir de `scenePath` |
