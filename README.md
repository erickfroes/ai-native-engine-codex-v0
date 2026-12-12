# AI-Native Engine para Codex

## Jogar Correio da Lua

Abra `Correio-da-Lua.html` no navegador. Leve três cartas até a caixa vermelha em cada um dos dez bosques. Setas, WASD ou deslize movem Luma. As corujas se aproximam a cada dois passos. B consome um sino e dá seis passos de proteção. O jogo salva automaticamente no navegador quando o armazenamento local está disponível.

Use `npm run build:lua` para gerar o HTML, `npm run smoke:lua` para jogar a campanha no Chrome e `npm run bench:lua` para medir simulação e restauração em lote. Consulte a [matriz V2](docs/V2_REGRESSION_MATRIX.md).

## Jogar Farol Abissal

Abra `Farol-Abissal.html` diretamente no navegador. Conduza Nina pelas duas zonas, recolha três luzes em cada uma e alcance o farol antes de acabar o oxigênio. Use setas, WASD, botões ou deslize sobre o mapa. Desfazer recupera o último passo da etapa. Salvar grava neste navegador, sujeito à disponibilidade de armazenamento local. Volte ao menu e escolha Continuar para retomar.

Recrie o HTML com `npm run build:farol`. Rode `node --test games/farol-abissal/rules.test.mjs` e `npm run smoke:farol` (Chrome instalado). O [registro da matriz](docs/V2_REGRESSION_MATRIX.md) delimita o que a sessão V2 e a camada do jogo verificam.

**V1 2D com checkpoint, V2 demonstrada em jogos indie pequenos 2D e V3 experimental.** O [plano de produção 3D](docs/AAA_3D_PRODUCTION_PLAN.md) liga cada versão a um jogo de referência, riscos e critérios de saída. O [guia de integração com Codex](docs/CODEX_ENGINE_INTEGRATION.md) cobre configuração, testes, autoria e a futura distribuição do projeto. A câmera 3D já tem testes de perspectiva. O renderizador 3D continua pendente.

Este repositorio fechou as Metas 1 e 2 e possui um slice V1 Small 2D release-checkpointed para gameplay basico, export HTML simples e templates copiar-e-adaptar.

A simulacao canonica continua headless. A camada visual atual transforma cenas validadas em snapshots e demos HTML autocontidas para inspecao, smoke e automacao com Codex.

## Continuidade apos a auditoria

