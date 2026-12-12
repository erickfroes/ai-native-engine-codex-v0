# Roadmap

Este roadmap organiza a evolucao do projeto como uma engine **AI-native**, desenvolvida com Codex, subagentes, contratos formais, CLI/MCP e validacao automatica.

A estrategia nao e saltar direto para AAA 3D. A sequencia correta e:

1. consolidar jogos pequenos 2D;
2. evoluir para jogos 2D/2.5D indie;
3. introduzir 3D indie;
4. amadurecer runtime/editor AA;
5. so entao perseguir objetivos AAA.

Detalhamento de versoes: `docs/ENGINE_VERSION_ROADMAP.md`.
Estrategia Codex/subagentes: `docs/CODEX_SUBAGENT_STRATEGY.md`.
Handoff operacional: `docs/CODEX_HANDOFF.md`.

O [plano de produção 3D](docs/AAA_3D_PRODUCTION_PLAN.md) detalha os projetos de referência, limites de arquitetura, testes negativos, exemplo de orçamento e homologação. O [guia de integração com Codex](docs/CODEX_ENGINE_INTEGRATION.md) acompanha a evolução das skills e do MCP do projeto até a distribuição.

## Como ler este checklist

- `[x]` Meta ou subdivisao concluida. Quando uma subdivisao grande esta concluida, ela fica compacta para nao duplicar docs historicos.
- `[ ]` Trabalho ainda necessario antes de considerar a meta fechada.
- Cada item aberto deve seguir: contrato/schema -> fixture -> runtime -> CLI -> MCP -> cross-interface -> docs -> hardening.
- V1 permanece aberta apenas para bugfix, hardening e compatibilidade.

## Estado atual

- [x] Meta 1 / V0 Headless completa.
- [x] Meta 2 / Visual-interativa minima completa.
- [x] Meta 3 / V1 Small 2D release-checkpointed.
- [ ] Meta 4 / V2 2D/2.5D indie production em andamento.
- [ ] Meta 5 / V3 3D indie ainda nao iniciada.
- [ ] Meta 6 / V4 runtime/editor AA ainda nao iniciada.
- [ ] Meta 7 / V5-V6 AAA aspiracional ainda nao iniciada.

A [prova de autoria repetível](docs/V2_REPEATABLE_AUTHORING_PROOF.md) fechou o critério de autoria declarativa. O jogo integrado de produção e a matriz ampla seguem abertos. Veja a prioridade no [handoff](docs/CODEX_HANDOFF.md).

## Prioridade de qualidade antes de novas features

A auditoria encontrou defeitos de integridade e validacao mesmo com a suite verde. O plano rastreavel, evidencias, skills e gates estao em [docs/ENGINE_HARDENING_PLAN.md](docs/ENGINE_HARDENING_PLAN.md). H01-H06, H08 e H09 foram implementados e validados localmente; H07 tem workflow configurado e gates locais validados, com primeira execucao hospedada pendente.

- [x] Em 2026-12-08, catálogo com 19 skills locais, duas de plugin, revisão de etapa e verificação do servidor com 46 ferramentas. A prova de descoberta do cliente usa transporte explícito. Consulte a [avaliação](docs/ENGINE_SKILLS_EVALUATION.md).
- [x] Pacote original de seis skills e alinhamento documental validados em 2026-09-27; resultados historicos em [docs/ENGINE_SKILLS_EVALUATION.md](docs/ENGINE_SKILLS_EVALUATION.md).
- [x] Ampliacao operacional de 2026-10-13: 16 skills locais + bootstrap separado, estrutura/quick validator aprovados, selecao cega 24/24, tooling 68/68, dois cenarios somente leitura, suite/smoke 1032/1032 e cenas 13/13. Gate estrutural integrado ao CI, sem reivindicar execucao hospedada. Nao fecha um criterio de produto V2; evidencias/limites em [docs/ENGINE_SKILLS_EVALUATION.md](docs/ENGINE_SKILLS_EVALUATION.md).

