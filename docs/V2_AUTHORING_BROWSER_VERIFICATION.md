# Verificacao interativa do corredor autorado

## Export portátil em 2026-12-12

O comando `npm run smoke:authoring:browser` executa agora sete casos. No Chrome 157.0.8103.81, Windows x64 e Node 24.15.0, os cinco casos originais passaram e os dois adicionais usaram `export-portable-html-game` com `fixtures/assets/corridor.asset-manifest.json`, bloqueio, HUD e Playable Save/Load Lite.

| Variante | HTML em bytes | x após ArrowRight | Recursos |
| --- | ---: | ---: | --- |
| closed-portable | 28446 | 0 | 2 PNGs inline |
| open-portable | 28381 | 4 | 2 PNGs inline |

Após decodificação, o Canvas registrou dois drawImage por pintura observada. Exportar o estado local, resetar e importar restaurou posição, contadores, último input e pixels em ambos os casos. Não houve erros de página, falhas de recurso ou pedidos externos. O comando usa perfil e HTMLs temporários removidos ao fim, exceto com `--keep`. O teste canônico separado na [matriz](V2_REGRESSION_MATRIX.md) verifica o envelope em disco. O fluxo local não lê esse envelope. As contagens não medem tempo de frame.

## Histórico de outubro de 2026

Em 2026-10-13, as Browser Demos da [segunda prova de autoria](V2_REPEATABLE_AUTHORING_PROOF.md) foram exercitadas em Chrome real. O portao fechado bloqueia a direita; o override `solid:false` libera o mesmo input na cena aberta. A [matriz estrutural V2](V2_REGRESSION_MATRIX.md) continua separada desta evidencia interativa.

## Superficie e reproducao

Windows x64, Node `v24.15.0`, Chrome `154.0.8037.98`, processo isolado com `--headless=new --disable-gpu`, perfil temporario e CDP por WebSocket nativo. As paginas usam `file://` no Chrome iniciado pelo helper; nao dependem da superficie de browser do app. Somente os HTMLs gerados sao carregados, sem servir o repositorio ou alterar a seguranca do navegador.

```bash
npm run smoke:authoring:browser
# Preservar HTMLs, screenshots e report.json no diretorio temporario:
npm run smoke:authoring:browser -- --keep
# Alternativa para outro executavel Chrome:
node tools/browser-authoring-repeat-smoke.mjs --chrome <path>
```

O [helper](../tools/browser-authoring-repeat-smoke.mjs) usa `render-browser-demo` para os tres casos CLI. Os dois casos do brief usam as APIs publicas `loadSceneFile`, `buildRenderSnapshotV1`, `createBrowserPlayableDemoMetadataV1` e `renderBrowserPlayableDemoHtmlV1`, com `stepPx:1`. A CLI/MCP preserva o passo padrao de 4 px; nenhuma flag de passo foi criada. Nenhum HTML e alterado depois de gerado. O script encerra apenas o processo Chrome que criou e remove o diretorio temporario por padrao; `--keep` preserva os artefatos para inspecao. Seu JSON e diagnostico do helper, sem novo contrato publico.

## Resultados observados

Cada caso parte de `(0,0)`, recebe um clique nativo no canvas e um `ArrowRight` por `Input.dispatchKeyEvent` (`keyDown`/`keyUp`). Os resultados abaixo foram confirmados pelo HUD e pelos pixels do Canvas nativo, sem chamar o handler nem escrever a posicao em JavaScript.

| Caso | Origem/passo | Blocking | Posicao final | Inputs aceitos / bloqueados | Resultado |
| --- | --- | --- | --- | --- | --- |
| `closed-cli` | CLI, 4 px | habilitado | `(0,0)` | 0 / 1 | `blocked` |
| `open-cli` | CLI, 4 px | habilitado | `(4,0)` | 1 / 0 | `moved` |
| `closed-default` | CLI, 4 px | opcao ausente | `(4,0)` | 1 / 0 | `moved` |
| `closed-brief` | API, 1 px | habilitado | `(0,0)` | 0 / 1 | `blocked` |
| `open-brief` | API, 1 px | habilitado | `(1,0)` | 1 / 0 | `moved` |

