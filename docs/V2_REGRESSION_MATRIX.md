# Matriz de regressão V2

## Escala no mesmo mundo · 2026-12-12

`node --test engine/runtime/test/v2-world-scale.test.mjs` compara 600 ticks contínuos com uma retomada por save canônico no tick 300. Estado final idêntico em 60 mil e 300 mil atualizações. Em `npm run bench:v2:world`, o Chrome 157 headless sem GPU no Windows x64, Ryzen 7 5700X, desenhou as raposas em Canvas 960 × 540 por pelo menos 60 s por carga. O Node mediu separadamente 30 ciclos de snapshot, gravação e recarga por carga.

| Entidades em movimento | Ticks no Chrome | p95 entre quadros | p95 salvar e recarregar | Bytes do save no teste |
|---:|---:|---:|---:|---:|
| 100 | 3646 | 16,7 ms | 12,572 ms | 19280 |
| 500 | 3661 | 16,8 ms | 16,171 ms | 96180 |

Limites locais de 33,4 ms e 100 ms respectivamente. O teste mede movimento ECS e desenho compartilhando um sprite. Não mede 500 agentes com IA, multiplayer, dispositivos físicos móveis ou estabilidade de várias horas.

O teste de atlas detectou divergência entre manifesto e PNG. Após corrigir a fixture para 32 × 16 e reposicionar a região órfã, 35 testes passaram, incluindo falha por ausência e restauração do export idêntico. O consumo é de sprites, sem ativar tiles ou materiais 3D.

## Correio da Lua

Use `npm run build:lua`, `node --test games/correio-da-lua/campaign.test.mjs`, `npm run smoke:lua` e `npm run bench:lua`. A campanha usa o núcleo puro de sessão V1 com dez cenas lógicas. O loader e o export genérico H09 continuam restritos a dois arquivos de cena. Esta campanha possui montagem própria e não expõe sua lógica específica por MCP.

- **Jogabilidade.** Dez bosques de 16×10, 30 cartas, inventário de sinos, dano, recuperação e perseguição por até quatro corujas. A rota de referência conclui em 336 passos. Não há limite de tempo. A trilha e efeitos são sintetizados por Web Audio. Saída audível não medida.
- **Visual e export.** Arte original de capa gerada com ImageGen. O manifesto validado via MCP e os testes fixam tamanho e hash do PNG, layout das dez fases e incorporação da ilustração no HTML. O desenho usa 32 sprites gerados em Canvas, chão pré-renderizado e 112 vaga-lumes animados, distintos dos NPCs. HTML com 2781474 bytes e SHA-256 `8a523017ac3bba3a9f07f8cb8c8883848bd74903868347be34b389dcea0759d8`. O hash identifica esse build, sem pretensão de equivalência de pixels entre GPUs.
- **Persistência.** A sessão canônica guarda a posição e fase. O save local inclui também a rota para reconstruir inventário e adversários. O teste restaura cada fase e rejeita sessão incompatível. O Chrome recarrega na terceira fase e no meio da primeira com duas vidas, um sino e cinco passos protegidos. Também cobre JSON corrompido e recusa de armazenamento. A validação de rota e o empacotamento de imports locais são compartilhados com Farol Abissal. O HTML recompilado do Farol tem SHA-256 `a6483ee6dfefd3d61b06cf6492be9ed1edb969057492c90b69c87c6237a927cd`.
- **Carga local.** Em Windows x64, Node 24.15.0, 100 e 500 sessões independentes avançaram em lote por 33600 e 168000 movimentos em 126 e 461 ms. Restauração com comparação completa em 119 e 438 ms, com 642 bytes por save final. São medidas de uma rodada em memória, sem rede e sem centenas de inimigos ativos na mesma cena.
- **Navegador.** Chrome 157.0.8103.81 headless, perfil isolado, GPU desativada, HTML local. Na rodada de referência o primeiro carregamento levou 146 ms. Cadência de requestAnimationFrame de aproximadamente 60 Hz em janelas de 1,3 a 1,6 s por fase, sem solicitações externas. Heap JS amostrado via CDP de 1,64 a 2,77 MB. A medição não inclui toda a memória do processo ou o custo em hardware móvel.

- **Estabilidade.** O smoke percorre ainda 30 campanhas sem recarregar a página, pelos botões, com um quadro de espera por fase. Todos os 10080 passos chegaram ao fim com 30 cartas entregues por campanha. O heap JS após coleta forçada foi de 1085484 bytes no ciclo 1, 1132008 no ciclo 10 e 1144948 no ciclo 30. A série verifica reinício e retenção nesse intervalo. Não mede vazamentos de longa duração, memória da GPU ou desempenho em celulares.