**State Integrity Hardening v1 (H01)** preserva chaves JSON proprias em estado, snapshots e checksum, mantendo os bytes/hashes dos payloads comuns. **Schema Coverage Hardening v1 (H03)** aplica os recursos usados pelos schemas publicados e rejeita keywords desconhecidas. **Systems Registry Own-Key Hardening v1 (H02)** rejeita nomes herdados como systems, preservando os tres systems registrados e suas fases. **Scene Strict Validation Hardening v1 (H04A)** oferece validacao estrita opt-in com report versionado em runtime, CLI e MCP, mantendo o preflight V1. **MCP Input Schema Enforcement v1 (H04B)** valida os argumentos das tools antes do despacho. **Audio Browser Preview Hardening Matrix v1 (H05)** fecha a matriz de regressao e o reset de animacao com verificacao real no Chrome. **Export Asset Read Sharing v1 (H06)** compartilha leituras concorrentes por asset numa materializacao do export portatil, preservando o HTML. **CI Quality Gate v1 (H07)** executa validação de skills, testes e cenas com Node 24. A [CI de e32bff4](https://github.com/erickfroes/ai-native-engine-codex-v0/actions/runs/49014197822) passou no GitHub Actions. **Save Atomicity and Locale Investigation (H08)** preserva o save anterior em falha antes do commit e estabiliza a assinatura de replay entre locales. **Jogo V2 pequeno integrado (H09)** entrega Lantern Trail com duas cenas, transicao, save/load e HTML portatil verificado em Chrome real. A matriz de regressao V2 do jogo e o [guia Codex-first de adaptacao](docs/V2_LANTERN_TRAIL_ADAPTATION_GUIDE.md) estao concluidos. A [auditoria de saida da Meta 4](docs/V2_META4_EXIT_AUDIT.md) manteve os criterios gerais abertos; a divergencia pack↔marcador nela reproduzida foi corrigida no loader H09. A [prova Codex-first com prefab e bloqueio existente](docs/V2_CODEX_PREFAB_AUTHORING_PROOF.md) adiciona uma fixture independente validada por MCP/CLI e loop, sem integrar o pack H09. O [plano de correcoes](docs/ENGINE_HARDENING_PLAN.md) registra evidencias e as demais pendencias; o [handoff](docs/CODEX_HANDOFF.md) registra os gates dos slices.

O [catálogo do projeto](docs/ENGINE_SKILLS_PACKAGE.md) reúne 19 skills locais. O plugin opcional oferece `engine-bootstrap` e `engine-playtest`. O servidor MCP local expõe 46 ferramentas. O [registro de avaliação](docs/ENGINE_SKILLS_EVALUATION.md) separa descoberta, seleção e comportamento.

Para executar o jogo H09: `node engine/runtime/src/cli.mjs export-v2-game scenes/v2-mini/v2-mini.game-pack.json --out tmp/lantern-trail.html --json`; abra o HTML gerado ou rode `npm run smoke:h09:browser`. O contrato e os comandos de save/CLI/MCP estao em [Jogo V2 pequeno integrado](docs/V2_INTEGRATED_GAME_H09.md).

A [matriz de regressao V2](docs/V2_REGRESSION_MATRIX.md) fixa baselines separados para Lantern Trail e o corredor autorado. No H09, cobre cenas, PNG, HTML, saves/inputs invalidos e custo local do export. No corredor, cobre visual estrutural, prefab/origem e blocking; execute `node --test engine/runtime/test/v2-regression-matrix.test.mjs engine/runtime/test/v2-authoring-regression-matrix.test.mjs`. `npm run smoke:h09:browser` e `npm run bench:v2:export` continuam evidencias especificas do jogo H09.

Para adaptar o exemplo, siga o [guia Codex-first do Lantern Trail](docs/V2_LANTERN_TRAIL_ADAPTATION_GUIDE.md). O teste executavel cria uma variante do pack sem alterar a fixture original: `node --test engine/runtime/test/v2-game-adaptation-guide.integration.test.mjs`.

Para reproduzir autoria de cena com prefab e bloqueio de movimento existente, siga a [prova Codex-first](docs/V2_CODEX_PREFAB_AUTHORING_PROOF.md): `node --test engine/runtime/test/codex-prefab-authoring-proof.integration.test.mjs`.

A [prova Codex-first repetivel](docs/V2_REPEATABLE_AUTHORING_PROOF.md) partiu de um segundo brief, usou a skill `author-prefab-gameplay` e demonstrou portao fechado/aberto por override com efeito medido em MCP/CLI/loop. Com a [reavaliacao focal](docs/V2_META4_AUTHORING_REASSESSMENT.md), ela fecha o criterio de autoria da Meta 4 no escopo declarativo. A matriz da segunda fixture esta fixada e sua [interacao no Chrome real](docs/V2_AUTHORING_BROWSER_VERIFICATION.md) passou em cinco casos, com input, blocking, Canvas/fallback, reset e foco: `npm run smoke:authoring:browser`. Jogo integrado em escopo de producao e matriz ampla continuam abertos.

## Skills e continuidade

`.agents/skills/` e a fonte canonica dos workflows locais; nao exige instalar pacote npm, copiar para a pasta global ou instalar o plugin. O [catalogo](docs/ENGINE_SKILLS_PACKAGE.md) lista quando usar cada skill e seus limites, fontes OpenAI/skills.sh e convencao de metadados. Nenhum pack externo foi instalado, copiado ou publicado nesta ampliacao.

```text
$continue-engine-slice → domínio → $review-engine-slice → $close-engine-slice → convite
```

`npm run codex:progress` confere o diário do [handoff](docs/CODEX_HANDOFF.md) e seleciona trabalho elegível. `continue-engine-slice` retoma a linha vigente. `close-engine-slice` encerra o pacote autorizado e oferece a próxima chamada. Veja a [estratégia](docs/CODEX_SUBAGENT_STRATEGY.md) e os [limites de concorrência dos saves](docs/STATE_SNAPSHOT_V1.md).

```bash
npm run validate:skills -- --json
npm run skills:next -- --json
```

O primeiro comando verifica a estrutura das skills. O segundo apenas lê a recomendação. Para revisar um diff sem editar, use `$review-engine-slice`. Para avaliar os critérios de uma versão inteira, use `$audit-engine-readiness`.

Na raiz, rode `npm run verify:codex` para validar o servidor stdio e o roteiro do jogo. Com a CLI do Codex instalada, `npm run verify:codex:host` confere se o cliente detecta as skills e o catálogo MCP com transporte explícito. Consulte os [limites dessa prova](docs/CODEX_ENGINE_INTEGRATION.md).

## Roadmap progressivo

A engine agora segue um roadmap por versoes de produto:

- V1: jogos pequenos 2D;
- V2: jogos 2D/2.5D indie production;
- V3: 3D indie;
- V4: runtime/editor AA;
- V5/V6: caminho aspiracional para 3D AAA.

Leia:

- `ROADMAP.md` para a visao resumida;
- `docs/ENGINE_VERSION_ROADMAP.md` para a progressao completa;
- `docs/CODEX_SUBAGENT_STRATEGY.md` para a estrategia de Codex, MCP, skills e subagentes.

## O que o engine ja consegue fazer visualmente

- gerar `RenderSnapshot v1` deterministico a partir de uma cena;
- gerar `Render SVG v1` textual e deterministico;
- gerar `VisualRegressionBaselineReport v1` por hash/campos deterministas, sem screenshot obrigatorio;
- gerar `SVG Demo HTML v1` com SVG inline;
- gerar `Canvas2D Demo v1` com Canvas 2D nativo e sprite loading local opt-in via `Asset Manifest v1`;
- gerar `Browser Playable Demo v1` autocontida com canvas focavel e input local;
- carregar imagens locais opcionais via `Asset Manifest v1` na browser demo, com fallback visual deterministico;
- usar `visual.sprite` para sprite declarativo com fallback `rect`;
- usar `visual.sprite.animation` para animacao sprite declarativa inspecionavel por report;
- usar `tile.layer` para mapas declarativos pequenos expandidos em drawCalls;
- usar `camera.viewport` para aplicar offset `world - camera` nos drawCalls.

## Meta 3 - Gameplay Foundation release-checkpointed

A engine agora avancou para a fundacao de gameplay 2D:

- `collision.bounds` para declarar bounds retangulares;
- `CollisionBoundsReport v1` para inspecionar bounds;
- `CollisionOverlapReport v1` para detectar overlaps AABB;
- `MovementBlockingReport v1` para avaliar tentativas de movimento contra bounds solidos;
- `TileCollisionReport v1` para inspecionar tiles solidos declarados em `tile.layer`;
- `PathfindingGridReport v1` para diagnosticar ocupacao de grids derivados de `tile.layer` e `collision.bounds`;
- blocking opt-in no `run-loop` e na Browser Playable Demo;
- Playable Save/Load Lite browser-local opt-in na Browser Playable Demo;
- Simple HTML Export v1 para gerar um arquivo HTML jogavel autocontido;
- Game Templates v1 com exemplos copiar-e-adaptar para top-down e side-view blocking;
- V1 Small 2D Game Creation Guide / Codex package para criar jogos pequenos por copia/adaptacao;
- V1 Small 2D Release Checkpoint para registrar capacidades, evidencias e validacao canonica;
- cena consolidada `v1-small-2d` para readiness da V1;
- CLI/MCP para inspecao de colisao, overlap, tile collision e blocking;
- testes cross-interface para os reports principais.

Importante: o bloqueio de movimento e tile collision continuam opt-in. O `run-loop` e a Browser Demo preservam o comportamento antigo quando a flag/opcao `movementBlocking` nao e fornecida.

## O que a Meta 2 fechou

- `engine/runtime/`: runtime, contratos internos e CLI;
- `tools/mcp-server/`: servidor MCP local via stdio;
- `scenes/`: cenas pequenas e reproduziveis;
- `fixtures/`: fixtures de input, save, assets e render;
- `schemas/` e `docs/schemas/`: contratos formais versionados;
- `docs/`: handoff, status, contratos e matrizes da Meta 2;
- paridade principal entre runtime, CLI e MCP para fluxos visuais automatizaveis.

## O que a Meta 2 nao cobria

- Pixi, Three, WebGL ou renderer real do engine;
- editor visual;
- servidor;
- pipeline pesado de assets;
- colisao;
- pathfinding;
- chunk streaming;
- animacao avancada;
- multiplayer real;
- captura/input runtime completo fora da Browser Playable Demo local.

A Meta 3 ja adiciona `collision.bounds`, blocking opt-in, Playable Save/Load Lite, Simple HTML Export v1, Game Templates v1, o V1 Small 2D Game Creation Guide / Codex package e o V1 Small 2D Release Checkpoint. Os primeiros incrementos pos-checkpoint iniciam V2 de forma pequena com Audio Lite v1, `Audio Event Bank Manifest v1` report-only com cena/manifesto publicos para bancos e eventos pequenos, Sprite Animation v1 diagnostico consumido de forma visual opt-in na Browser Demo para sprites asset-backed e Portable HTML Export v2 com assets inline e `Sprite Animation v1` no export portatil.

Prefab System v1 agora inicia V2 com resolucao minima de `entity.prefab` por arquivo local, report diagnostico cross-interface e `Prefab Usage Report v2` com rastreabilidade por path/origem/override sem nested prefab. `entity.prefab` continua relativo a cena, exige alvo `.prefab.json` e rejeita URL, traversal e paths absolutos/UNC; Render SVG, SVG Demo HTML, Canvas2D Demo, Simple HTML Export e Portable HTML Export tambem falham de forma previsivel nesses casos. UI System v1 agora adiciona `ui.screen` declarativo com arvore de widgets, report cross-interface, consumo visual opt-in na Browser Demo/export por overlay passivo e uma fixture publica de telas pequenas em `scenes/ui-production-screens.scene.json`, preservando HUD Lite como diagnostico local. `UiNavigationFocusReport v1` deriva foco/navegacao sequencial report-only de `UiSystemReport v1` em runtime/CLI/MCP, sem mutar `ui.screen`, Browser Demo/export, `RenderSnapshot v1`, loop, replay ou savegame. `UiActionSemanticsReport v1` agora adiciona `ui.action.semantics` opt-in co-localizado com `ui.screen`, com `initialFocusWidgetId` e `actions[]` autorados, fixture publica em `scenes/ui-action-semantics.scene.json` e runtime/CLI/MCP alinhados, preservando `UiNavigationFocusReport v1` como heuristica derivada e mantendo Browser Demo/export passivos. `UiLocalScreenStateReport v1` agora explicita estado local minimo de telas em runtime/CLI/MCP como report opt-in e report-only, derivado de `UiSystemReport v1`, `UiNavigationFocusReport v1` e `UiActionSemanticsReport v1`, sem novo componente de cena, sem mutar os contratos anteriores e sem consumo no Browser Demo/export. `UiInputStepReport v1` agora fecha o primeiro passo local de navegacao/ativacao de UI como report opt-in, derivado de `InputIntent v1`, `UiActionSemanticsReport v1` e `UiLocalScreenStateReport v1`, ainda sem consumo interativo naquele slice. `UiExplicitInput v1` e `UiExplicitInputStepReport v1` agora separam input UI explicito (`navigate`/`activate`) de `InputIntent v1`, com runtime/CLI/MCP e fixtures proprias em `fixtures/ui-input/`. Browser UI Input Preview v1 agora consome essas actions de UI so na Browser Demo com `--ui-system --ui-input-preview`, mantendo exports passivos e sem tocar loop, replay, savegame ou `RenderSnapshot v1`. Audio Browser Preview v1 agora consome `AudioEventBankReport v1` so na Browser Demo com `--audio-event-bank`, cues locais browser-only para seis eventos pequenos, budget de HTML guardado e exports ainda passivos. `AssetManifestValidationReport v1` agora expoe validacao direta minima de manifesto em runtime/CLI/MCP com erro previsivel para arquivo ausente e JSON malformado, sem mutar `RenderSnapshot v1`. `VisualRegressionBaselineReport v1` fecha uma linha minima de regressao visual estrutural por hashes de `RenderSnapshot v1` e `Render SVG v1`, sem pixel-diff obrigatorio. `SceneTransitionReport v1` fecha o primeiro slice multi-cena por dois paths explicitos em runtime/CLI/MCP. `Scene Composition Manifest v1` fecha a composicao multi-cena minima por manifesto externo com `entryScene` e refs explicitas. `PathfindingGridReport v1` fecha a primeira superficie de navegacao report-only por grid, derivada de `tile.layer` e `collision.bounds`, sem mutar `Scene Document v1`, `SceneValidationReport v1`, loop, render, Browser Demo, exports ou savegame. `AtlasMaterialManifestReport v1` fecha o primeiro contrato atlas/material, ancorado em `Asset Manifest v1`, com regioes, materiais e bindings sprite/tile validados em runtime/CLI/MCP; Browser Demo e Portable HTML Export v2 agora consomem sprites atlas-backed por `visual.sprite.fields.atlasBindingId` opt-in, com sideband `metadata.atlasMaterial` versionado/hash, sem mutar `RenderSnapshot v1`.

## Comandos CLI principais

- `run-v2-game` executa as ações do pack H09 com save opcional.
- `export-v2-game` gera o jogo H09 em HTML portátil.

- `validate-scene`: valida preflight minimo de cena para `SceneValidationReport v1` (arquivo/JSON e systems conhecidos)
- `validate-scene-strict`: valida schema, systems, invariantes e prefab com `SceneStrictValidationReport v1` opt-in
- `validate-asset-manifest`: valida um arquivo `Asset Manifest v1` diretamente
- `inspect-atlas-material-manifest`: inspeciona um manifesto atlas/material ancorado em `Asset Manifest v1`
- `validate-input-intent`: valida InputIntent v1
- `keyboard-to-input-intent`: traduz teclas declaradas para InputIntent v1
- `validate-ui-explicit-input`: valida UiExplicitInput v1
- `keyboard-to-ui-explicit-input`: traduz teclas declaradas para UiExplicitInput v1
- `plan-loop`: planeja execucao sem rodar handlers
- `run-loop`: executa loop headless com suporte opt-in a input intent e keyboard script
- `run-replay` e `run-replay-artifact`: executam replay deterministico
- `inspect-state` e `simulate-state`: inspecao e simulacao opt-in de estado
- `inspect-collision-bounds`: inspeciona bounds de colisao
- `inspect-collision-overlaps`: detecta overlaps AABB
- `inspect-tile-collision`: inspeciona tiles solidos declarados em `tile.layer`
- `inspect-pathfinding-grid`: inspeciona ocupacao de grids para pathfinding report-only
- `inspect-movement-blocking`: avalia tentativa de movimento contra colisao solida
- `validate-prefab`: valida um arquivo `.prefab.json` diretamente
- `inspect-prefab-usage`: inspeciona composicao declarativa de `entity.prefab`
- `inspect-prefab-usage-v2`: inspeciona composicao declarativa de `entity.prefab` com rastreabilidade por path/origem/override
- `inspect-audio-lite`: inspeciona clips e triggers declarativos de Audio Lite v1
- `inspect-audio-event-bank`: inspeciona um manifesto externo de bancos/eventos ancorado em `audio.clip`
- `inspect-ui-system`: inspeciona screens declarativas e arvores de widgets de UI System v1
- `inspect-ui-navigation-focus`: inspeciona foco/navegacao sequencial report-only derivados de UI System v1
- `inspect-ui-action-semantics`: inspeciona semantica autorada de acao/foco em `ui.action.semantics`
- `inspect-ui-local-screen-state`: inspeciona estado local minimo de telas derivado de UI System, UI Navigation/Focus e UI Action Semantics
- `inspect-ui-input-step`: inspeciona um passo local de input de UI a partir de `InputIntent v1`
- `inspect-ui-explicit-input-step`: inspeciona um passo local de input UI explicito a partir de `UiExplicitInput v1`
- `inspect-sprite-animation`: inspeciona animacoes declarativas de Sprite Animation v1
- `inspect-scene-transition`: inspeciona uma transicao explicita entre duas cenas por path
- `inspect-scene-composition`: inspeciona um manifesto externo de composicao multi-cena
- `inspect-visual-regression-baseline`: gera VisualRegressionBaselineReport v1 por hashes de RenderSnapshot/SVG
- `export-portable-html-game`: escreve HTML jogavel portatil com assets inline e Sprite Animation opt-in
- `save-state` e `load-save`: persistencia minima de State Snapshot v1
- `render-snapshot`: gera RenderSnapshot v1
- `render-svg`: gera SVG textual deterministico
- `render-svg-demo`: gera HTML estatico com SVG inline
- `render-canvas-demo`: gera HTML estatico com Canvas 2D e sprite loading local opt-in via `--asset-manifest`
- `render-browser-demo`: gera HTML interativo minimo com Canvas 2D, teclado local, fallback de sprites, blocking local opt-in, HUD Lite opt-in, Playable Save/Load Lite opt-in, Audio Lite opt-in, Audio Browser Preview opt-in via `--audio-event-bank`, Sprite Animation opt-in, UI System opt-in e Browser UI Input Preview opt-in
- `export-html-game`: escreve um HTML jogavel autocontido com opcoes da Browser Demo, incluindo Audio Lite e UI System opt-in

## Tools MCP principais

- `run_v2_game`
- `export_v2_game`

- `validate_scene`
- `validate_scene_strict`
- `validate_asset_manifest`
- `inspect_atlas_material_manifest`
- `validate_input_intent`
- `validate_ui_explicit_input`
- `validate_prefab`
- `keyboard_to_input_intent`
- `keyboard_to_ui_explicit_input`
- `validate_save`
- `save_state_snapshot`
- `load_save`
- `emit_world_snapshot`
- `inspect_scene_transition`
- `inspect_scene_composition`
- `render_snapshot`
- `render_svg`
- `inspect_visual_regression_baseline`
- `render_canvas_demo`
- `render_browser_demo`
- `export_html_game`
- `export_portable_html_game`
- `plan_loop`
- `run_loop`
- `run_replay`
- `run_replay_artifact`
- `inspect_state`
- `simulate_state`
- `inspect_collision_bounds`
- `inspect_collision_overlaps`
- `inspect_tile_collision`
- `inspect_pathfinding_grid`
- `inspect_movement_blocking`
- `inspect_prefab_usage`
- `inspect_prefab_usage_v2`
- `inspect_audio_lite`
- `inspect_audio_event_bank`
- `inspect_ui_system`
- `inspect_ui_navigation_focus`
- `inspect_ui_action_semantics`
- `inspect_ui_local_screen_state`
- `inspect_ui_input_step`
- `inspect_ui_explicit_input_step`
- `inspect_sprite_animation`

Observacao: `render-svg-demo` e um fluxo de CLI/runtime. A Meta 2 nao define uma tool MCP dedicada para a demo HTML de SVG.

## Fluxo visual minimo

1. Validar a cena com `validate-scene` ou `validate_scene`.
2. Gerar o contrato visual com `render-snapshot` ou `render_snapshot`.
3. Serializar uma saida textual com `render-svg` ou `render_svg`.
4. Gerar um baseline estrutural com `inspect-visual-regression-baseline` ou `inspect_visual_regression_baseline`.
5. Gerar demos HTML com `render-svg-demo`, `render-canvas-demo` ou `render-browser-demo`.
6. Usar `--asset-manifest` ou `assetManifestPath` apenas quando a cena declarar sprites locais.
7. Para entregar um arquivo jogavel simples, usar `export-html-game`.

## Exemplos minimos

```bash
# validar cena
node ./engine/runtime/src/cli.mjs validate-scene ./scenes/tutorial.scene.json --json

# validar asset manifest diretamente
node ./engine/runtime/src/cli.mjs validate-asset-manifest ./fixtures/assets/valid.asset-manifest.json --json

# executar loop headless
node ./engine/runtime/src/cli.mjs run-loop ./scenes/tutorial.scene.json --ticks 3 --seed 42 --json

# executar loop headless com blocking opt-in
node ./engine/runtime/src/cli.mjs run-loop ./engine/runtime/test/fixtures/movement-blocking-loop-blocked.scene.json --ticks 1 --movement-blocking --input-intent ./fixtures/input/move-player-right.intent.json --json

# gerar RenderSnapshot v1
node ./engine/runtime/src/cli.mjs render-snapshot ./scenes/tutorial.scene.json --tick 4 --width 320 --height 180 --json

# gerar SVG deterministico
node ./engine/runtime/src/cli.mjs render-svg ./scenes/tutorial.scene.json --tick 4 --width 320 --height 180 --json

# gerar baseline visual estrutural
node ./engine/runtime/src/cli.mjs inspect-visual-regression-baseline ./scenes/v1-small-2d.scene.json --json

# inspecionar transicao explicita entre duas cenas
node ./engine/runtime/src/cli.mjs inspect-scene-transition ./engine/runtime/test/fixtures/scene-transition-source.scene.json ./engine/runtime/test/fixtures/scene-transition-target.scene.json --json

# inspecionar composicao multi-cena por manifesto externo
node ./engine/runtime/src/cli.mjs inspect-scene-composition ./engine/runtime/test/fixtures/scene-composition/three-scene-composition.manifest.json --json

# inspecionar grid de pathfinding report-only
node ./engine/runtime/src/cli.mjs inspect-pathfinding-grid ./engine/runtime/test/fixtures/pathfinding-grid-basic.scene.json --json

# gerar demo HTML estatica com SVG inline
node ./engine/runtime/src/cli.mjs render-svg-demo ./scenes/tutorial.scene.json --tick 4 --width 320 --height 180 --out ./tmp/tutorial-svg-demo.html --json

# gerar demo HTML estatica com Canvas 2D e sprite loading local opt-in
node ./engine/runtime/src/cli.mjs render-canvas-demo ./scenes/tutorial.scene.json --tick 4 --width 320 --height 180 --asset-manifest ./fixtures/assets/valid.asset-manifest.json --out ./tmp/tutorial-canvas-demo.html --json

# gerar Browser Playable Demo com input local
node ./engine/runtime/src/cli.mjs render-browser-demo ./scenes/tutorial.scene.json --tick 4 --width 320 --height 180 --out ./tmp/tutorial-browser-demo.html --json

# gerar Browser Playable Demo com blocking local opt-in
node ./engine/runtime/src/cli.mjs render-browser-demo ./engine/runtime/test/fixtures/movement-blocking-tile-blocked.scene.json --movement-blocking --out ./tmp/tile-blocking-browser-demo.html --json

# gerar Browser Playable Demo da cena consolidada V1 small 2D com HUD Lite opt-in
node ./engine/runtime/src/cli.mjs render-browser-demo ./scenes/v1-small-2d.scene.json --gameplay-hud --movement-blocking --out ./tmp/v1-small-2d.html --json

# gerar Browser Playable Demo da cena consolidada com export/import local opt-in
node ./engine/runtime/src/cli.mjs render-browser-demo ./scenes/v1-small-2d.scene.json --gameplay-hud --movement-blocking --playable-save-load --out ./tmp/v1-small-2d-save-load.html --json

# gerar Browser Playable Demo com Audio Lite diagnostico opt-in
node ./engine/runtime/src/cli.mjs render-browser-demo ./engine/runtime/test/fixtures/audio-lite-sfx.scene.json --audio-lite --out ./tmp/audio-lite-browser-demo.html --json

# inspecionar manifesto publico de bancos/eventos de audio
node ./engine/runtime/src/cli.mjs inspect-audio-event-bank ./scenes/audio-game-feedback.audio-event-bank.json --json

# gerar Browser Playable Demo com Audio Browser Preview v1 local opt-in
node ./engine/runtime/src/cli.mjs render-browser-demo ./scenes/audio-game-feedback.scene.json --audio-event-bank ./scenes/audio-game-feedback.audio-event-bank.json --out ./tmp/audio-browser-preview.html --json

# inspecionar UI System v1 declarativo
node ./engine/runtime/src/cli.mjs inspect-ui-system ./scenes/ui-production-screens.scene.json --json

# inspecionar foco/navegacao report-only derivados de UI System v1
node ./engine/runtime/src/cli.mjs inspect-ui-navigation-focus ./scenes/ui-production-screens.scene.json --json

# inspecionar semantica autorada de acao/foco em UI
node ./engine/runtime/src/cli.mjs inspect-ui-action-semantics ./scenes/ui-action-semantics.scene.json --json

# inspecionar estado local minimo de telas em UI
node ./engine/runtime/src/cli.mjs inspect-ui-local-screen-state ./scenes/ui-action-semantics.scene.json --json

# inspecionar um passo local de input de UI
node ./engine/runtime/src/cli.mjs inspect-ui-input-step ./scenes/ui-action-semantics.scene.json --input-intent ./fixtures/input/move-player-right.intent.json --json

# validar input UI explicito e inspecionar um passo local separado de InputIntent v1
node ./engine/runtime/src/cli.mjs validate-ui-explicit-input ./fixtures/ui-input/navigate-next.ui-explicit-input.json --json
node ./engine/runtime/src/cli.mjs inspect-ui-explicit-input-step ./scenes/ui-action-semantics.scene.json --ui-explicit-input ./fixtures/ui-input/navigate-next.ui-explicit-input.json --json

# gerar Browser Playable Demo consumindo UI System v1 como telas pequenas passivas
node ./engine/runtime/src/cli.mjs render-browser-demo ./scenes/ui-production-screens.scene.json --ui-system --out ./tmp/ui-production-browser-demo.html --json

# gerar Browser Playable Demo com preview local opt-in de input UI
node ./engine/runtime/src/cli.mjs render-browser-demo ./scenes/ui-action-semantics.scene.json --ui-system --ui-input-preview --out ./tmp/ui-input-preview-browser-demo.html --json

# inspecionar Sprite Animation v1 declarativo
node ./engine/runtime/src/cli.mjs inspect-sprite-animation ./engine/runtime/test/fixtures/sprite-animation-idle.scene.json --json

# gerar Browser Playable Demo consumindo Sprite Animation v1 em sprites asset-backed
node ./engine/runtime/src/cli.mjs render-browser-demo ./engine/runtime/test/fixtures/sprite-animation-idle.scene.json --asset-manifest ./fixtures/assets/valid.asset-manifest.json --sprite-animation --out ./tmp/sprite-animation-browser-demo.html --json

# exportar HTML portatil com assets inline e Sprite Animation v1
node ./engine/runtime/src/cli.mjs export-portable-html-game ./engine/runtime/test/fixtures/sprite-animation-idle.scene.json --asset-manifest ./fixtures/assets/valid.asset-manifest.json --sprite-animation --out ./tmp/sprite-animation-portable-export.html --json

# gerar Browser Playable Demo consumindo Atlas/Material Manifest v1 sprite-only
node ./engine/runtime/src/cli.mjs render-browser-demo ./engine/runtime/test/fixtures/atlas-material/atlas-sprite-consumption.scene.json --atlas-material-manifest ./engine/runtime/test/fixtures/atlas-material/starter.atlas-material.json --out ./tmp/atlas-browser-demo.html --json

# exportar HTML portatil com atlas sprite inline
node ./engine/runtime/src/cli.mjs export-portable-html-game ./engine/runtime/test/fixtures/atlas-material/atlas-sprite-consumption.scene.json --atlas-material-manifest ./engine/runtime/test/fixtures/atlas-material/starter.atlas-material.json --out ./tmp/atlas-portable-export.html --json

# exportar HTML portatil com UI Production Screens v1
node ./engine/runtime/src/cli.mjs export-portable-html-game ./scenes/ui-production-screens.scene.json --ui-system --out ./tmp/ui-production-portable.html --json

# inspecionar Prefab Usage Report v2 com rastreabilidade de origem e override
node ./engine/runtime/src/cli.mjs inspect-prefab-usage-v2 ./scenes/prefab-instanced.scene.json --json

# exportar um HTML jogavel simples da cena consolidada V1 small 2D
node ./engine/runtime/src/cli.mjs export-html-game ./scenes/v1-small-2d.scene.json --movement-blocking --gameplay-hud --playable-save-load --audio-lite --ui-system --out ./tmp/v1-small-2d-export.html --json
```

## Validacao obrigatoria

```bash
npm test
npm run validate:scenes
npm run smoke
```

## Estrutura rapida

- `README.md`: panorama atual da Meta 2 visual/interativa
- `docs/CODEX_HANDOFF.md`: orientacao curta para abrir e continuar no Codex
- `docs/STATUS.md`: status consolidado da Meta 3 / V1 Small 2D
- `docs/META2_VISUAL_TEST_MATRIX.md`: matriz runtime/CLI/MCP/testes visuais
- `docs/META2_VISUAL_INTERACTIVE_CHECKLIST.md`: checklist final da Meta 2
- `docs/V1_SMALL_2D_READINESS.md`: gate consolidado da V1 Small 2D
- `docs/V1_SMALL_2D_TEST_MATRIX.md`: matriz runtime/CLI/MCP/testes da cena consolidada
- `docs/BROWSER_PLAYABLE_DEMO_LOCAL_STATE_V1.md`: formato local do Playable Save/Load Lite
- `docs/ASSET_MANIFEST_VALIDATION_REPORT_V1.md`: contrato do report de validacao direta de asset manifest
- `docs/ATLAS_MATERIAL_MANIFEST_V1.md`: contrato do manifesto/report atlas-material e consumo sprite-only opt-in
- `docs/SIMPLE_HTML_EXPORT_V1.md`: contrato do export HTML jogavel simples
- `docs/PREFAB_SYSTEM_V1.md`: contrato do Prefab System v1
- `docs/PREFAB_USAGE_REPORT_V2.md`: contrato do report diagnostico detalhado de prefab
- `docs/PREFAB_VALIDATION_REPORT_V1.md`: contrato do report de validacao direta de prefab
- `docs/SCENE_TRANSITION_V1.md`: contrato do report opt-in de transicao explicita entre duas cenas
- `docs/SCENE_COMPOSITION_MANIFEST_V1.md`: contrato do manifesto externo opt-in de composicao multi-cena
- `docs/PATHFINDING_GRID_V1.md`: contrato do report opt-in de ocupacao de grids para pathfinding
- `docs/UI_SYSTEM_V1.md`: contrato do UI System v1
- `docs/UI_NAVIGATION_FOCUS_LITE_V1.md`: contrato report-only de foco/navegacao derivados de UI System v1
- `docs/UI_ACTION_SEMANTICS_LITE_V1.md`: contrato report-only de semantica autorada para `ui.action.semantics`
- `docs/UI_LOCAL_SCREEN_STATE_LITE_V1.md`: contrato do report opt-in de estado local minimo de telas
- `docs/UI_INPUT_STEP_LITE_V1.md`: contrato do report opt-in para passo local de input de UI
- `docs/UI_EXPLICIT_INPUT_LITE_V1.md`: contrato de input UI explicito separado de `InputIntent v1`
- `docs/UI_EXPLICIT_INPUT_STEP_LITE_V1.md`: contrato do report opt-in para passo local com `UiExplicitInput v1`
- `docs/UI_REGRESSION_MATRIX_V1.md`: matriz curta de regressao para input UI local e passividade de Browser Demo/export
- `docs/BROWSER_UI_INPUT_PREVIEW_V1.md`: contrato do preview local opt-in de input UI na Browser Demo
- `docs/BROWSER_UI_INPUT_PREVIEW_HARDENING_MATRIX_V1.md`: matriz de hardening do preview local de input UI
- `docs/BROWSER_AUDIO_PREVIEW_V1.md`: contrato do preview local opt-in de bancos/eventos de audio na Browser Demo
- `docs/GAME_TEMPLATES_V1.md`: templates V1 Small 2D copiar-e-adaptar
- `docs/AUDIO_LITE_V1.md`: contrato de Audio Lite v1 diagnostico
- `docs/AUDIO_EVENT_BANK_MANIFEST_V1.md`: contrato report-only de bancos/eventos pequenos acima de `Audio Lite v1`
- `docs/AUDIO_EVENT_BANK_TEST_MATRIX_V1.md`: matriz curta de runtime/CLI/MCP para o manifesto de bancos/eventos
- `docs/SPRITE_ANIMATION_V1.md`: contrato de Sprite Animation v1 diagnostico e consumo visual opt-in na Browser Demo
- `docs/PORTABLE_HTML_EXPORT_V2.md`: contrato do export portatil v2 com assets inline e Sprite Animation opt-in
- `docs/V2_GAP_AUDIT.md`: auditoria historica das lacunas V2; continuidade vigente no handoff
- `docs/V1_SMALL_2D_GAME_CREATION_GUIDE.md`: fluxo Codex-first para criar um jogo pequeno 2D
- `docs/V1_SMALL_2D_GAME_CREATION_CHECKLIST.md`: checklist de validacao para jogos criados a partir dos templates
- `docs/codex-packages/V1_SMALL_2D_CREATE_GAME_PACKAGE.md`: pacote de prompt para Codex
- `docs/V1_SMALL_2D_RELEASE_CHECKPOINT.md`: checkpoint de release da V1 Small 2D
- `docs/V1_SMALL_2D_CAPABILITY_MATRIX.md`: matriz de capacidades e evidencias da V1 Small 2D
- `docs/V1_SMALL_2D_RELEASE_VALIDATION.md`: sequencia canonica de validacao de release

## Primeira leitura recomendada

1. `README.md`
2. `docs/CODEX_HANDOFF.md`
3. `SPEC.md`
4. `docs/module-contracts.md`
5. `schemas/`