- [x] H01: State Integrity Hardening v1 validado para chaves JSON proprias em estado, snapshots e checksum; 10 regressoes novas, suite de 901 testes, cenas 8/8 e smoke passaram.
- [x] H03: aplicar os recursos usados pelos 44 schemas publicados, rejeitar keywords desconhecidas e provar rejeicao por 9 novas regressoes; suite 910/910, cenas 8/8 e smoke passaram.
- [x] H02: nomes herdados rejeitados no registro e nas fases de systems; os tres systems registrados e suas fases preservados. Tres novas regressoes cobrem registry, preview e runtime/CLI/MCP; suite 913/913, cenas 8/8 e smoke passaram.
- [x] H04A: validacao estrita opt-in com report/schema versionados e erros estruturados equivalentes em runtime/CLI/MCP; preflight V1 preservado.
- [x] H04B: argumentos das 44 tools MCP validados contra `inputSchema` antes do despacho; extras, obrigatorios ausentes e tipos errados cobertos; suite 922/922, cenas 8/8 e smoke passaram.
- [x] H05: preview on/off e entradas invalidas cobertos; contexto de audio, input, imagem, fallback e reset+frames verificados no Chrome real; clock local documentado. Suite 926/926, cenas 8/8 e smoke passaram.
- [x] H06: Promise de leitura compartilhada por asset e por materializacao no export portatil; 100 sprites/um asset passaram de 100 para 1 leitura, dois assets de 100 para 2, HTML/hash preservados; suite 929/929, cenas 8/8 e smoke passaram.
- [x] H07: workflow GitHub Actions com Node 24, `npm test` e `npm run validate:scenes` em passos sequenciais; YAML e gates locais verificados. A primeira execucao hospedada continua pendente de push/PR. Lint/typecheck e extracoes ficam para slices com valor demonstrado.
- [x] H08: falha entre payload/envelope reproduzida e corrigida por payload associado ao checksum + publicacao atomica do envelope; loader v1 legado preservado. Replay com IDs Unicode agora usa ordem ordinal estavel entre collators. Suite 935/935, cenas 8/8 e smoke passaram.
- [x] H09: Lantern Trail integra duas cenas, transicao, HUD/menu, save/load e HTML portatil; CLI/MCP, 943 testes, 10/10 cenas, smoke e Chrome real passaram.

`Audio Browser Preview v1` e seu hardening H05 estao entregues. Novas capacidades devem responder ao jogo exemplo, sem antecipar editor-lite, particles, pathfinding completo ou 3D.

---

## Meta 1 - V0 Headless completa

Status: concluida.

- [x] Runtime headless, validacao, input, replay, save/load, state inspection, RenderSnapshot inicial, CLI/MCP e suites cross-interface.

Sem pendencias de produto nesta meta. Novas mudancas aqui devem ser bugfix/compatibilidade.

---

## Meta 2 - Visual/interativa minima

Status: concluida.

- [x] RenderSnapshot/SVG/Canvas/Browser Demo, Asset Manifest v1, componentes visuais 2D, image loading opcional, CLI/MCP e matriz visual.

Sem pendencias de produto nesta meta. Renderer real, editor, servidor, pipeline pesado e 3D continuam fora desta meta.

---

## Meta 3 - V1: jogos pequenos 2D completos

Status: release-checkpointed.

- [x] Colisao/gameplay 2D, movement blocking, tile collision, camera/viewport, HUD, save/load jogavel, HTML export, templates/guias, release checkpoint e matriz V1.
- [x] Slices pos-checkpoint que iniciam V2 sem reabrir V1: audio, UI, sprite animation, portable export, prefab, asset validation, visual regression, scene transition/composition, pathfinding grid e atlas/material manifest report-only.

Pendencias nesta meta:

- [ ] Nenhuma feature grande nova. Manter apenas bugfix, hardening e compatibilidade.
- [x] H04A: criar `validate-scene-strict` / `validate_scene_strict` como superficie opt-in, sem mutar `SceneValidationReport v1`.

---

## Meta 4 - V2: jogos 2D/2.5D de escopo indie

Objetivo: sair de demo e chegar a uma base de producao pequena para jogos 2D/2.5D com multiplas cenas, UI, audio, save/load, assets e export.

### Ja iniciado em slices pequenos