## Farol Abissal

O usuário testou o jogo e relatou funcionamento normal. A confirmação cobre a experiência geral, sem discriminar plataforma, percurso, áudio ou salvamento. No checkpoint local, `Farol-Abissal.html` tem SHA-256 `55812e868310511f7a6975f4cb63314757000691772d1c6fbb81c9dc54ed024f`. A conferência do arquivo encontrou uma cópia de cada PNG, de `rules.mjs`, de `play.mjs` e do núcleo `v2-game-session-v1.mjs`. O hash identifica a cópia inspecionada localmente.

O segundo jogo usa `games/farol-abissal/farol.game-pack.json` e duas cenas estritamente validadas. O manifesto registra dois PNGs originais de 1536×1024 gerados com ImageGen para este projeto. O gerador usa o loader V2, snapshots de render e materialização de imagens do engine. O HTML distribuído incorpora cada imagem uma vez. A sessão V1 controla posição, limites, transição e conclusão. O módulo `rules.mjs` acrescenta os corais, luzes, consumo de oxigênio e bloqueio do destino. A apresentação desenha o tabuleiro e o HUD, com cues Web Audio sintetizados. Para jogar use o build do Farol. O export genérico H09 não inclui essas regras.

- `node --test games/farol-abissal/rules.test.mjs` cobre mapas, rotas, bordas, recifes, oxigênio, luzes únicas, tentativa de atalho, save canônico da sessão e rejeição de dados incompatíveis. O armazenamento no navegador guarda rota e snapshot de sessão. A rota reconstitui as coletas e o oxigênio. O envelope canônico isolado preserva somente a sessão base.
- `npm run smoke:farol` gera o HTML e executa Chrome real com perfil temporário. No Chrome 157, a rota percorreu 19 movimentos no Recife das Brasas e 21 na Fenda Azul. Desfazer, reiniciar, salvar, recarregar, continuar no movimento 21 com uma luz, concluir e jogar novamente passaram. Um gesto de toque emulado em 390×844 moveu o submarino. Zero pedidos externos, falhas de recurso e erros de página. Não houve teste em aparelho físico nem medição de saída sonora.

Os dados deste jogo residem em `games/`. O gate de 13 cenas em `scenes/` permanece separado. A entrega amplia a evidência de conteúdo independente sem certificar escala de produção ou fechar a Meta 4.

## Escopo dos testes anteriores

Esta matriz cobre dois cenarios independentes. O jogo integrado H09 conserva `fixtures/v2-regression/lantern-trail.baseline.json`; o corredor autorado usa `fixtures/v2-regression/codex-authoring-repeat.baseline.json`. Ambos sao fixtures internos aos testes e nao criam formato publico novo.

## Lantern Trail (H09)

O baseline H09 combina os reports existentes `VisualRegressionBaselineReport v1` das cenas, o SHA-256 do PNG e o report de `V2 Game Export v1`.

O [guia Codex-first de adaptacao](V2_LANTERN_TRAIL_ADAPTATION_GUIDE.md) cria uma variante com objetivo e asset alterados. Seus hashes sao proprios; esta matriz continua fixada no Lantern Trail original.

A [auditoria de saida da Meta 4](V2_META4_EXIT_AUDIT.md) reproduziu objetivo do pack desalinhado do marcador visual sem falha no loader/export. O hardening H09 posterior rejeita esse caso e a saida desalinhada antes de salvar/exportar; a matriz pequena ainda e especifica do Lantern Trail.

