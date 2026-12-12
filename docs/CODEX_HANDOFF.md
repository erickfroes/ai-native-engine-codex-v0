# Codex Handoff

Pagina de partida para humanos e Codex. A funcao deste arquivo e responder rapido: onde estamos, qual e o menor proximo passo seguro e como validar.

## TL;DR

- Versao atual: V1 Small 2D release-checkpointed.
- Politica atual: V1 apenas bugfix, hardening e compatibilidade.
- Meta em andamento: Meta 5 / V3 experimental. V1 em manutenção e [Meta 4 demonstrada em 2D](V2_META4_EXIT_AUDIT.md).
- H01–H09 validados localmente. H07 também passou na [CI de e32bff4](https://github.com/erickfroes/ai-native-engine-codex-v0/actions/runs/49014197822).
- A prioridade vem do diário e da linha de seguimento abaixo.
- Em 2026-12-08, auditamos o [caminho V2–V6](AAA_3D_PRODUCTION_PLAN.md) e a [integração do Codex](CODEX_ENGINE_INTEGRATION.md). Há 19 skills locais, duas de plugin e 46 ferramentas MCP. Use `$review-engine-slice` para o parecer da etapa antes do fechamento.
- Pacote operacional de skills fechado em 2026-10-13: 16 locais, selecao cega 24/24, tooling 68/68, suite/smoke 1032/1032 e cenas 13/13; evidencias em `docs/ENGINE_SKILLS_EVALUATION.md`. Contrato H09 em `docs/V2_INTEGRATED_GAME_H09.md`.
- Audio Browser Preview v1 e seu hardening H05 estao entregues, com smoke no Chrome real.
- Playback real de asset, savegame canonico de UI, editor-lite, particle-lite, route solving, 3D e pipeline pesado exigem contratos/gates proprios; H09 usa cue sintetizado, save canônico via runtime, CLI e MCP com destino explícito e armazenamento local no HTML.

## Estado

- [x] Meta 1 / V0 Headless concluida.
- [x] Meta 2 / Visual-interativa minima concluida.
- [x] Meta 3 / V1 Small 2D release-checkpointed.
- [x] Meta 4 no escopo indie pequeno 2D.
- [ ] Meta 5 iniciada em isolamento.
- [x] Atlas Region Consumption v1 sprite-only opt-in fechado para Browser Demo e Portable HTML Export v2.
- [x] Atlas Region Binding Contract v1 fechado para sprites via `visual.sprite.fields.atlasBindingId`, sideband versionado/hash e tiles report-only.
- [x] UI Production Screens v1 fechado com `scenes/ui-production-screens.scene.json`, menu/HUD ativos, pause autoravel inativo, paridade Browser Demo/export e budgets de HTML.
- [x] UI Navigation/Focus Lite v1 fechado como `UiNavigationFocusReport v1` derivado de `UiSystemReport v1`, com runtime/CLI/MCP e sem consumo visual.
- [x] UI Action Semantics Lite v1 fechado como `UiActionSemanticsReport v1`, via `ui.action.semantics` co-localizado a `ui.screen`, formalizado em `schemas/component.schema.json`, com fixture publica em `scenes/ui-action-semantics.scene.json` e Browser Demo/export ainda passivos.
- [x] UI Local Screen State Lite v1 fechado como `UiLocalScreenStateReport v1`, derivado de `UiSystemReport v1`, `UiNavigationFocusReport v1` e `UiActionSemanticsReport v1`, sem novo componente de cena e sem consumo no Browser Demo/export.
- [x] UI Input Step Lite v1 fechado como `UiInputStepReport v1`, derivado de `InputIntent v1`, `UiActionSemanticsReport v1` e `UiLocalScreenStateReport v1`, com runtime/CLI/MCP alinhados e Browser Demo/export ainda passivos.
- [x] UI Explicit Input Lite v1 fechado como `UiExplicitInput v1` externo para `navigate`/`activate`, separado de `InputIntent v1`, com runtime/CLI/MCP e fixtures proprias.
- [x] UI Explicit Input Step Lite v1 fechado como `UiExplicitInputStepReport v1`, derivado de `UiExplicitInput v1`, `UiActionSemanticsReport v1` e `UiLocalScreenStateReport v1`, com runtime/CLI/MCP alinhados e Browser Demo/export ainda passivos.
- [x] UI Regression Matrix v1 fechada com doc dedicada, casos `next/previous/activate`, budget compacto e guardrails de passividade para Browser Demo/export.
- [x] Browser UI Input Preview v1 fechado como consumo local opt-in so na Browser Demo, com `--ui-system --ui-input-preview`, MCP `uiInputPreview`, budget de `3 * 1024` bytes e exports passivos.
- [x] Browser UI Input Preview Hardening Matrix v1 fechada com cross-interface dedicado para preview on/off, budget guardado, exports `ui-action-semantics` passivos em runtime/CLI/MCP e rejeicao explicita de `--ui-input-preview` fora de `render-browser-demo`.
- [x] Audio Event Bank Manifest v1 fechado como contrato externo report-only acima de `Audio Lite v1`, com `scenes/audio-game-feedback.scene.json`, manifesto publico, runtime/CLI/MCP e testes cross-interface.
- [x] Audio Browser Preview v1 fechado como consumo local opt-in de `AudioEventBankReport v1` so na Browser Demo, com `--audio-event-bank`, MCP `audioEventBankPath`, seis cues pequenos, budget `<= 3 * 1024` e exports passivos.
- [x] Validacao historica do slice Audio Browser Preview v1: `npm test`, `npm run validate:scenes` e `npm run smoke`; aquela entrega nao corrigiu H01-H09.
- [x] Engine Skills Package historico (2026-09-27): seis skills novas, nove skills locais com estrutura valida, selecao revisada em 12 casos e duas investigacoes somente leitura; historico daquela entrega: `npm test` (891), `validate:scenes` (8/8), `smoke` e MCP tutorial aprovados. H01-H09 estavam abertos naquele checkpoint.
- [x] H01 implementado: chaves proprias `__proto__`, `constructor` e `toString` preservadas em copia/estado/snapshot/JSON canonico, inclusive aninhadas e em arrays; objetos continuam com `Object.prototype` ordinario.
- [x] H01: dez novas regressoes passaram, sendo oito unitarias/de estado e duas de paridade runtime/CLI/MCP; `validate:scenes` passou em 8/8 cenas.
- [x] H01 validado: `npm test` 901/901, `npm run validate:scenes` 8/8 e `npm run smoke` com tutorial valida e 901/901; nenhuma falha ou teste ignorado.
- [x] H03 implementado: o subconjunto usado pelos 44 schemas publicados (6 em `schemas/` e 38 em `docs/schemas/`) cobre unioes de tipo/null/number, `const`, `allOf`/`if`/`then`, `oneOf`, limites, `minLength`, `minProperties`, `pattern`, `additionalProperties` como subschema e refs locais/externas; keywords desconhecidas falham no preflight.
- [x] H03 validado: 9 novas regressoes, `npm test` 910/910, `npm run validate:scenes` 8/8 e `npm run smoke` com tutorial valida e 910/910.
- [x] H02 implementado: `getKnownSystemDefinition`, `getSystemPhase` e `getKnownSystemPhase` consultam somente propriedades proprias do registro; `toString`, `constructor` e `__proto__` nao sao systems conhecidos, enquanto os tres registrados e suas fases permanecem validos.
- [x] H02 validado: 3 novas regressoes para registro, fase/preview e fixture mista entre runtime/CLI/MCP; CLI retorna exit 1, MCP retorna `isError: true` para systems herdados. Testes focados 16/16, `npm test` 913/913, `npm run validate:scenes` 8/8 e `npm run smoke` com tutorial valida e 913/913.
- [x] H04A implementado: `SceneStrictValidationReport v1` com schema proprio e interfaces `buildSceneStrictValidationReportV1`, `validate-scene-strict` e `validate_scene_strict`; schema, systems, invariantes e prefab seguro geram issues estruturados. `validate-scene` / `validate_scene` V1 e consumidores de `validateSceneFile` permanecem compatíveis.
- [x] H04A validado: 5 testes novos cobrem runtime/CLI/MCP em casos positivos e negativos, com report integral equivalente, exit 0/1 e `isError` coerentes. `npm test` 918/918, `npm run validate:scenes` 8/8 e `npm run smoke` com tutorial valida e 918/918.
- [x] H04B implementado: todas as 44 tools anunciadas em `tools/list` validam argumentos contra o proprio `inputSchema` antes do despacho. Erros de entrada usam `ToolInputError` estruturado; erro de nome desconhecido continua JSON-RPC `-32602`; reports de dominio validos permanecem.
- [x] H04B validado: 4 novas regressoes cobrem extras e obrigatorios em todas as tools, tipos e shapes invalidos, casos validos e separacao de erros; `npm test` 922/922, `npm run validate:scenes` 8/8 e `npm run smoke` com tutorial valida e 922/922.
- [x] H05 implementado: `AudioContext` so apos gesto, `resume()` para contexto suspenso, status de fallback silencioso, CSS do preview e relogio local de Sprite Animation com reset/pause sem salto de timestamp absoluto.
- [x] H05 validado: preview on/off, budget 3.014/3.072 bytes, cena divergente, eventos duplicados/nao suportados, metadata invalida, conflito com Audio Lite e export portatil passivo; Chrome 154 real confirmou audio nativo, foco/input/canvas, imagem carregada/fallback e reset seguido de frames. `npm test` 926/926, cenas 8/8 e `npm run smoke` passaram. Ver `docs/BROWSER_AUDIO_PREVIEW_V1.md` e `tools/browser-h05-smoke.mjs`.
- [x] H06 implementado: `materializePortableExportAssetSrcV2` guarda a Promise no Map local antes de aguardar a leitura; cada asset textual e lido uma vez por materializacao, sem alterar o HTML nem criar cache global.
- [x] H06 validado: regressao falhou antes (100/1 e 100/2 leituras) e passou depois (1 e 2); arquivo ausente, nova chamada e `data:` URL cobertos. Benchmark Node 24.15/Windows: 100/1 mediana 4,374 -> 0,296 ms no materializer; HTML 52.722 bytes e SHA-256 `a196b015d2bc064da553343e69cde4f393c27f4a55adf922295b67c9f2dc9134` preservados. `npm test` 929/929, cenas 8/8 e smoke passaram. Ver `tools/bench-h06-export.mjs`.
- [x] H07 configurado: `.github/workflows/ci.yml` executa `npm run validate:skills`, `npm test` e `npm run validate:scenes` em passos sequenciais no Ubuntu 24.04 com Node 24, em push e pull request, com permissao `contents: read`. Nao ha dependencias externas nem lockfile; por isso nao ha `npm ci`. `npm run smoke` permanece gate local, pois repete `npm test` e valida a cena tutorial ja coberta por `validate:scenes`.
- [x] H07 validado localmente: YAML e comandos verificados; `npm test` 929/929, `npm run validate:scenes` 8/8 e `npm run smoke` (tutorial valido e 929/929 testes) passaram. A primeira execução hospedada posterior está no diário.
- [x] H08 reproduzido e corrigido: uma falha na segunda escrita de save deixava payload B sob envelope A e o load falhava por checksum; payload por checksum e publicacao do envelope por rename preservam A ate o commit. O loader aceita o nome legado. `localeCompare` alterava ordem do `world.snapshot` e assinatura de replay sob collators `en-US`/`sv-SE`; a ordem agora e ordinal UTF-16.
- [x] H08 validado: seis testes novos cobrem falha de publicacao com save anterior, primeira gravacao, falha do payload, gravacoes concorrentes, leitura legada e assinatura entre collators; testes focados 38/38, `npm test` 935/935, cenas 8/8 e smoke com tutorial valido e 935/935 passaram. Hashes historicos com IDs Unicode/pontuacao podem mudar; demais usos de `localeCompare` em render/relatorios nao foram alterados.
- [x] H09 implementado: Lantern Trail tem manifesto versionado, duas cenas estritas, transicao e objetivo operacionais, menu/HUD, PNG inline, cue sintetizado sob gesto, estado convertido a StateSnapshot v1, Savegame v1 canonico no CLI e HTML portatil opt-in.
- [x] H09 validado: 8 testes novos, paridade runtime/CLI/MCP inclusive `validate_scene` nas duas cenas; `npm test` 943/943, `validate:scenes` 10/10 e smoke passaram. Chrome 154/Node 24 verificou artefato isolado de 20.218 bytes, Start -> grove -> save/reload/load -> objetivo, sprite desenhado e cues, sem erros ou requests externos. Ver `docs/V2_INTEGRATED_GAME_H09.md`.
- [x] Matriz de regressao V2 do Lantern Trail: reports visuais estruturais das duas cenas, SHA-256 do PNG e bytes/hash do HTML fixados em `fixtures/v2-regression/lantern-trail.baseline.json`; cinco testes novos cobrem baseline, schema/asset ausente e save adulterado. Chrome real confirmou load invalido sem perda do estado e nenhuma pintura ociosa; export medido em sete amostras aquecidas, sem budget de ms.
- [x] Matriz validada: `npm test` 948/948, `validate:scenes` 10/10, `npm run smoke`, `npm run smoke:h09:browser` e `npm run bench:v2:export` passaram em Windows/Node 24.15/Chrome 154. Ver `docs/V2_REGRESSION_MATRIX.md`; H07 hospedado permanece pendente de push/PR.
- [x] Guia Codex-first de adaptacao: `docs/V2_LANTERN_TRAIL_ADAPTATION_GUIDE.md` descreve copia do pack, deslocamento sincronizado do objetivo, troca de arquivo de asset e gates CLI/MCP/browser. Teste executavel compara fluxo, save/load e bytes de export da variante; Chrome real completou seis movimentos, transicao e save/reload/load em HTML isolado.
- [x] Guia validado em Windows/Node 24.15/Chrome 154: `npm run smoke` com 949/949 testes, `npm run validate:scenes` 10/10, teste focado 1/1 e smoke browser original e da variante passaram; `git diff --check` sem erros. H07 hospedado continua pendente de push/PR.
- [x] Auditoria dos tres criterios de saida da Meta 4 registrada em `docs/V2_META4_EXIT_AUDIT.md`: naquele checkpoint todos estavam parciais/abertos. Em copia temporaria, alterar so `scenes[1].goal.x` no pack para 3 passou no loader/export e concluiu gameplay em `(3,1)`, mas o marcador `goal.lantern` continuou em `(64,32)`; a copia foi removida. Isso delimitou o gate H09 posterior. H07 hospedado segue pendente.
- [x] Auditoria validada sem mudanca de runtime/schema/cena: H09 cross-interface 2/2 com MCP `validate_scene`, `npm run smoke` 949/949, `npm run validate:scenes` 10/10 e diff sem erro.
- [x] Consistencia pack↔marcadores H09 v1: loader exige `gate.<nextSceneId>` e `goal.lantern` com transform inteiro alinhado a `exit`/`goal` em celulas de 32 px, alem de origem `(0,0)` de camera quando presente. A validacao usa a cena resolvida e falha antes de save/export; Scene Document v1, preflight legado e HTML valido permanecem.
- [x] Gate validado: sete negativos novos cobrem objetivo/saida deslocados, marcadores ausentes, transform ausente/fracionario e camera deslocada em fluxo/export runtime/CLI/MCP, sem HTML parcial. H09 focado 10/10, `npm run smoke` 957/957, cenas 10/10 e Chrome 154 passaram no pack original e Long Grove. HTML original preservou 20.218 bytes/hash; benchmark local do export fez sete amostras aquecidas com mediana 5,408 ms, sem threshold de CI. H07 hospedado segue pendente.
- [x] Prova Codex-first de autoria: `scenes/codex-authoring-proof/proof.scene.json` usa prefab local do jogador com `transform`, `visual.sprite` e `collision.bounds`; Movimento Blocking v1 bloqueia direita no tile `map.room.tile.2.3` e libera baixo. MCP `validate_prefab`, `validate_scene_strict`, `inspect_prefab_usage_v2` e `inspect_movement_blocking` conferidos contra CLI em teste focado; loop opt-in e metadados do HTML exercitados. Prefab ausente falha antes de devolver HTML; ver `docs/V2_CODEX_PREFAB_AUTHORING_PROOF.md`.
- [x] Gates da prova: teste focado 2/2, `npm test` 959/959, `npm run validate:scenes` 11/11 com a nova fixture e `npm run smoke` verde. `git diff --check` sem erro de whitespace.
- [ ] A interacao da primeira fixture em Chrome real nao foi verificada naquela prova: a superficie de navegador da sessao rejeitou `file://`. H09 continua separado e H07 hospedado aguarda push/PR.
- [x] Reavaliacao focal do criterio de autoria: uma cena/prefab por arquivo, MCP de validacao/inspecao e blocking existente estao demonstrados; falta repetir autoria com uma skill que oriente a composicao e uma regra de gameplay alterada a partir de outro brief. O criterio nao exige tool MCP de escrita; editor-lite e integracao H09 sao trilhas separadas. Ver `docs/V2_META4_AUTHORING_REASSESSMENT.md`.
- [x] Prova Codex-first repetivel: brief de corredor independente, `author-prefab-gameplay` valida e selecionada por avaliador cego, prefab de portao fechado/aberto por override completo de `collision.bounds`, reports MCP/CLI equivalentes e loop delta `0/1`. Remover o override numa copia temporaria restaura bloqueio; Browser Demo gerada sem reivindicar interacao real. Ver `docs/V2_REPEATABLE_AUTHORING_PROOF.md`.
- [x] Gates da prova repetivel: teste focal 2/2, `npm run smoke` 961/961 e tutorial valido, `npm run validate:scenes` 13/13, skill estruturalmente valida. O segundo criterio de saida da Meta 4 esta fechado no escopo declarativo; os criterios 1 e 3 seguem abertos.
- [x] Matriz V2 ampliada para o corredor autorado em baseline proprio: reports visuais validados no schema, hash canonico do prefab, origem de componentes portatil e reports de movimento fechado/aberto. Negativos mostram que remover o override restaura bloqueio sem mudar o desenho, enquanto mover o prefab herdado muda desenho e bloqueio. H09 conserva seu fixture e hashes; ver `docs/V2_REGRESSION_MATRIX.md`.
- [x] Gates da ampliacao: teste focal 3/3, `npm test` 964/964, `npm run validate:scenes` 13/13, `npm run smoke` com tutorial valido e 964/964 testes, e `git diff --check` sem erro de whitespace. Naquele checkpoint, browser real da segunda fixture e H07 hospedado ainda nao haviam sido verificados.

Inventario completo: `docs/STATUS.md`.
Checklist por meta: `ROADMAP.md`.
Detalhe por versao: `docs/ENGINE_VERSION_ROADMAP.md`.

## Pacote operacional de skills (2026-10-13)

Catalogo/documentacao ampliados para 16 skills locais em `.agents/skills`, mantendo dez anteriores e adicionando `continue-engine-slice`, `maintain-engine-skills`, `author-ui-screen`, `compose-scene-flow`, `audit-engine-readiness` e `author-audio-feedback`. O bootstrap do plugin opcional permanece separado; nao ha espelho do catalogo nem instalacao/copia/publicacao de pack externo. Fontes e limites: [Engine Skills Package](ENGINE_SKILLS_PACKAGE.md).

- [x] Continuidade documental usa `$continue-engine-slice -> skill de dominio -> $close-engine-slice -> convite`, preservando, naquele checkpoint, a prioridade de verificar o browser do corredor.
- [x] Pacote operacional validado: estrutura/quick validator 16 locais + 1 plugin, selecao cega 24/24, tooling 68/68, `skills:next`, cenas 13/13, suite/smoke 1032/1032 e dois cenarios somente leitura por avaliador independente. MCP tutorial stdio validou antes da edicao; diff e links conferidos. [Engine Skills Evaluation](ENGINE_SKILLS_EVALUATION.md) registra o limite de symlink de arquivo `EPERM` e separa estes resultados dos historicos.
- Naquele checkpoint os critérios 1 e 3 e H07 hospedado estavam pendentes. O pacote operacional nao alterou runtime, schemas, cenas ou hashes H09 nem verificou o browser; a evidencia posterior do corredor esta abaixo.

## Fechamento do browser do corredor (2026-10-13)

- [x] `npm run smoke:authoring:browser`: cinco casos em Chrome 154.0.8037.98/Node 24.15.0/Windows x64, headless isolado via CDP e `file://`. CLI usa passo 4: closed bloqueia em `(0,0)`, open anda a `(4,0)` e closed sem opcao tambem anda a `(4,0)`. API publica com `stepPx:1` reproduz o brief: closed `(0,0)`/open `(1,0)`.
- [x] Canvas nativo confirmou dois retangulos de fallback, pixels iniciais iguais, pixels preservados no bloqueio e alterados no movimento livre. Reset, WASD, foco, pausa/resume e um redraw por input pausado passaram; nenhuma imagem, erro de pagina/recurso ou request externo. Renderer, schemas, fixtures e baselines nao mudaram; ver [evidencias e limites](V2_AUTHORING_BROWSER_VERIFICATION.md).
- [x] MCP stdio preflight/strict das duas cenas e reports de movimento iguais aos da CLI antes da edicao. Testes focados de autoria e matrizes 10/10; `npm test` repetido 1032/1032, cenas 13/13 e `npm run smoke` com tutorial valido e 1032/1032 passaram. Diff e referencias conferidos.
- [x] A primeira suíte do corredor teve 1031/1032 por `EPERM` no envelope. A [investigação posterior](STATE_SNAPSHOT_V1.md) reproduziu a falha e verificou a correção local.

## Revisão da integração e do plano 3D em 2026-12-08

A [avaliação do pacote](ENGINE_SKILLS_EVALUATION.md) registra revisão, seleção independente, testes de skills, receita H09 via MCP e descoberta no cliente com transporte explícito. A configuração de trabalho do servidor agora parte da raiz. As instruções de inicialização acompanham o catálogo. A execução hospedada, a distribuição instalável completa e os critérios 1 e 3 da Meta 4 permanecem abertos. O pacote não muda os contratos de jogo ou o formato dos saves.

## Diário operacional

Um evento por linha. Procedimento em [estratégia](CODEX_SUBAGENT_STRATEGY.md).

Integração de 2026-12-12 em Node 24.15.0. `npm run smoke` validou o tutorial e 1040/1040 testes, `validate:scenes` 13/13 e `verify:codex:host` 46 ferramentas. Controle serial completo durante a implantação e 136 casos seriais focados após a correção. Symlink de arquivo indisponível no Windows, junções testadas. Quatro delegações em Luna e Sol, máximo de duas simultâneas. Consumo financeiro e tokens indisponíveis.

Antes deste registro, 699 arquivos, 3791926 bytes sem .git e 19617 linhas MJS fora de testes. AST do Node contou 1078 funções/classes. Três cópias da montagem HTML de metadados passaram a uma função, com a mesma iteração e sem trabalho novo por frame. Revisão futura de CDP nos smokes e de caminhos em áudio/composição depende de equivalência dos respectivos contratos. Simulação de 30 dias em tmp encontrou 14 arquivos, 9 para revisão. Logs, HTMLs rastreados e export local preservados, 0 bytes recuperados. Dez registros de worktrees externas ausentes preservados. O inventário por metadados inclui arquivos offline, sem atestar seu conteúdo.

```jsonl progress
{"id":"ADA","state":"READY","priority":1,"owner":"orquestrador","needs":[],"acceptance":"guard, retomada, integração e equivalência das demos"}
{"id":"ADA","state":"IN_PROGRESS","proof":"a13ab40 main, 165 alterações locais, 692 arquivos e 3773549 bytes sem .git, 19477 linhas mjs fora de testes, 1058 funções/classes por AST. MCP tutorial e 56 testes de demo verdes"}
{"id":"ADA","state":"VALIDATING","proof":"config local, leitor e testes do diário, helper de metadados de três demos"}
{"id":"H08","state":"READY","priority":2,"owner":"orquestrador","needs":[],"acceptance":"sem rename simultâneo no mesmo destino, save v1 íntegro, erros propagados"}
{"id":"H08","state":"IN_PROGRESS","proof":"Windows x64 Node 24.15.0, 13/30 EPERM -4048 no rename do envelope em os.tmpdir, 13 saves vencedores íntegros"}
{"id":"H08","state":"VALIDATING","proof":"regressão de sobreposição falhou antes, após fila por destino 30/30 rodadas de 8 testes verdes"}
{"id":"META4-1","state":"READY","priority":3,"owner":"orquestrador","needs":["H08"],"acceptance":"reconciliar jogo integrado e lacunas com testes atuais"}
{"id":"H07","state":"DEFERRED","priority":4,"owner":"orquestrador","needs":[],"acceptance":"conferir CI hospedada após push ou PR autorizado"}
{"id":"ADA","state":"DONE","proof":"19 skills locais + 2 plugin, MCP 46, 13 cenas, 136 testes seriais focados, npm test 1039/1039 e inventário + diário 5/5","resources":"orquestrador, .git/ada-preflight.zip 4983 bytes para reversão até integração. engine-inventory-* em os.tmpdir para retenção e junction, removido ao fim de cada teste"}
{"id":"H08","state":"DONE","proof":"controle serial durante implantação 1035/1035, 30 rodadas focais após correção e integração paralela verdes. Escopo limitado ao mesmo módulo e caminho absoluto","resources":"testes engine-h08-* em os.tmpdir, snapshots mínimos, encerramento e remoção por teste"}
{"id":"META4-3","state":"BACKLOG","priority":4,"owner":"orquestrador","needs":["META4-1"],"acceptance":"avaliar cobertura da matriz de produção frente aos critérios V2"}
{"id":"META4-1","state":"IN_PROGRESS","proof":"H08 concluído, pack e testes de integração confrontados com ROADMAP"}
{"id":"META4-1","state":"VALIDATING","proof":"Chrome 157 smoke:h09:browser, 20218 bytes, 5 movimentos, reload e rejeição de tick, sem requisições externas","resources":"orquestrador, engine-h09-browser-* em os.tmpdir, HTML e perfil isolado removidos após smoke"}
{"id":"META4-1","state":"DONE","proof":"V2_META4_EXIT_AUDIT.md separa exemplo H09, cópia do PNG e lacuna de jogo independente. Critério 1 parcial"}
{"id":"META4-3","state":"READY","proof":"reavaliação de jogo disponível"}
{"id":"META4-3","state":"IN_PROGRESS","proof":"comparação das duas matrizes de regressão e testes de autoria"}
{"id":"META4-3","state":"VALIDATING","proof":"QA confirmou save e negativo de manifesto no Lantern Trail, ausência no corredor"}
{"id":"META4-3","state":"DONE","proof":"parecer registrado em V2_META4_EXIT_AUDIT.md, critério 3 parcial"}
{"id":"M4-COR","state":"READY","priority":5,"owner":"orquestrador","needs":["META4-3"],"acceptance":"provar saves, manifesto e export portátil no corredor sem alterar baselines ou H09"}
{"id":"M4-COR","state":"IN_PROGRESS","proof":"validate_scene e strict via codex-prefab-authoring-repeat.integration.test.mjs 2/2"}
{"id":"M4-COR","state":"VALIDATING","proof":"matriz 5/5, smoke:authoring:browser 7/7 no Chrome 157. Revisão QA levou a comparar bytes e destino de cada drawImage e lista completa de draw calls","resources":"orquestrador, engine-v2-authoring-matrix-* e engine-authoring-browser-* em os.tmpdir para snapshots, PNG, HTML e perfil. Removidos ao fim dos testes"}
{"id":"M4-COR","state":"DONE","proof":"2026-12-12 npm run smoke tutorial válido e 1043/1043, validate:scenes 13/13. Dois novos testes de matriz e helper compartilhado de leitura HTML. Sem mudança de runtime ou hashes neste lote"}
{"id":"FAROL","state":"READY","priority":6,"owner":"orquestrador","needs":["M4-COR"],"acceptance":"Segundo jogo original autorizado, assets independentes, transição, save, export jogável e testes"}
{"id":"FAROL","state":"IN_PROGRESS","proof":"Recife das Brasas e Fenda Azul validados por validate_scene e strict via MCP. validate_asset_manifest aprovou dois PNGs originais."}
{"id":"FAROL","state":"VALIDATING","proof":"Três testes de regras e save, Chrome 157 concluiu em 40 movimentos com retomada no 21 e toque emulado. Corredor 7/7 após compartilhar CDP.","resources":"orquestrador e worker de QA, perfis e saves em os.tmpdir engine-farol-test-*, engine-farol-preview-*, engine-farol-browser-* e engine-authoring-browser-*. Remoção ao fim dos testes. Farol-Abissal.html é entrega permanente."}
{"id":"FAROL","state":"DONE","proof":"npm run smoke 1046/1046 e tutorial válido, validate:scenes 13/13. Farol-Abissal.html autocontido, 6692598 bytes. Evidências em V2_REGRESSION_MATRIX.md."}
{"id":"H07","state":"READY","proof":"Usuário autorizou commit e push em main. Publicado e32bff4be39f401af873177e04f5322245cb18a1."}
{"id":"H07","state":"IN_PROGRESS","proof":"GitHub Actions iniciou run 49014197822 por push no SHA publicado."}
{"id":"H07","state":"VALIDATING","proof":"Job quality Ubuntu 24.04 e Node 24, conferidos SHA e todos os passos."}
{"id":"H07","state":"DONE","proof":"https://github.com/erickfroes/ai-native-engine-codex-v0/actions/runs/49014197822 success. Logs 19 skills locais, 2 plugin, 1046/1046 e 13/13 cenas."}
{"id":"LUA","state":"READY","owner":"orquestrador","priority":7,"needs":["FAROL","H07"],"acceptance":"Terceiro jogo com dez fases, IA, inventário, áudio, retomada e medidas de carga e export."}
{"id":"LUA","state":"IN_PROGRESS","proof":"Sessão V1 reutilizada diretamente, preservando loader H09. Manifesto aprovado via MCP. Escopo e contratos em V2_REGRESSION_MATRIX.md."}
{"id":"LUA","state":"VALIDATING","proof":"Chrome 157 completou 336 movimentos e 30 campanhas adicionais, falha de armazenamento, restauração após dano, sino e troca de fase. 500 sessões headless. Farol passou após extração de helpers.","resources":"Orquestrador e QA, perfis e saves engine-lua-browser-*, engine-lua-preview-* e engine-farol-* em os.tmpdir removidos ao fim de cada execução. HTMLs entregáveis permanentes."}
{"id":"LUA","state":"DONE","proof":"npm run smoke 1050/1050 e tutorial válido, validate:scenes 13/13, validate:skills 19 locais + 2 plugin. 30 campanhas extras e 10080 passos no Chrome. SHA-256 do HTML em V2_REGRESSION_MATRIX.md."}
{"id":"M4-ESCALA","state":"READY","owner":"orquestrador","priority":8,"needs":["LUA"],"acceptance":"Medir carga no mesmo mundo com entidades de gameplay, verificar determinismo e recuperação e decidir o critério 3 com a matriz completa."}
{"id":"M4-ESCALA","state":"IN_PROGRESS","proof":"MCP normal e strict em movement e atlas-sprite-consumption. Corrigida divergência 64x32 vs 32x16 em fixture de atlas."}
{"id":"M4-ESCALA","state":"VALIDATING","proof":"35 testes de atlas e 2 de carga passaram. Bench 100/500 no mesmo mundo dentro de 33,4 e 100 ms p95.","resources":"Orquestrador remove perfis, HTML e saves engine-world-load-*, engine-world-scale-* e atlas-region-runtime-* em os.tmpdir ao encerrar as provas."}
{"id":"M4-ESCALA","state":"DONE","proof":"Smoke 1054/1054. V2_REGRESSION_MATRIX.md e V2_META4_EXIT_AUDIT.md fecham produção indie pequena 2D. Revisão de arquitetura, render e assets recomenda separar contratos 3D."}
{"id":"V3-CAM","state":"READY","priority":9,"owner":"orquestrador","needs":["M4-ESCALA"],"acceptance":"Projetar pontos conforme AAA_3D_PRODUCTION_PLAN.md sem alterar consumidores 2D e rejeitar ciclos e planos inválidos."}
{"id":"V3-CAM","state":"IN_PROGRESS","proof":"Experimento puro em spatial/project-points.mjs sem contrato público, renderer ou importação."}
{"id":"V3-CAM","state":"VALIDATING","proof":"Teste focal confirma 150, 100 e 125 px, clipping, hierarquia e entradas inválidas."}
{"id":"V3-CAM","state":"DONE","proof":"node --test engine/runtime/test/project-points.test.mjs passou 3/3. Perspectiva com translação apenas, fronteira em module-contracts.md."}
{"id":"V3-SCENE","state":"READY","priority":10,"owner":"orquestrador","needs":["V3-CAM"],"acceptance":"Definir Scene3D Document v1 separado com fixture positiva, negativos de hierarquia e câmera e compatibilidade das cenas V1."}
```

## Linha de seguimento recomendada

### `V3-SCENE Definir o contrato mínimo de cena 3D`

Partir da [prova de câmera](AAA_3D_PRODUCTION_PLAN.md) e do contrato experimental em module-contracts.md. Manter cenas 2D independentes. Não incluir GPU, importador ou editor neste recorte.

## Pendências externas e compatibilidade

A primeira execução hospedada de H07 foi verificada no SHA e32bff4. H08 preserva o savegame v1 e registra limites de durabilidade e locale abaixo.

Compatibilidade H01: payloads comuns preservam bytes/checksum; chaves especiais antes perdidas agora participam do hash. Saves antigos que ja descartaram a chave carregam se o checksum for valido, sem recuperar o dado perdido. Payload que conserva a chave com checksum antigo incorreto e rejeitado. A correcao usa `Object.fromEntries` em tres pontos de copia/serializacao de `canonical-json.mjs` e `state-model-v1.mjs`, sem mudar os formatos V1.

## Fechamento de H08

Save A seguido de B com envelope somente leitura reproduziu `EPERM` na segunda escrita e deixou A ilegivel por checksum. O writer agora serializa uma vez, publica payload por checksum e por rename, depois publica envelope por rename como ponto de commit. Falha injetada nesta publicacao conserva A; retry publica B. O loader aceita o nome legado, e o formato v1 permanece. Novos envelopes mudam o `payloadRef`; payloads orfaos apos falha sao possiveis. Nao ha `fsync`, lock entre escritores ou coleta de orfaos neste slice. Ver `docs/STATE_SNAPSHOT_V1.md`.

No snapshot de rede, `localeCompare` fazia a cena `z`/`ä` produzir assinaturas de replay distintas sob collators explicitos `en-US` e `sv-SE`. Comparacao ordinal UTF-16 removeu a variacao; a serializacao canonica de chaves ja era estavel. O Windows manteve o locale padrao `pt-BR` ao alterar `LANG`/`LC_ALL`, portanto o teste usa collators controlados, nao dois hosts reais. Assinaturas historicas de cenas com certos IDs Unicode, caixa ou pontuacao podem mudar; os demais `localeCompare` em render/relatorios aguardam auditoria especifica. Testes focados 38/38, suite 935/935, cenas 8/8 e smoke passaram.

## Como continuar

1. Conferir estado:

```bash
git status -sb
```

2. Ler somente o necessario, nesta ordem:

- `README.md`
- `docs/CODEX_HANDOFF.md`
- `SPEC.md`
- `docs/module-contracts.md`
- `schemas/`
- `AGENTS.md`
- `ROADMAP.md`
- `docs/ENGINE_HARDENING_PLAN.md`
- `docs/ENGINE_SKILLS_PACKAGE.md`
- doc especifica do contrato tocado

3. Usar `$continue-engine-slice` para delimitar o recorte vigente e a skill de dominio; para pacote medio/grande, usar subagentes antes de editar.

Subagentes recomendados para o proximo pacote:

- `explorer`
- `perf_auditor`
- `qa_contract_auditor`
- `docs_handoff_auditor`

4. Produzir a evidencia do recorte. A sequencia abaixo se aplica somente quando uma mudanca de implementacao for necessaria:

- contrato/schema;
- fixture;
- runtime;
- CLI;
- MCP;
- cross-interface;
- docs;
- hardening;
- handoff.

Para a matriz V2, `qa_contract_auditor` deve delimitar casos/contratos, `perf_auditor` medir custo antes de budget e `docs_handoff_auditor` manter roadmap/status/handoff alinhados. Acionar especialidades adicionais apenas se um defeito concreto exigir.

Para regressões H08, preserve savegame v1 e valide com `preserve-engine-state`.

5. Revisar o diff com `$review-engine-slice`, tratar os achados do escopo e usar `$close-engine-slice`. Executar os gates gerais abaixo.

```bash
npm test
npm run validate:scenes
npm run smoke
```

Para skills/helpers, incluir `npm run validate:skills -- --json`, `npm run skills:next -- --json` e os testes focados de tooling. Selecao independente e comportamento sao gates separados da estrutura; ver `ENGINE_SKILLS_EVALUATION.md`.

Comandos H09: executar somente quando o pacote afetar o jogo integrado, seu export/save ou sua matriz. Nao comprovam interacao do corredor:

```bash
npm run smoke:h09:browser
npm run bench:v2:export
node --test ./engine/runtime/test/v2-regression-matrix.test.mjs
node ./engine/runtime/src/cli.mjs run-v2-game ./scenes/v2-mini/v2-mini.game-pack.json --actions ./scenes/v2-mini/complete.actions.json --save-out ./tmp/h09-save --json
node ./engine/runtime/src/cli.mjs export-v2-game ./scenes/v2-mini/v2-mini.game-pack.json --out ./tmp/lantern-trail.html --json
```

O gate de browser do corredor e `npm run smoke:authoring:browser`; deriva das duas fixtures e do mesmo input. Registre evidencias e limitacoes sem atribuir cobertura do smoke H09 a outra cena.

## Comandos uteis

```bash
npm test
npm run validate:scenes
npm run smoke
node ./engine/runtime/src/cli.mjs render-snapshot ./scenes/tutorial.scene.json --json
node ./engine/runtime/src/cli.mjs inspect-atlas-material-manifest ./engine/runtime/test/fixtures/atlas-material/starter.atlas-material.json --json
node ./engine/runtime/src/cli.mjs render-browser-demo ./engine/runtime/test/fixtures/atlas-material/atlas-sprite-consumption.scene.json --atlas-material-manifest ./engine/runtime/test/fixtures/atlas-material/starter.atlas-material.json --json
node ./engine/runtime/src/cli.mjs export-portable-html-game ./engine/runtime/test/fixtures/atlas-material/atlas-sprite-consumption.scene.json --atlas-material-manifest ./engine/runtime/test/fixtures/atlas-material/starter.atlas-material.json --out ./tmp/atlas-portable-export.html --json
node ./engine/runtime/src/cli.mjs inspect-ui-system ./scenes/ui-production-screens.scene.json --json
node ./engine/runtime/src/cli.mjs inspect-ui-navigation-focus ./scenes/ui-production-screens.scene.json --json
node ./engine/runtime/src/cli.mjs inspect-ui-action-semantics ./scenes/ui-action-semantics.scene.json --json
node ./engine/runtime/src/cli.mjs inspect-ui-local-screen-state ./scenes/ui-action-semantics.scene.json --json
node ./engine/runtime/src/cli.mjs inspect-ui-input-step ./scenes/ui-action-semantics.scene.json --input-intent ./fixtures/input/move-player-right.intent.json --json
node ./engine/runtime/src/cli.mjs validate-ui-explicit-input ./fixtures/ui-input/navigate-next.ui-explicit-input.json --json
node ./engine/runtime/src/cli.mjs inspect-ui-explicit-input-step ./scenes/ui-action-semantics.scene.json --ui-explicit-input ./fixtures/ui-input/navigate-next.ui-explicit-input.json --json
node ./engine/runtime/src/cli.mjs validate-scene ./scenes/audio-game-feedback.scene.json --json
node ./engine/runtime/src/cli.mjs inspect-audio-event-bank ./scenes/audio-game-feedback.audio-event-bank.json --json
node ./engine/runtime/src/cli.mjs render-browser-demo ./scenes/audio-game-feedback.scene.json --audio-event-bank ./scenes/audio-game-feedback.audio-event-bank.json --json
node ./engine/runtime/src/cli.mjs inspect-audio-lite ./engine/runtime/test/fixtures/audio-lite-sfx.scene.json --json
node ./engine/runtime/src/cli.mjs render-browser-demo ./engine/runtime/test/fixtures/audio-lite-sfx.scene.json --audio-lite --out ./tmp/audio-lite-browser-demo.html --json
node ./engine/runtime/src/cli.mjs export-html-game ./engine/runtime/test/fixtures/audio-lite-sfx.scene.json --audio-lite --out ./tmp/audio-lite-export.html --json
node ./engine/runtime/src/cli.mjs export-html-game ./scenes/v1-small-2d.scene.json --movement-blocking --gameplay-hud --playable-save-load --out ./tmp/v1-small-2d.html --json
```

Use as tools MCP equivalentes quando estiver validando cenas, contratos ou reports do dominio.

## Mapa de docs

- `README.md`: visao geral e quickstart.
- `ROADMAP.md`: checklist executivo por meta.
- `docs/ENGINE_VERSION_ROADMAP.md`: progressao V0 -> V6.
- `docs/ENGINE_HARDENING_PLAN.md`: achados H01-H09, prioridades, evidencias e gates pendentes.
- `docs/ENGINE_SKILLS_PACKAGE.md`: uso e avaliacao das skills de continuidade.
- `docs/STATUS.md`: estado consolidado e historico curto.
- `docs/module-contracts.md`: contratos por modulo.
- `docs/ATLAS_MATERIAL_MANIFEST_V1.md`: contrato atlas/material e consumo sprite-only opt-in.
- `docs/UI_SYSTEM_V1.md`: contrato de screens/widgets declarativos.
- `docs/UI_NAVIGATION_FOCUS_LITE_V1.md`: contrato report-only de foco/navegacao derivados de UI System v1.
- `docs/UI_ACTION_SEMANTICS_LITE_V1.md`: contrato report-only de semantica autorada para `ui.action.semantics`.
- `docs/UI_LOCAL_SCREEN_STATE_LITE_V1.md`: contrato report-only de estado local minimo de telas.
- `docs/UI_INPUT_STEP_LITE_V1.md`: contrato report-only para passo local de entrada de UI.
- `docs/UI_EXPLICIT_INPUT_LITE_V1.md`: contrato de input UI explicito separado de `InputIntent v1`.
- `docs/UI_EXPLICIT_INPUT_STEP_LITE_V1.md`: contrato report-only para passo local com `UiExplicitInput v1`.
- `docs/UI_REGRESSION_MATRIX_V1.md`: matriz curta de regressao para input UI local e passividade de Browser Demo/export.
- `docs/BROWSER_UI_INPUT_PREVIEW_V1.md`: contrato do preview local opt-in de input UI na Browser Demo.
- `docs/BROWSER_UI_INPUT_PREVIEW_HARDENING_MATRIX_V1.md`: matriz de hardening do preview local de input UI.
- `docs/BROWSER_AUDIO_PREVIEW_V1.md`: contrato do preview local opt-in de bancos/eventos de audio na Browser Demo.
- `docs/AUDIO_LITE_V1.md`: contrato diagnostico atual de audio.
- `docs/AUDIO_EVENT_BANK_MANIFEST_V1.md`: contrato report-only de bancos/eventos pequenos acima de `Audio Lite v1`.
- `docs/AUDIO_EVENT_BANK_TEST_MATRIX_V1.md`: matriz curta de runtime/CLI/MCP para o manifesto de bancos/eventos.
- `docs/V2_GAP_AUDIT.md`: lacunas V2.
- `docs/V2_INTEGRATED_GAME_H09.md`: contrato, fixture, comandos e limites do jogo integrado.
- `docs/V2_REGRESSION_MATRIX.md`: baselines estruturais, casos negativos, Chrome e custo local do jogo H09.
- `docs/V2_AUTHORING_BROWSER_VERIFICATION.md`: browser real do corredor, CLI/API, Canvas, foco/reset e achado intermitente H08.
- `docs/V2_LANTERN_TRAIL_ADAPTATION_GUIDE.md`: variante reproduzivel do jogo com comandos CLI/MCP e smoke no Chrome.
- `docs/V2_META4_EXIT_AUDIT.md`: veredito dos tres criterios de saida da Meta 4, reproducao pack↔marcador e proximo gate.
- `docs/CODEX_SUBAGENT_STRATEGY.md`: estrategia de subagentes.

## Regras de continuidade

- Fazer a menor mudanca defensavel.
- Preservar contratos V1 por padrao.
- Nao reabrir V1 para feature grande.
- Nao duplicar formato de dados se schema/report resolver.
- GUI so depois de existir caminho CLI/MCP.
- Atualizar este arquivo ao concluir um slice validado.
- Se a continuidade mudar, atualizar tambem `ROADMAP.md`.

## Resposta padrao

Ao concluir uma tarefa, responder com:

- `Resumo`: o que mudou, foi validado ou ficou decidido.
- `Checklist`: contratos, testes, docs e pendencias.

Depois de `Resumo`/`Checklist`, identifique o menor proximo recorte deste handoff e ofereca:

```text
Use $continue-engine-slice para executar o menor recorte recomendado em
docs/CODEX_HANDOFF.md; ao concluir, use $close-engine-slice.
```

O convite nao e execucao automatica, agendamento, criacao de chat, commit ou push. Se um gate falhou ou nao foi exercitado, registre a pendencia e mantenha o recorte aberto.