- [x] Prefab/templates baseline.
- [x] Scene Transition Report v1 e Scene Composition Manifest v1.
- [x] UI System v1 declarativo/report-only com consumo visual opt-in.
- [x] UI Production Screens v1 com fixture publica de menu/HUD/pause declarativos e paridade Browser Demo/export.
- [x] Audio Lite v1.
- [x] Audio Event Bank Manifest v1 report-only com cena/manifesto publicos para bancos/eventos pequenos.
- [x] Sprite Animation v1 diagnostico e consumo visual opt-in inicial.
- [x] Portable HTML Export v2.
- [x] Visual Regression Baseline v1 estrutural.
- [x] Pathfinding Grid v1 report-only.

### Assets e materiais

- [x] Atlas/Material Manifest v1.
- [x] Schema e doc curta para atlas/material sem pipeline pesado obrigatorio.
- [x] Fixture minima com atlas/region/material/sprite/tile bindings.
- [x] Runtime report/validator deterministico.
- [x] CLI e MCP para inspecionar manifesto.
- [x] Cross-interface runtime/CLI/MCP.
- [x] Atlas Region Consumption v1 sprite-only opt-in em Browser Demo/Portable Export, preservando fallback atual.
- [x] Atlas Region Binding Contract v1 para sprites via `visual.sprite.fields.atlasBindingId`, sideband versionado/hash e decisao de tiles report-only.
- [ ] Atualizar skill/import workflow se o manifesto mudar o fluxo de assets.

### UI de producao pequena

- [x] Menus, HUD e mensagens usando `ui.screen`, sem acoplar ao HUD Lite.
- [x] Fixture publica `scenes/ui-production-screens.scene.json` com menu/HUD ativos e pause/game-over autoravel inativo.
- [x] Browser Demo, Simple HTML Export e Portable HTML Export com paridade runtime/CLI/MCP para UI de producao pequena.
- [x] Preservar `RenderSnapshot v1`, HUD Lite e Playable Save/Load Lite sem acoplamento.
- [x] UI Navigation/Focus Lite v1 report-only, derivado de `UiSystemReport v1`, com paridade runtime/CLI/MCP.
- [x] UI Action Semantics Lite v1 report-only, via `ui.action.semantics` e `UiActionSemanticsReport v1`, sem consumo interativo naquele slice.
- [x] UI Local Screen State Lite v1 report-only, opt-in, derivado de `UiSystemReport v1`, `UiNavigationFocusReport v1` e `UiActionSemanticsReport v1`, sem novo componente de cena e sem consumo no Browser Demo/export.
- [x] UI Input Step Lite v1 report-only, opt-in, derivado de `InputIntent v1`, `UiActionSemanticsReport v1` e `UiLocalScreenStateReport v1`, com paridade runtime/CLI/MCP e sem consumo interativo naquele slice.
- [x] UI Explicit Input Lite v1 com `UiExplicitInput v1` e `UiExplicitInputStepReport v1`, separando `navigate`/`activate` de `InputIntent v1`, com paridade runtime/CLI/MCP e sem consumo interativo naquele slice.
- [x] UI Regression Matrix v1 para cobrir input UI explicito, step legado e passividade por padrao de Browser Demo/export antes do preview opt-in.
- [x] Browser UI Input Preview v1 para preview local opt-in de `navigate`/`activate` so na Browser Demo, sem acoplar exports ao runtime canonico.
- [x] Browser UI Input Preview Hardening Matrix v1 para consolidar regressao/performance do preview sem ampliar interatividade.
- [ ] Persistencia/savegame canonico de UI continua fora do V2 inicial.

### Animacao 2D

- [ ] Evoluir Sprite Animation para estados/seletores pequenos, preservando v1.
- [ ] Definir tile animation v1 ou declarar explicitamente como fora do V2 inicial.
- [ ] Garantir comportamento deterministico em Browser Demo/export.
- [ ] Cobrir cenas sem assetManifestPath e fallback visual.

### Audio de jogo

