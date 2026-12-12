# STATUS - Engine AI-native

## Estado atual

**Auditoria de 2026-12-08** — A V1 2D mantém o checkpoint. A autoria declarativa foi comprovada. O jogo integrado de produção e a matriz ampla seguem abertos. O [plano V2–V6](AAA_3D_PRODUCTION_PLAN.md) especifica provas futuras. Não há renderer 3D operacional demonstrado.

O [pacote Codex](CODEX_ENGINE_INTEGRATION.md) inclui 19 skills locais, duas de plugin e o servidor com 46 ferramentas. A [avaliação](ENGINE_SKILLS_EVALUATION.md) separa a execução stdio da descoberta pelo cliente com transporte explícito. O plugin de duas skills foi instalado e removido em perfil temporário. Permanecem pendentes CI hospedada, instalação da distribuição com servidor independente do checkout e homologação de produção.

## Histórico de entregas

[Correio da Lua](V2_REGRESSION_MATRIX.md) concluiu dez fases e 336 movimentos no Chrome. O critério 1 da Meta 4 foi demonstrado para jogos pequenos 2D com regras próprias. O critério 3 segue em avaliação. Farol Abissal e Correio da Lua compartilham a validação de rota e o empacotamento de módulos para uso offline.

O [corredor](V2_AUTHORING_BROWSER_VERIFICATION.md) passou em sete casos no Chrome, incluindo dois exports portáteis com PNGs e restauração local. A [matriz](V2_REGRESSION_MATRIX.md) também verifica a integridade do save canônico nas duas cenas. O [diagnóstico H08](STATE_SNAPSHOT_V1.md) reproduziu a disputa no Windows e a fila por destino passou em 30 rodadas. H07 passou na [CI de e32bff4](https://github.com/erickfroes/ai-native-engine-codex-v0/actions/runs/49014197822).

Atualizacao operacional (2026-10-13): pacote de skills fechado com [catalogo](ENGINE_SKILLS_PACKAGE.md) de 16 locais e bootstrap de plugin separado, no ciclo `$continue-engine-slice -> skill de dominio -> $close-engine-slice -> convite`. Fontes OpenAI/skills.sh foram consultadas sem instalar, copiar ou publicar packs externos. Estrutura/quick validator 16 locais + 1 plugin, selecao cega 24/24, tooling 68/68, `skills:next`, cenas 13/13, suite/smoke 1032/1032 e dois cenarios somente leitura passaram localmente. MCP tutorial, diff e links conferidos; limite de symlink de arquivo `EPERM` em [Engine Skills Evaluation](ENGINE_SKILLS_EVALUATION.md). Este pacote nao altera runtime, schemas, cenas ou hashes H09 nem fecha gates de produto; naquele checkpoint, corredor em navegador real e H07 hospedado estavam pendentes.

Atualizacao de continuidade historica (2026-09-27): H01-H06, H08 e **Jogo V2 pequeno integrado (H09)** fechados localmente. A prova Codex-first repetivel acrescentou o corredor fechado/aberto; a matriz V2 fixou um baseline separado para essas cenas e o prefab, com origem de override e movimento bloqueado/livre, sem alterar H09. Gates locais daquele checkpoint: `npm test` e `npm run smoke` 964/964, `validate:scenes` 13/13. O criterio de autoria da Meta 4 esta fechado no escopo declarativo; jogo integrado em escopo de producao e matriz V2 ampla seguem abertos. Naquele checkpoint, o proximo pacote era **verificacao interativa do corredor em navegador real**. A segunda fixture ainda nao cobre save, export H09 ou asset manifest. **CI Quality Gate v1 (H07)** esta configurado e validado localmente; a primeira execucao hospedada depende de push/PR. Evidencias e limites: `docs/V2_REPEATABLE_AUTHORING_PROOF.md`, `docs/V2_REGRESSION_MATRIX.md` e `docs/ENGINE_HARDENING_PLAN.md`.

Historico do pacote documental: seis skills novas, nove skills locais verificadas estruturalmente, 12 casos de selecao e duas investigacoes independentes somente leitura. Naquela entrega: 891 testes, 8/8 cenas, smoke e MCP tutorial aprovados. Evidencias e limites em `docs/ENGINE_SKILLS_EVALUATION.md`. A SPEC original permanece identificada como visao parcialmente aspiracional; a implementacao atual e JavaScript ESM/Node.js, V1 2D.

Compatibilidade H01: payloads comuns mantem bytes/checksum; campos especiais antes perdidos agora sao preservados e mudam o hash. Saves antigos com dados ja descartados carregam se o checksum for valido, sem recuperacao dos campos perdidos; payload preservado com checksum antigo incorreto e rejeitado. O custo de copia/canonicalizacao e as limitacoes da medicao estao no plano de hardening.

A Meta 1 Headless e a Meta 2 Visual/Interativa estao concluidas como bases pequenas, deterministicas e automatizaveis por Codex.

O projeto esta com a Meta 3 em estado **V1 Small 2D release-checkpointed**: colisao, overlap, bloqueio de movimento, colisao com tile layer, Browser Demo com regras reais de gameplay, templates, export HTML simples e workflow Codex-first estao documentados e validados.

Neste ponto, a fundacao de gameplay por entidade e tile ja existe:

- `collision.bounds`;
- CollisionBoundsReport v1;
- CollisionOverlapReport v1;
- MovementBlockingReport v1;
- TileCollisionReport v1;
- blocking opt-in no `run-loop` e na Browser Playable Demo;
- CLI/MCP e runtime para inspecao de bounds, overlaps, tile collision e blocking;
- hardening de bordas do Movement Blocking v1.

## Capacidades consolidadas

- contratos v1 e schemas documentados;
- runtime headless deterministico;
- loop interpretavel;
- InputIntent v1 e KeyboardInputScript v1;
- save/load v1 minimo;
- State Simulation v1 e State Mutation Trace v1;
- RenderSnapshot v1;
- Render SVG v1;
- Canvas2D Demo v1;
- Browser Playable Demo v1;
- Browser Runtime Loop v1;
- Asset Manifest v1;
- AssetManifestValidationReport v1;
- AtlasMaterialManifestReport v1;
- sprite drawCall;
- `visual.sprite`;
- `tile.layer`;
- `camera.viewport`;
- image loading local com fallback;
- `collision.bounds` e CollisionBoundsReport v1;
- CollisionOverlapReport v1;
- MovementBlockingReport v1;
- TileCollisionReport v1;
- Browser Playable Demo movement blocking opt-in;
- Browser Gameplay HUD Lite v1 opt-in;
- Playable Save/Load Lite v1 browser-local opt-in;
- Simple HTML Export v1;
- Game Templates v1 com `top-down-basic` e `side-view-blocking-basic`;
- V1 Small 2D Game Creation Guide / Codex package;
- V1 Small 2D Release Checkpoint;
- Audio Lite v1 como primeiro incremento pos-checkpoint;
- Audio Event Bank Manifest v1 como contrato report-only externo acima de `Audio Lite v1`, com `scenes/audio-game-feedback.scene.json` e `scenes/audio-game-feedback.audio-event-bank.json`;
- Audio Browser Preview v1 como consumo local opt-in de `AudioEventBankReport v1` so na Browser Demo, com `--audio-event-bank`, seis cues pequenos, budget `<= 3 * 1024` e exports passivos;
- UI System v1 como contrato declarativo/report para screens e widget tree, com consumo visual opt-in na Browser Demo/export;
- UI Production Screens v1 com `scenes/ui-production-screens.scene.json`, menu/HUD ativos, pause autoravel inativo, paridade Browser Demo/export e budget de HTML;
- UI Navigation/Focus Lite v1 como report-only derivado de `UiSystemReport v1`, com runtime/CLI/MCP e sem consumo visual;
- UI Action Semantics Lite v1 como contrato autorado/report-only via `ui.action.semantics`, `UiActionSemanticsReport v1` e fixture publica `scenes/ui-action-semantics.scene.json`, sem consumo visual;
- UI Local Screen State Lite v1 como `UiLocalScreenStateReport v1` opt-in/report-only derivado de `UiSystemReport v1`, `UiNavigationFocusReport v1` e `UiActionSemanticsReport v1`, sem novo componente de cena e sem consumo no Browser Demo/export;
- UI Input Step Lite v1 como `UiInputStepReport v1` opt-in/report-only derivado de `InputIntent v1`, `UiActionSemanticsReport v1` e `UiLocalScreenStateReport v1`, sem consumo interativo naquele slice;
- UI Explicit Input Lite v1 como `UiExplicitInput v1` externo e `UiExplicitInputStepReport v1` report-only, separando `navigate`/`activate` de `InputIntent v1`, com runtime/CLI/MCP e sem consumo interativo naquele slice;
- UI Regression Matrix v1 como consolidacao de casos `next/previous/activate`, budgets compactos e passividade de Browser Demo/export para input UI local;
- Browser UI Input Preview v1 como consumo local opt-in de `navigate`/`activate` so na Browser Demo, com `--ui-system --ui-input-preview`, MCP `uiInputPreview`, budget compacto e exports passivos;
- Browser UI Input Preview Hardening Matrix v1 como consolidacao de drift/budget/paridade do preview, com cross-interface dedicado para preview on/off, exports `ui-action-semantics` passivos em runtime/CLI/MCP e rejeicao explicita de `--ui-input-preview` nos exports CLI;
- Sprite Animation v1 como diagnostico declarativo runtime/CLI/MCP, com consumo visual opt-in na Browser Demo para sprites asset-backed;
- Portable HTML Export v2 com assets inline e Sprite Animation v1 opt-in no caminho portatil;
- Prefab System v1 como resolucao declarativa minima e report diagnostico runtime/CLI/MCP;
- Prefab Validation Report v1 como validacao direta de `.prefab.json` em runtime/CLI/MCP;
- Prefab path hardening v1 com erros previsiveis para `entity.prefab` fora de `.prefab.json` ou com traversal, URL e path absoluto/UNC;
- Prefab visual/export negative hardening com cobertura para Render SVG, SVG Demo HTML, Canvas2D Demo, Simple HTML Export e Portable HTML Export em refs inseguras;
- validacao direta de `Asset Manifest v1` em runtime/CLI/MCP com `AssetManifestValidationReport v1`;
- VisualRegressionBaselineReport v1 em runtime/CLI/MCP para regressao visual estrutural por hashes de `RenderSnapshot v1` e `Render SVG v1`;
- SceneTransitionReport v1 em runtime/CLI/MCP para diagnosticar transicao explicita entre duas cenas por path;
- SceneCompositionManifestReport v1 em runtime/CLI/MCP para validar manifesto externo opt-in com `entryScene` e refs explicitas;
- PathfindingGridReport v1 em runtime/CLI/MCP para diagnosticar ocupacao de grids derivados de `tile.layer` e `collision.bounds`;
- AtlasMaterialManifestReport v1 em runtime/CLI/MCP para validar manifesto atlas/material ancorado em `Asset Manifest v1`;
- Atlas Region Consumption v1 sprite-only opt-in na Browser Demo e no Portable HTML Export v2, preservando fallback sem opt-in e `RenderSnapshot v1`;
- Atlas Region Binding Contract v1 para sprites via `visual.sprite.fields.atlasBindingId`, com `metadata.atlasMaterial` versionado/hash e tiles atlas report-only;
- Prefab follow-up baseline sem `components` explicitos em entidade prefab-backed;
- V1 Small 2D Capability Matrix;
- V1 Small 2D Release Validation;
- V1 Small 2D readiness gate com cena consolidada (`docs/V1_SMALL_2D_READINESS.md`);
- V1 Small 2D playable example hardening;
- CLI/MCP para fluxos principais;
- testes cross-interface.

## Foco atual recomendado

1. Manter `Atlas Region Consumption v1`, `Atlas Region Binding Contract v1`, `Pathfinding Grid v1`, `Scene Composition Manifest v1`, `SceneTransitionReport v1`, `VisualRegressionBaselineReport v1`, `AssetManifestValidationReport v1`, `UI Action Semantics Lite v1`, `UI Local Screen State Lite v1`, `UI Input Step Lite v1`, `UI Explicit Input Lite v1`, `Browser UI Input Preview v1`, `Browser UI Input Preview Hardening Matrix v1` e `entity.prefab` v1 apenas em bugfix/compatibilidade.
2. Conferir `npm run codex:progress` e retomar pelo [handoff](CODEX_HANDOFF.md). Preservar o browser do corredor e os testes de concorrência H08.
3. Preservar H01-H08 e seus contratos de save/replay.
4. Preservar o jogo H09 e adiar editor-lite, particle-lite, route solving e 3D ate necessidade demonstrada e contrato proprio.

## Versoes de produto

- V1: jogos pequenos 2D.
- V2: jogos 2D/2.5D indie production.
- V3: 3D indie.
- V4: runtime/editor AA.
- V5/V6: caminho aspiracional para 3D AAA.

Detalhes: `docs/ENGINE_VERSION_ROADMAP.md`.

## Riscos atuais

- aplicar blocking real sem contrato opt-in explicito no `run-loop` ou Browser Demo;
- acoplar Browser Demo ao runtime canonico como se fosse loop oficial;
- transformar HUD browser lite em sistema de UI completo antes do pacote V2 apropriado;
- acoplar UI System v1 ao HUD Lite ou aplicar `camera.viewport` em UI screen-space;
- tratar `UiNavigationFocusReport v1` heuristico como ordem canonica de acao depois que `ui.action.semantics` passou a existir;
- acoplar `ui.action.semantics` ao Browser Demo/export sem contrato visual ou de estado local separado;
- tratar `UiLocalScreenStateReport v1` como estado persistido, runtime canonico ou renderer interativo de UI;
- tratar `Browser UI Input Preview v1`, `UiInputStepReport v1` ou `UiExplicitInputStepReport v1` como runtime interativo canonico ou export interativo;
- promover `move == 0` de `InputIntent v1` a semantica canonica de `activate` fora da trilha compativel do `UiInputStepReport v1`;
- expandir o overlay de UI alem do gate atual de `5 * 1024` bytes de delta HTML sem revisao explicita de budget;
- confundir Playable Save/Load Lite browser-local com `savegame v1` ou `State Snapshot v1`;
- transformar Simple HTML Export v1 em bundler, servidor ou build pipeline V2;
- transformar Game Templates v1 em template engine, prefab system ou editor;
- transformar o Game Creation Guide em scaffolder, prefab system ou gerador magico;
- criar editor antes de solidificar V1 gameplay;
- criar pipeline de assets pesado antes de uma demo jogavel real;
- usar subagentes sem delimitar escopo, gerando patches conflitantes.

## Validacao obrigatoria

```bash
npm test
npm run validate:scenes
npm run smoke
```

## Regra de continuidade

Toda proxima feature deve seguir o padrao:

contrato -> fixture -> runtime -> CLI/MCP -> cross-interface -> docs -> hardening.