| Area | Fixture/comando | Evidencia exigida | Limite |
| --- | --- | --- | --- |
| Cenas/visual | `node --test engine/runtime/test/v2-regression-matrix.test.mjs` | `trail` e `grove` validam `VisualRegressionBaselineReport v1`: viewport 160x96, 17 drawCalls (16 rect, 1 sprite), assetId e hashes de snapshot/SVG fixos. | Hash estrutural/SVG; nao e pixel-diff nem prova de decodificacao no browser. |
| Gameplay | `v2-game-session-h09.test.mjs`, `v2-game-cross-interface-h09.integration.test.mjs` | Menu -> `trail` -> 3 movimentos -> `grove` -> 2 movimentos -> completo; bordas e actions invalidas rejeitadas; runtime/CLI/MCP equivalentes. | Grid cardinal pequeno, sem ECS loop, colisao geral ou rota. |
| Contratos/manifesto | `v2-regression-matrix.test.mjs`, `v2-game-export-h09.test.mjs`, `v2-game-cross-interface-h09.integration.test.mjs` | Pack com campo extra ou largura nao inteira falha no schema; referencias/entrada inseguras falham; as duas cenas passam `validate_scene` MCP e validacao estrita no loader. Loader H09 rejeita objetivo/saida desalinhados dos marcadores e camera fora da origem com paridade runtime/CLI/MCP. | Regra de marcadores e especifica do pack H09; nao substitui auditoria geral de Scene Document v1. |
| Asset | `v2-regression-matrix.test.mjs` | PNG de 109 bytes tem SHA-256 fixo; PNG ausente faz export falhar antes de criar HTML. | O report visual usa assetId, nao bytes PNG; o smoke Chrome confirma decodificacao/desenho. |
| Save | `v2-regression-matrix.test.mjs`, `v2-game-cross-interface-h09.integration.test.mjs`, `npm run smoke:h09:browser` | Save canonico CLI usa envelope/checksum, restaura estado em `grove` e rejeita checksum adulterado; sem `saveOutDir` o report omite campos de save. Browser rejeita snapshot com tick adulterado e mantem estado anterior. | Browser guarda payload StateSnapshot v1 em textarea/localStorage, sem envelope Savegame v1. |
| Export | `v2-regression-matrix.test.mjs`, `npm run smoke:h09:browser` | HTML de 20.218 bytes/SHA-256 fixos, 2 sprites inline e LF normalizado; export runtime/CLI/MCP identico; Chrome executa copia isolada, sem requests externos. | Hash de bytes detecta qualquer mudanca textual, inclusive CSS; nao substitui inspecao visual. |
| Redraw/audio | `npm run smoke:h09:browser` | Chrome real pinta 1 vez ao iniciar e 3 vezes nos 3 movimentos; 200 ms ocioso sem pintura extra; cue sintetizado em transicao/objetivo; sem erro de pagina/recurso. | Contagens observadas no Canvas, nao tempo de frame nem audicao humana. |
| Custo do export | `npm run bench:v2:export` | Nove builds no mesmo processo: 2 aquecimentos + 7 amostras; report/hash/bytes devem permanecer identicos. | Tempo e diagnostico local, sem threshold de CI ou promessa para outra maquina. |

No fechamento inicial desta matriz, Windows x64/Node 24.15.0 mediu build aquecido minimo 5,456 ms, mediana 6,051 ms e maximo 7,803 ms; HTML de 20.218 bytes e hash `d26379737a4ae558d2c92e1057508c55cb00a0861ed3f66dd2270eb17465a046` estaveis nas sete amostras. Chrome 154.0.8037.57 executou o arquivo isolado, carregou/desenhou o sprite e fez zero requests externos. As medidas sao deste ambiente e nao definem budget universal.

Para revisar uma alteracao intencional, execute os reports e o export de novo, inspecione o diff de cena/asset/HTML e so entao atualize o fixture. Mudar o fixture apenas para fazer o teste passar anula a regressao. `npm test`, `npm run validate:scenes`, `npm run smoke` e o smoke Chrome separado continuam os gates do slice. A primeira execucao hospedada de H07 deve ser conferida apos push/PR; esta matriz nao declara CI remoto verde.

O gate posterior de consistencia pack↔marcadores preservou o HTML original de 20.218 bytes/hash e acrescentou sete negativos cross-interface sem HTML parcial. `npm run smoke` passou com 957/957 testes, cenas 10/10 e Chrome real no pack original e Long Grove; o benchmark local do export teve mediana 5,408 ms em sete amostras aquecidas, sem budget universal.

A [prova Codex-first de autoria com prefab](V2_CODEX_PREFAB_AUTHORING_PROOF.md) acrescenta uma fixture **separada** a cobertura V2: origem de componentes em `PrefabUsageReport v2`, validação estrita, movimento bloqueado/livre, loop opt-in e falha antes do HTML para prefab ausente. O teste `codex-prefab-authoring-proof.integration.test.mjs` compara CLI/MCP e inspeciona os metadados da Browser Demo. Esta evidencia nao altera os hashes/baselines H09 nem declara interacao em browser ou matriz de producao geral concluida.

## Corredor autorado (segunda fixture)

### Cobertura atual de save e export em 2026-12-12

