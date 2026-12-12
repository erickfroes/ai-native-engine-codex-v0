# Engine Version Roadmap

Em 2026-12-12, [Meta 4 demonstrada em pequenos jogos 2D](V2_META4_EXIT_AUDIT.md) e [primeiro experimento de câmera V3](AAA_3D_PRODUCTION_PLAN.md) validado sem renderização. Os marcos anteriores abaixo preservam o histórico.

Este documento define a progressao da engine por versoes de produto, da V1 voltada a jogos pequenos ate uma visao futura de engine 3D AAA.

A engine e **AI-native**: cada versao deve ser construida de modo que Codex e subagentes consigam entender, validar, modificar e testar o projeto com baixo risco.

Use o [plano de produção 3D](AAA_3D_PRODUCTION_PLAN.md) para os cenários de aceitação e o [guia de integração](CODEX_ENGINE_INTEGRATION.md) para o ciclo de desenvolvimento e a distribuição do projeto. Cada avanço requer evidência no projeto de referência. Os orçamentos de exemplo permanecem hipóteses até medição por alvo.

## Principios permanentes

- Contratos antes de implementacao.
- Dados versionados antes de comportamento complexo.
- Runtime antes de CLI/MCP.
- CLI/MCP antes de workflows manuais.
- Cross-interface antes de considerar uma feature fechada.
- Docs curtas antes de handoff.
- Subagentes sempre que houver paralelismo natural.
- Nenhum backend grafico deve acoplar gameplay.
- Nenhum editor deve ser GUI-only; sempre deve existir caminho automatizavel.

## V0 - Base AI-native headless e visual minima

Status: concluida pela Meta 1 e Meta 2.

Capacidades:

- validacao de cenas;
- loop headless;
- InputIntent e keyboard scripts;
- save/load minimo;
- RenderSnapshot, SVG, Canvas2D e Browser demo;
- Asset Manifest, visual.sprite, tile.layer e camera.viewport;
- CLI/MCP e testes cross-interface.

Uso esperado:

- validar a arquitetura;
- criar prototipos pequenos;
- permitir que Codex evolua o engine com seguranca.

## V1 - Jogos pequenos 2D

Objetivo: permitir criar jogos pequenos 2D completos.

Capacidades alvo:

- `collision.bounds` concluido;
- CollisionBoundsReport v1 concluido;
- CollisionOverlapReport v1 concluido;
- MovementBlockingReport v1 concluido e endurecido;
- Tile Collision v1 concluido;
- movimento bloqueado opt-in no `run-loop`;
- Browser Demo com blocking real;
- V1 Small 2D readiness gate com cena consolidada;
- Browser Gameplay HUD Lite opt-in;
- hardening de exemplos jogaveis pequenos;
- Playable Save/Load Lite browser-local opt-in;
- Simple HTML Export v1;
- Game Templates v1;
- V1 Small 2D Game Creation Guide / Codex package;
- V1 Small 2D Release Checkpoint;
- UI System v1 entregue como contrato declarativo/report de V2, consumo visual opt-in na Browser Demo/export e fixture publica de telas pequenas de producao;
- UI Navigation/Focus Lite v1 entregue como report-only derivado de `UiSystemReport v1`, sem consumo visual ou estado persistido;
- UI Action Semantics Lite v1 entregue como contrato autorado/report-only por `ui.action.semantics`, sem consumo visual, estado persistido ou mutacao de `UiNavigationFocusReport v1`;
- UI Local Screen State Lite v1 entregue como report-only opt-in derivado de `UiSystemReport v1`, `UiNavigationFocusReport v1` e `UiActionSemanticsReport v1`, sem novo componente de cena e sem consumo no Browser Demo/export;
- UI Input Step Lite v1 entregue como report-only opt-in derivado de `InputIntent v1`, `UiActionSemanticsReport v1` e `UiLocalScreenStateReport v1`, sem consumo interativo, sem mutar `InputIntent v1` e sem tocar loop/savegame;
- UI Explicit Input Lite v1 entregue como contrato externo de `navigate`/`activate` e `UiExplicitInputStepReport v1`, separado de `InputIntent v1`, com runtime/CLI/MCP e sem consumo interativo naquele slice;
- Browser UI Input Preview v1 entregue como consumo local opt-in de `navigate`/`activate` so na Browser Demo, mantendo exports, loop, replay, savegame e `RenderSnapshot v1` passivos;
- Audio Browser Preview v1 entregue como consumo local opt-in de `AudioEventBankReport v1` so na Browser Demo, mantendo `Audio Lite v1` e exports HTML passivos;
- Audio Lite v1 como primeiro pacote incremental pos-checkpoint;
- Audio Event Bank Manifest v1 como contrato externo report-only para bancos/eventos pequenos acima de `Audio Lite v1`;
- Sprite Animation v1 concluido como diagnostico declarativo runtime/CLI/MCP;
- `AssetManifestValidationReport v1` concluido como validacao direta minima de manifesto em runtime/CLI/MCP, com report versionado e erros previsiveis;
- `entity.prefab` agora endurece refs com extensao errada, traversal, URL e paths absolutos/UNC, falhando de forma previsivel fora do contrato v1 tambem em Render SVG, SVG Demo HTML, Canvas2D Demo, Simple HTML Export e Portable HTML Export;
- `SceneTransitionReport v1` concluido como diagnostico opt-in entre dois paths de cena explicitos, sem mutar Scene Document, loop ou savegame;
- `Scene Composition Manifest v1` concluido como manifesto externo opt-in com `entryScene`, refs explicitas e report runtime/CLI/MCP;
- `Pathfinding Grid v1` concluido como report-only opt-in derivado de `tile.layer` e `collision.bounds`;
- `Atlas/Material Manifest v1` concluido como manifesto opt-in ancorado em `Asset Manifest v1`, com consumo sprite-only na Browser Demo e Portable HTML Export v2;
- `Atlas Region Binding Contract v1` concluido para sprites via `visual.sprite.fields.atlasBindingId`, com sideband versionado/hash e tiles mantidos report-only;
- save/load jogavel formal futuro, se ainda necessario;
- release checkpoint V1 Small 2D concluido como gate de fechamento.