Nos cinco casos, Reset restaura `(0,0)`, zera inputs/bloqueios, registra `reset` e devolve foco ao canvas. `KeyD` reproduz o resultado de `ArrowRight`, inclusive com rendering pausado. Com foco no botao de pausa, a seta nao altera HUD nem Canvas; apos clicar no canvas, o input volta a ser consumido. Pause interrompe o RAF, sem pinturas durante a janela observada de 200 ms; input e Reset continuam pintando uma vez cada. Resume retoma o RAF. O tick permanece 0.

Cada pagina realizou uma requisicao para seu proprio HTML: **zero requests externos, zero falhas de recurso e zero erros de pagina/console** nos eventos CDP do target durante a sequencia. Isto nao mede trafego de background do processo Chrome.

## Canvas, fallback e custo

As duas cenas geram os mesmos dois drawCalls `rect` em viewport 320x180: portao `(8,0,8,8)` na layer 2 e jogador `(0,0,8,8)` na layer 3. Sem asset manifest, `visual.sprite` usa retangulos de fallback; nenhuma imagem foi carregada/desenhada. O portao aberto conserva seu desenho.

Wrappers contam chamadas e delegam aos metodos originais de Canvas 2D. Por pintura, o Chrome executou **1 clearRect + 2 fillRect + 2 strokeRect**, sem `drawImage`. `getImageData` confirmou interiores do jogador `[183,79,42,255]`, portao `[32,26,19,255]` e fundo transparente `[0,0,0,0]`. SHA-256 do PNG obtido por `canvas.toDataURL` preservou os pixels na tentativa bloqueada e no Reset; mudou no movimento livre. Os pixels iniciais de closed/open foram iguais. Estas comparacoes sao dentro da mesma execucao, sem baseline PNG universal.

O renderer nao mudou. Seu RAF continua redesenhando enquanto running, mesmo ocioso; o comportamento do H09 sem pintura ociosa nao se aplica a esta Browser Demo. As contagens confirmam trabalho por pintura, sem medir tempo de frame, custo GPU ou ganho de performance. Screenshots permitem revisar Canvas/HUD; hashes e mocks isolados nao foram usados como substitutos de browser real.

## Gates e limites

- MCP stdio real antes da edicao: `validate_scene` e `validate_scene_strict` aprovados nas duas cenas, reports conformes e iguais aos da CLI; `inspect_movement_blocking` confirmou bloqueado/livre para o mesmo intent de 1 px.
- Smoke Chrome: cinco casos aprovados, com e sem preservacao de artefatos; espera de navegacao vinculada a URL e cena corretas.
- Testes focados `codex-prefab-authoring-repeat.integration.test.mjs`, `v2-authoring-regression-matrix.test.mjs` e `v2-regression-matrix.test.mjs`: 10/10, preservando baselines do corredor e H09.
- Gates gerais: `npm test` repetido 1032/1032, `npm run validate:scenes` 13/13 e `npm run smoke` com tutorial valido e 1032/1032. Sem falhas ou testes ignorados nas rodadas verdes. A rodada inicial falha permanece registrada abaixo.
- A primeira rodada de `npm test` apresentou 1031/1032: `EPERM` no rename do envelope em `concurrent saves publish only complete payloads and a complete last envelope` (H08). O teste H08 isolado passou 6/6 em seguida. Esta verificacao de browser nao corrige nem explica a falha intermitente de save; a investigacao permanece registrada na continuidade.

Este slice adiciona somente o helper, seu comando npm e documentacao. Runtime, schemas, cenas, prefabs e baselines H09/corredor permanecem. Nao demonstra imagem asset-backed, audio, save/export H09 nestas cenas ou escala de producao V2. Os criterios 1 e 3 da Meta 4 e H07 hospedado continuam abertos. A interacao da primeira fixture de autoria tambem nao foi exercitada por este helper.