- [x] Audio Event Bank Manifest v1 report-only acima de `Audio Lite v1`, com `scenes/audio-game-feedback.scene.json`, manifesto publico e runtime/CLI/MCP alinhados.
- [x] Consumir `AudioEventBankReport v1` na Browser Demo com preview local pequeno, paridade runtime/CLI/MCP e budget de HTML guardado.
- [x] Fechar `Audio Browser Preview Hardening Matrix v1` para drift, budget e passividade antes de tocar exports.
- [ ] Cobrir menus, feedback de movimento e eventos de gameplay sem introduzir asset playback real ou mixer.
- [ ] Garantir budget/paridade de Browser Demo antes de expandir exports.
- [ ] Garantir export/browser sem dependencia externa surpresa.

### Particle-lite 2D

- [ ] Componente ou manifesto declarativo minimo.
- [ ] Report/validator runtime.
- [ ] Render/export opt-in.
- [ ] Budget de performance e testes deterministas.

### Navegacao e pathfinding

- [x] Pathfinding Grid v1 report-only.
- [ ] Pathfinding Query/Route Report v1 apenas se o jogo exemplo V2 precisar.
- [ ] Sem A*/BFS no loop canonico antes de report opt-in e fixtures.
- [ ] Sem runtime AI/path-following antes de rota report-only estar validada.

### Editor-lite e tooling automatizavel

- [ ] Definir editor-lite por contratos antes de GUI.
- [ ] Ferramentas CLI/MCP para listar cenas, entidades, componentes e assets.
- [ ] Inspector/hierarchy/asset browser como dados serializaveis.
- [ ] Operacoes de authoring com validacao e diff pequeno.
- [ ] GUI opcional depois de existir caminho CLI/MCP.

### Export/build indie pequeno

- [x] Simple HTML Export v1.
- [x] Portable HTML Export v2.
- [x] Workflow H09 de duas cenas com Asset Manifest v1, savegame com checksum e HTML portatil com hash; pipeline multi-target permanece aberto.
- [ ] Envelope de build/export versionado se o shape publico crescer.
- [x] Artefato H09 deterministico e validacao automatica runtime/CLI/MCP/browser; generalizacao de build continua aberta.

### Exemplo de jogo V2

- [x] Exemplo top-down pequeno: Lantern Trail.
- [x] Duas cenas com manifesto externo e transicao operacional.
- [x] Menu, HUD, cue de audio sintetizado, save/load e sprite PNG real pequeno.
- [x] H09: fluxo iniciar -> jogar -> trocar cena -> salvar/carregar -> exportar, validado por CLI/MCP e navegador real; ver `docs/V2_INTEGRATED_GAME_H09.md`.
- [x] Guia Codex-first para adaptar Lantern Trail com copia de pack/cenas/asset, CLI/MCP, save/load e HTML independente; ver `docs/V2_LANTERN_TRAIL_ADAPTATION_GUIDE.md`.
- [x] Consistencia pack↔marcadores H09 v1: loader rejeita objetivo/saida desalinhados, marcadores invalidos e camera deslocada antes de save/export; regressao runtime/CLI/MCP preserva o jogo original e Long Grove.
- [x] Prova Codex-first separada: `scenes/codex-authoring-proof/` compoe `entity.prefab` com Movement Blocking v1 existente, validado por MCP/CLI e executado no loop; ver `docs/V2_CODEX_PREFAB_AUTHORING_PROOF.md`.
- [x] Prova Codex-first repetivel: `scenes/codex-authoring-repeat/` usa prefab de portao em cenas fechada/aberta, override completo de `collision.bounds` e efeito bloqueado/livre medido por MCP/CLI/loop; skill de autoria validada e selecionada em avaliacao independente. Ver `docs/V2_REPEATABLE_AUTHORING_PROOF.md`.

### Regressao e qualidade

- [x] Matriz V2 pequena do Lantern Trail cobrindo gameplay, visual estrutural, saves, export e manifesto/asset; ver `docs/V2_REGRESSION_MATRIX.md`.
- [x] Segunda fixture do corredor autorado fixada em baseline independente: visual estrutural, hash canonico do prefab, origem de override e movimento bloqueado/livre, com dois negativos; sem save/export/manifesto nesse cenario.
- [x] Browser real do corredor: cinco casos CLI/API, blocking on/off, pixels nativos de fallback, input/foco/reset/pausa, sem erros ou requests externos. Gate separado `npm run smoke:authoring:browser`; ver `docs/V2_AUTHORING_BROWSER_VERIFICATION.md`.
- [x] Baselines visuais estruturais das duas cenas, PNG e HTML exportado; pixel-diff permanece fora deste slice.
- [x] Custo H09 de redraw por contagem no Chrome e export por amostras locais, sem threshold de tempo em CI.
- [ ] Budgets gerais de render/export/particles quando houver cenarios de escala comparaveis.
- [ ] Atualizar `docs/CODEX_HANDOFF.md` a cada slice fechado.