O teste `engine/runtime/test/v2-authoring-regression-matrix.test.mjs` usa as duas cenas sem alterar os baselines. Para cada uma, simula um tick com seed 7, publica Savegame v1, confere o snapshot completo e o campo solid do portão. Inverter esse campo no payload salvo sem recalcular o checksum deve impedir a leitura.

O manifesto de teste `fixtures/assets/corridor.asset-manifest.json` associa os PNGs existentes do jogador e do ícone de câmera ao jogador e ao portão. A matriz compara os bytes inline por entidade e os bloqueadores no HTML. O export da cena aberta sem o PNG do portão deve falhar. O [smoke de Chrome](V2_AUTHORING_BROWSER_VERIFICATION.md) verifica também movimento e restauração do estado local com imagens. As duas cenas são exports individuais. Não demonstram transição entre cenas, integração de áudio, pack H09 adicional ou escala de produção.

### Baseline original sem manifesto

A [segunda prova de autoria](V2_REPEATABLE_AUTHORING_PROOF.md) acrescentou cenas de portao fechado/aberto, origem de override e bloqueio diferente via MCP/CLI/loop. O teste `node --test engine/runtime/test/v2-authoring-regression-matrix.test.mjs` fixa agora um baseline independente:

| Area | Evidencia fixada | Negativo e limite |
| --- | --- | --- |
| Visual estrutural | `VisualRegressionBaselineReport v1` completo e valido no schema publicado para `closed` e `open`: viewport 320x180, dois `rect`, layers 2/3, hashes de snapshot/SVG. Os drawCalls das duas cenas sao iguais. | Mover o `transform.x` herdado do prefab de 8 para 9 em copia temporaria muda ambos os hashes. O report nao e pixel-diff. |
| Prefab/origem | SHA-256 do JSON canonico do prefab e projecao portatil completa de `PrefabUsageReport v2`, sem `absolutePath`/`prefabAbsolutePath`. `collision.bounds` vem do prefab em `closed` e da entidade em `open`. | Remover o override de `open` em copia temporaria devolve a origem ao prefab. Os caminhos absolutos continuam no report publico, mas nao no fixture portatil. |
| Gameplay | `MovementBlockingReport v1` completo para o mesmo `InputIntent v1`: `closed` bloqueia em `(0,0)` pelo `gate.corridor`; `open` termina em `(1,0)` sem bloqueadores. O teste de autoria repetivel tambem verifica delta `0/1` no loop e paridade CLI/MCP. | Remover o override de `open` restaura bloqueio e posicao `(0,0)` apesar de manter o report visual identico. Assim, o hash visual isolado nao detecta mudanca de `solid`. |

Sem asset manifest, `visual.sprite` usa retangulos de fallback: `sprite: 0` e `uniqueSpriteAssetIds: []` nao demonstram decodificacao de imagem. A fixture nao exercita save, pack H09, V2 Game Export ou custo do export. Na prova de autoria original, a Browser Demo teve HTML/metadados gerados sem verificacao interativa em navegador real para o corredor. Os smokes Chrome e benchmark da secao H09 pertencem ao Lantern Trail. No fechamento desta ampliacao, os dois testes de matriz passaram juntos (8/8), `npm test` e `npm run smoke` passaram com 964/964, e `validate:scenes` com 13/13. Esta ampliacao nao fecha a matriz V2 em escala de producao nem os criterios 1 e 3 da Meta 4; H07 hospedado segue pendente de push/PR.

### Gate interativo original (2026-10-13)

`npm run smoke:authoring:browser` verifica o corredor em Chrome real, separado de `npm test` e do smoke H09. Cinco casos cobrem as duas cenas CLI com blocking (passo 4), closed sem opcao (movimento livre) e as duas cenas pela API com passo explicito 1. HUD, pixels nativos, Reset, foco, WASD e pausa/resume passaram, sem erros de pagina/recurso ou requests externos. O bloqueio preserva o PNG do canvas; movimento livre o altera; closed/open conservam pixels iniciais iguais. Nenhum hash do fixture foi atualizado.

Por pintura: 1 clearRect, 2 fillRect e 2 strokeRect; nenhum drawImage. RAF continuo enquanto running, distinto do H09. [Doc focal](V2_AUTHORING_BROWSER_VERIFICATION.md) registra ambiente, isolamento, contagens e limites, inclusive o `EPERM` observado em saves concorrentes H08 na primeira suite geral. Isto fecha somente a interacao desta fixture, sem ampliar sua cobertura de save/export/manifesto nem escala de producao.