Codex/subagentes:

- `gameplay_worker` implementa mecanicas;
- `qa_contract_auditor` revisa schemas, fixtures e CLI/MCP;
- `perf_auditor` verifica determinismo e custo;
- `render_architect` revisa impacto visual.

Criterio de saida:

- um jogo 2D pequeno pode ser criado, testado, salvo/carregado e exportado.
- V1 permanece aberta para bugfix, hardening e compatibilidade, enquanto V2 inicia de forma incremental.

## V2 - 2D/2.5D indie production

Objetivo: aumentar escala e conforto para jogos pequenos de producao indie.

Gate previo de qualidade: a fila de [ENGINE_HARDENING_PLAN.md](ENGINE_HARDENING_PLAN.md) consolidou integridade de estado, schemas, registro de systems, validacao estrita de cenas, argumentos MCP, preview de audio, leituras de assets, save e ordenacao de replay (H01-H08). H07 passou na [CI de e32bff4](https://github.com/erickfroes/ai-native-engine-codex-v0/actions/runs/49014197822). H09 demonstrou **Lantern Trail**, jogo de duas cenas com transicao operacional, save/load e export portatil, validado em CLI/MCP e Chrome real. A [matriz de regressao V2](V2_REGRESSION_MATRIX.md) fixou baselines visuais estruturais/bytes e casos negativos do jogo; o [guia de adaptacao](V2_LANTERN_TRAIL_ADAPTATION_GUIDE.md) reproduziu uma variante. A [auditoria da Meta 4](V2_META4_EXIT_AUDIT.md) manteve os tres criterios de saida abertos naquele checkpoint; a divergencia pack↔marcador foi fechada no loader H09 antes de ampliar authoring.

A [prova posterior de autoria repetivel](V2_REPEATABLE_AUTHORING_PROOF.md) fechou o segundo criterio no escopo declarativo, com skill, prefab, duas cenas, MCP e efeito no loop. Correio da Lua ampliou a prova de jogo integrado. A [matriz](V2_REGRESSION_MATRIX.md) ainda precisa de evidência de estabilidade prolongada.

Capacidades alvo:

- prefab/templates;
- scene transition report e scene composition minima concluidos como diagnosticos; transicao operacional demonstrada no jogo H09;
- UI system v1 e telas pequenas de producao com `ui.screen`;
- audio v1;
- sprite animation v1;
- particle-lite;
- atlas/material manifest concluido com consumo visual sprite-only opt-in e binding explicito de sprites; tiles permanecem report-only ate contrato proprio;
- editor-lite automatizavel;
- asset pipeline repetivel;
- visual regression;
- build/export workflow.

Codex/subagentes:

- `asset_pipeline_architect` governa assets, atlas e manifests;
- `tooling_editor_architect` governa editor-lite e UX de tooling;
- `docs_handoff_auditor` mantem handoffs e guias de criacao de jogos;
- catálogo operacional de 19 skills locais em [ENGINE_SKILLS_PACKAGE.md](ENGINE_SKILLS_PACKAGE.md), com autoria de UI/audio, composicao de cenas, auditoria de readiness e ciclo de continuidade; o plugin oferece duas skills separadas. `author-ui-screen` orienta contratos/report/preview existentes, nao adiciona interatividade de export ou save canonico de UI.

Ampliacao de skills/docs/tooling fechada em 2026-10-13: 16 locais + bootstrap separado, estrutura/quick validator, selecao cega 24/24, dois cenarios somente leitura, tooling 68/68, suite/smoke 1032/1032 e cenas 13/13 passaram localmente; evidencias em [ENGINE_SKILLS_EVALUATION.md](ENGINE_SKILLS_EVALUATION.md). Esse pacote nao fechou os criterios 1/3 da Meta 4, browser real do corredor ou H07 hospedado; historico de 2026-09-27 permanece identificado.

A [verificação do corredor](V2_AUTHORING_BROWSER_VERIFICATION.md) passou em sete casos, incluindo export portátil com sprites e estado local. O achado de concorrência H08 foi tratado na [publicação dos saves](STATE_SNAPSHOT_V1.md). H07 foi confirmado no GitHub Actions.

Gate de demonstracao H09:

- [x] H09: um jogo 2D pequeno demonstra iniciar -> jogar -> trocar cena -> salvar/carregar -> exportar, com menu/HUD, cue sintetizado e sprite; CLI/MCP e navegador real validam o fluxo e o artefato exportado. Ver `docs/V2_INTEGRATED_GAME_H09.md`. Isto nao fecha os demais criterios de producao da V2.

## V3 - 3D indie

Objetivo: introduzir 3D de forma controlada.

Capacidades alvo:

- Scene3D Document v1;
- transform 3D;
- camera 3D;
- glTF import minimo;
- mesh/material manifest;
- lighting basico;
- collision 3D simples;
- animation clip lite;
- navigation graph/navmesh inicial;
- WebGPU ou backend 3D escolhido.

Codex/subagentes:

- `render_architect` lidera escolhas de backend e frame graph inicial;
- `asset_pipeline_architect` lidera glTF/material validation;
- `engine_architect` verifica acoplamento entre 2D/3D;
- `perf_auditor` cria budgets iniciais de draw calls/frame time.

Criterio de saida:

- Reproduzir a sala 3D com mesh, material, câmera, iluminação e colisão. Comparar simulação headless e renderizada, rejeitar assets inválidos e preservar a V1.

## V4 - AA runtime/editor

Objetivo: tornar a engine produtiva para equipe pequena.

Capacidades alvo:

- editor visual modular;
- inspector/hierarchy/scene view;
- prefab system;
- material editor;
- animation graph inicial;
- terrain/level tools;
- profiler;
- build pipeline;
- plugin Codex do engine;
- MCP domain tools para editor, assets, profiling e tests.

Codex/subagentes:

- `tooling_editor_architect` governa editor;
- `qa_contract_auditor` governa regressao;
- `netcode_architect` entra em multiplayer/replication;
- `engine_architect` revisa boundaries de modulo;
- skills especializadas por vertical de jogo.

Criterio de saida:

- Uma equipe pequena produz um jogo AA limitado. Repetir edição, conflito, undo/redo e build por editor e automação, incluindo instalação limpa da integração Codex.

## V5 - 3D advanced / large games

Objetivo: ampliar performance, mundo e pipeline.

Capacidades alvo:

- renderer com frame graph;
- PBR robusto;
- sombras avancadas;
- streaming de mundo;
- LOD;
- navmesh robusto;
- multiplayer server-authoritative;
- cinematic tools iniciais;
- asset pipeline com cache e import incremental.

Codex/subagentes:

- subagentes por dominio devem rodar em paralelo em worktrees separados;
- MCP deve expor profiling, screenshot comparison, asset validation, shader validation e networking simulation;
- skills devem transformar workflows repetidos em instrucoes permanentes.

Criterio de saida:

- Em projeto grande, repetir a travessia sob carga com cache frio e quente. Medir CPU, GPU, RAM, VRAM e pausas por alvo, registrar a comparação e provar recuperação. Esta etapa precede V6.

## V6 - Caminho AAA 3D

Objetivo aspiracional de longo prazo.

Capacidades alvo:

- renderer multi-backend;
- PBR completo e iluminacao avancada;
- animation/skeletal system robusto;
- ferramentas cinematograficas;
- multiplayer e streaming em larga escala;
- editor multiusuario;
- pipeline profissional de assets;
- QA e performance automatics;
- integracao Codex/subagentes como parte do workflow de equipe.

Criterio realista:

- AAA nao e apenas grafico. Exige editor, pipeline, conteudo, QA, performance, build, plataforma, documentacao, suporte e equipe.
- A engine só deve perseguir V6 depois que V1–V5 forem demonstradas com projetos reais.
- Homologar um título em cada plataforma declarada com patch e recuperação testados. Validar fora do checkout da engine o pacote de autoria, as skills e o MCP mantidos pela equipe.

## Linha de trabalho atual recomendada

A partir do estado atual, seguir:

1. Manter `Atlas Region Consumption v1`, `Atlas Region Binding Contract v1`, `Pathfinding Grid v1`, `Scene Composition Manifest v1`, `SceneTransitionReport v1`, `VisualRegressionBaselineReport v1`, `AssetManifestValidationReport v1`, `UI Local Screen State Lite v1`, `UI Input Step Lite v1`, `UI Explicit Input Lite v1`, `Browser UI Input Preview v1`, `Browser UI Input Preview Hardening Matrix v1` e `entity.prefab` v1 apenas em bugfix/compatibilidade.
2. Preservar autoria Codex-first e baselines do corredor. Retomar o menor recorte pelo [handoff](CODEX_HANDOFF.md).
3. Preservar o gate H07 e as regressoes H08/H09. Manter editor-lite, particle-lite, route solving e 3D indie subordinados aos criterios restantes da V2.