Criterio de saida da Meta 4:

- [ ] Um jogo 2D/2.5D pequeno com múltiplas cenas, UI, áudio, save/load e assets pode ser produzido sem refatorar a arquitetura. Lantern Trail e [Farol Abissal](docs/V2_META4_EXIT_AUDIT.md) demonstram duas produções 2D com o mesmo núcleo. O Farol tem regras e montagem próprias. O alcance geral da V2 permanece em avaliação.
- [x] Codex consegue gerar cenas/prefabs/mecanicas usando skills e MCP, no escopo declarativo: duas provas independentes autoram cena/prefab por arquivo, uma skill de autoria foi selecionada e usada, MCP valida/inspeciona, e o override do portao muda o blocking observado no loop e no browser real. Isto nao demonstra novo system, writer MCP ou integracao H09; ver `docs/V2_REPEATABLE_AUTHORING_PROOF.md`.
- [ ] Regression matrix cobre gameplay, visual, saves, exports e manifests em escopo de producao V2. A [matriz](docs/V2_REGRESSION_MATRIX.md) protege Lantern Trail e o corredor com save e export de sprites. O corredor usa cenas avulsas e falta evidência de escala de produção.

Auditoria historica dos tres criterios em `docs/V2_META4_EXIT_AUDIT.md`; apos a prova repetivel, apenas o criterio de autoria foi fechado. A Meta 4 permanece aberta.

---

## Meta 5 - V3: 3D indie / 2.5D avancado

Objetivo: introduzir 3D de forma controlada, depois de V2 demonstrada.

Pre-requisitos:

- [ ] Meta 4 validada com jogo exemplo real.
- [ ] Atlas/Material Manifest v1 e asset pipeline repetivel estabilizados.
- [ ] Boundaries 2D/3D revisados por `engine_architect`, `render_architect` e `asset_pipeline_architect`.

### Contratos 3D

- [ ] Scene3D Document v1.
- [ ] `transform.3d` ou equivalente versionado.
- [ ] Camera 3D basica.
- [ ] Mesh/material refs serializaveis.
- [ ] Validacao e fixtures pequenas.

### Assets 3D

- [ ] glTF import minimo.
- [ ] Mesh/Material Manifest v1.
- [ ] Validacao de paths, materiais e dimensoes.
- [ ] CLI/MCP para importar/validar assets 3D.

### Render 3D inicial

- [ ] Backend 3D escolhido sem acoplar gameplay.
- [ ] Render snapshot/report 3D ou frame metrics iniciais.
- [ ] Lighting basico.
- [ ] Testes deterministas e perf budget inicial.

### Gameplay 3D minimo

- [ ] Movimento/camera simples.
- [ ] Collision 3D simples.
- [ ] Navigation graph/navmesh inicial apenas depois de contratos.
- [ ] Demo 3D pequena com mesh, material, camera e input.

Criterio de saida da Meta 5:

- [ ] Demo 3D pequena validada por runtime/CLI/MCP.
- [ ] Renderer 3D isolado de gameplay.
- [ ] Contratos 2D existentes preservados.

---

## Meta 6 - V4: runtime/editor AA

Objetivo: amadurecer a engine para equipe pequena e producao AA de escopo controlado.

Pre-requisitos:

- [ ] Meta 4 demonstrada com jogo 2D/2.5D.
- [ ] Meta 5 demonstrada com demo 3D indie, se o editor for cobrir 3D.
- [ ] Tooling CLI/MCP suficiente para o editor nao ser GUI-only.

### Editor visual modular

- [ ] Inspector.
- [ ] Hierarchy.
- [ ] Scene view.
- [ ] Asset browser.
- [ ] Comandos equivalentes via CLI/MCP para operacoes importantes.

### Ferramentas de conteudo

- [ ] Prefab tools.
- [ ] Terrain/tile/level tooling.
- [ ] Material editor.
- [ ] Animation graph inicial.
- [ ] Import/rebuild/diff de assets.

### Runtime de producao

- [ ] Profiler e telemetry local.
- [ ] Build pipeline multi-target.
- [ ] Plugin Codex do engine empacotado.
- [ ] QA automatizada por dominio.

### Workflow de equipe

- [ ] Subagentes por dominio com responsabilidades estaveis.
- [ ] Performance budgets por cena/demo.
- [ ] Regressao visual e savegame em CI.
- [ ] Documentacao operacional para equipe pequena.

Criterio de saida da Meta 6:

- [ ] Equipe pequena consegue produzir um jogo AA limitado usando editor, CLI/MCP e Codex.

---

## Meta 7 - V5/V6: caminho para engine 3D AAA

Status: aspiracional. Nao iniciar antes das metas anteriores demonstrarem projetos reais.

Pre-requisitos:

- [ ] Meta 6 validada em producao de equipe pequena.
- [ ] Pipeline/editor/QA/performance maduros.
- [ ] Netcode, assets e renderer com budgets e telemetria.

### Renderer e mundo grande

- [ ] Frame graph moderno.
- [ ] PBR completo.
- [ ] Sombras avancadas, GI/reflections conforme backend.
- [ ] Streaming de mundo, LOD e asset cache incremental.

### Gameplay, rede e simulacao

- [ ] Physics madura.
- [ ] Navmesh/pathfinding robusto.
- [ ] Multiplayer server-authoritative robusto.
- [ ] Prediction/reconciliation quando necessario.

### Pipeline profissional

- [ ] Editor multiusuario.
- [ ] Cinematic tools.
- [ ] Animation/skeletal system robusto.
- [ ] CI/CD, QA automatizado e performance budgets.
- [ ] Marketplace/plugin system.

### Decisões separadas de saída

- [ ] **V5, escala** — Após V4, demonstrar travessia de ida e volta em projeto grande, cache frio e quente, estabilidade de memória, custo CPU/GPU por alvo, importação incremental e regressão automatizada.
- [ ] **V6, produção** — Exigir V1–V5 demonstradas. Homologar um título real por plataforma, com build rastreável, sessão prolongada, migração de saves, patch interrompido, recuperação e aceite humano.
- [ ] **Distribuição oficial do projeto** — Validar o pacote de autoria e o MCP em instalação limpa, com duas raízes isoladas, versões compatíveis, atualização e reversão. Registrar evidências e autorização antes de publicar.

---

## Proximo pacote recomendado

Consulte a [linha vigente](docs/CODEX_HANDOFF.md) e `npm run codex:progress`. Preserve os baselines H09 e do corredor. A [publicação de saves H08](docs/STATE_SNAPSHOT_V1.md) serializa renames para o mesmo destino dentro do módulo.

H07 configurou CI em `.github/workflows/ci.yml`; sua primeira execucao hospedada deve ser conferida apos push/PR. H08 fechou save/replay; H09 demonstrou o jogo integrado. `docs/V2_REGRESSION_MATRIX.md` consolidou os baselines e casos negativos do exemplo; `docs/V2_LANTERN_TRAIL_ADAPTATION_GUIDE.md` reproduziu uma variante. A auditoria em `docs/V2_META4_EXIT_AUDIT.md` e a [reavaliacao focal](docs/V2_META4_AUTHORING_REASSESSMENT.md) preservam o historico; a [prova repetivel](docs/V2_REPEATABLE_AUTHORING_PROOF.md) fecha apenas autoria, sem generalizar a Meta 4.

---

## Regra de evolucao por pacote

Cada pacote funcional deve seguir, quando aplicavel:

1. contrato/schema;
2. fixtures;
3. runtime;
4. CLI;
5. MCP;
6. cross-interface;
7. docs;
8. hardening;
9. matriz/checklist da meta.

Commits recomendados: 3 a 6 por PR medio.

Merge somente com:

- `npm test` verde;
- `npm run validate:scenes` verde;
- `npm run smoke` verde;
- comportamento padrao preservado;
- docs curtas atualizadas;
- subagentes usados em tarefas complexas.
