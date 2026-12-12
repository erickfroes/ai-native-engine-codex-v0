# Auditoria dos criterios de saida da Meta 4

## Fechamento da Meta 4 · produção indie 2D de pequeno porte

**Critério 1 demonstrado no escopo de jogo pequeno 2D.** A [campanha](V2_REGRESSION_MATRIX.md) usa as operações de sessão V1 sem alterar o núcleo do engine. O caminho executado no navegador cobre menu, dez cenas, coleta, HUD, efeitos, salvamento, retomada, conclusão e reinício no HTML offline. As mecânicas próprias, a trilha sintetizada, a arte procedural e o empacotamento ficam no jogo. A comprovação diz respeito à produção com esse núcleo, sem generalizar o loader H09, a interface MCP ou a 2.5D.

**Critério 2 preservado** pela autoria declarativa repetível. O terceiro jogo não substitui essa evidência.

**Critério 3 demonstrado no escopo medido.** A [matriz](V2_REGRESSION_MATRIX.md) reúne gameplay, visual, saves, exports e manifestos em Lantern Trail, corredor, Farol Abissal e Correio da Lua. A campanha repetida e os testes com 100 e 500 entidades no mesmo mundo acrescentam estabilidade, recuperação determinística e limites locais de latência. Isso permite iniciar a pesquisa V3 isolada. Não certifica produção 2.5D geral, qualquer hardware ou um lançamento público da V2.

**H07 verificado.** A [CI de e32bff4](https://github.com/erickfroes/ai-native-engine-codex-v0/actions/runs/49014197822) conferiu skills, 1046 testes e 13 cenas no Ubuntu 24.04. As referências abaixo à ausência de execução hospedada descrevem checkpoints anteriores.

## Após o teste manual do Farol Abissal

O [segundo jogo integrado](V2_REGRESSION_MATRIX.md) atende à lacuna de conteúdo visual independente apontada na reavaliação anterior. O usuário confirmou funcionamento normal. As provas específicas de transição e retomada vêm do smoke de Chrome. O relato geral não permite concluir que o áudio foi ouvido ou que houve teste em dispositivo móvel físico.

O critério 1 tem evidência de duas produções 2D com o mesmo núcleo. O Farol reutiliza a sessão e os snapshots, com regras, apresentação e montagem próprias. A prova não generaliza esses recursos para o exportador padrão. A coleta, o oxigênio e o desfazer dependem da rota do mergulho. Permanecem no jogo enquanto não houver outro consumidor com as mesmas regras. O critério 3 segue parcial, pois os testes medem percursos específicos, sem caracterizar a escala da produção V2. A autoria declarativa permanece demonstrada no escopo do critério 2.

## Reavaliação de 2026-12-12 anterior ao Farol

O critério 1 continua parcial. O pack `scenes/v2-mini/v2-mini.game-pack.json` liga trail a grove. No checkout local de a13ab40, `npm run smoke:h09:browser` abriu o HTML isolado de 20218 bytes no Chrome 157. O menu iniciou a partida, o sprite foi desenhado, a transição ocorreu em três movimentos e o snapshot restaurou grove em (0,1). O navegador rejeitou tick divergente, terminou em cinco movimentos e não fez pedidos externos. O contador de Web Audio confirma a criação de um cue sintetizado. Não verifica saída audível nem reprodução de arquivo.

Na integração de 1040 testes, `engine/runtime/test/v2-game-cross-interface-h09.integration.test.mjs` comparou fluxo, save canônico e export entre runtime, CLI e MCP e rejeitou marcadores desalinhados. O navegador usa o snapshot local, sem o envelope canônico. A variante de `v2-game-adaptation-guide.integration.test.mjs` muda a meta e copia o mesmo PNG. Isso demonstra adaptação sem mudança arquitetural nesse exemplo. Falta demonstrar um segundo jogo integrado com conteúdo visual independente. O critério 2 permanece fechado no escopo da [autoria repetível](V2_REPEATABLE_AUTHORING_PROOF.md).

O critério 3 também é parcial. Em `engine/runtime/test/v2-regression-matrix.test.mjs`, hashes de PNG, relatórios estruturais, HTML normalizado, negativos de pack, sprite ausente e save adulterado protegem Lantern Trail. No corredor, a remoção do override altera o bloqueio mesmo quando o relatório visual permanece igual. O menor caso ausente na revisão foi confrontar os dois estados com manifesto, export portátil e save. Acompanhe a [matriz atual](V2_REGRESSION_MATRIX.md) para a cobertura posterior. Não há prova geral de escala de produção.

## Registro histórico

Auditoria de 2026-09-27 sobre o estado apos H09, a [matriz de regressao do Lantern Trail](V2_REGRESSION_MATRIX.md) e o [guia de adaptacao](V2_LANTERN_TRAIL_ADAPTATION_GUIDE.md). O alvo de `ROADMAP.md` e uma base de producao pequena para jogos 2D/2.5D; um exemplo bem-sucedido e evidencia, mas nao transforma automaticamente todas as superficies em workflow geral de producao.

Este documento preserva a reproducao historica do defeito pack↔marcador. O slice posterior de consistencia H09 fechou esse gate especifico; naquele checkpoint os tres criterios gerais da Meta 4 permaneciam abertos. Evidencias posteriores estao registradas abaixo.

| Criterio | Evidencia atual | Veredito e lacuna |
| --- | --- | --- |
| Produzir jogo pequeno multi-cena com UI, audio, save/load e assets sem refatorar a arquitetura | H09 iniciou, jogou, trocou de cena, salvou/carregou e exportou duas cenas; a variante Long Grove mudou objetivo e path de asset sem refatoracao. CLI/MCP e Chrome real passaram. | **Parcial.** Comprova um jogo 2D de duas cenas, movimento cardinal em grid e cue Web Audio sintetizado. O loader exige exatamente duas cenas e fluxo entrada→objetivo; o save do browser e StateSnapshot, diferente do envelope canonico CLI. A divergencia pack↔marcador reproduzida abaixo impede tratar a adaptacao como authoring seguro por si so. |
| Codex gerar cenas, prefabs e mecanicas usando skills e MCP | Skills locais orientam gameplay, assets e slices V2; MCP valida cenas/prefabs, inspeciona uso e executa/exporta o jogo. O guia adapta arquivos por copia e edicao, com teste cross-interface. | **Nao demonstrado como fluxo completo.** O teste da variante nao cria prefab nem mecanica nova; `player-remix.png` e copia dos mesmos bytes do PNG original. As tools MCP atuais de H09 validam/executam/exportam, sem operacao de authoring. Uma prova controlada de autoria ainda e necessaria. |
| Matriz cobrir gameplay, visual, saves, exports e manifests em escopo de producao V2 | `V2_REGRESSION_MATRIX.md` cobre as cinco areas no Lantern Trail original, incluindo hashes estruturais/HTML, negativos, save adulterado e Chrome. | **Parcial.** O baseline e de um jogo H09; o teste da variante cobre um caminho feliz adicional, sem matriz propria de negativos/escala. Nao ha pixel-diff nem budget geral de frame time/export, e a matriz atual nao detecta desalinhamento pack↔marcador. |

Nenhum dos tres criterios gerais e marcado como concluido nesta auditoria. A Meta 4 continua aberta; isso nao desfaz os slices H09, matriz e guia ja validados.

## Lacuna reproduzida: objetivo operacional e marcador visual divergem

Em copia temporaria de `scenes/v2-mini/`, alterei apenas `scenes[1].goal.x` de 2 para 3 no pack. `loadV2GamePackV1` aceitou o pack e suas cenas estritas; `buildPortableV2GameV1` gerou HTML de 20.218 bytes; seis movimentos levaram a sessao a `complete` em `(3,1)`. O `RenderSnapshot v1` de `grove` manteve `goal.lantern` em `(64,32)`, quando a celula do objetivo agora corresponde a `(96,32)`. A copia temporaria foi removida. O teste cross-interface H09 que chama MCP `validate_scene` nas duas cenas passou antes da reproducao.

O loader em `engine/runtime/src/game/v2-game-export-v1.mjs` valida o pack e cada cena separadamente. A regra de objetivo em `v2-game-session-v1.mjs` usa as coordenadas do pack; o desenho usa o transform da entidade. O [guia](V2_LANTERN_TRAIL_ADAPTATION_GUIDE.md) instrui a alterar ambos, mas o contrato ainda aceita a divergencia. A mesma classe de risco existe para a saida `trail.exit` e o marcador `gate.grove`; essa metade precisa de teste negativo proprio antes de ser declarada reproduzida.

## Slice recomendado na auditoria (fechado depois)

**Consistencia pack↔marcadores do jogo H09 v1.** Definir e validar, na superficie opt-in do pack H09, como saida e objetivo operacionais se alinham aos marcadores visuais das cenas. Preservar `Scene Document v1`, `validate_scene` legado e os exports anteriores. O gate de fechamento deve demonstrar:

1. Pack original e variante Long Grove continuam validos, com marcador na celula operacional correspondente.
2. Objetivo deslocado apenas no pack falha antes de gerar HTML; cobrir tambem saida desalinhada e marcador ausente/invalido conforme o contrato escolhido.
3. Runtime, CLI e MCP retornam falha coerente para a mesma entrada, e um teste de navegador confirma o caminho valido quando a apresentacao for afetada.
4. Nenhum baseline e atualizado apenas para ocultar a regressao.

Depois desse gate, a menor prova do segundo criterio e uma fixture Codex-first com prefab e uma mecanica pequena composta de capacidades ja existentes, validada por `validate_scene_strict`, `validate_prefab`, `inspect_prefab_usage_v2` e execucao/export conforme a superficie usada. Se H09 nao consumir essa composicao, registrar o limite e propor contrato separado em vez de forcar a integracao. A matriz de producao V2 deve crescer a partir dessas evidencias, sem antecipar editor-lite, particle-lite, route solving ou 3D.

**Evidencia posterior:** a [fixture de autoria com prefab e Movement Blocking v1](V2_CODEX_PREFAB_AUTHORING_PROOF.md) executou essa prova controlada no fluxo de cena V1, com reports MCP/CLI e loop headless. A geracao da Browser Demo foi verificada, mas a interacao em navegador real nao foi. H09 nao consome essa fixture. Isto melhora a evidencia do segundo criterio sem mudar o veredito historico desta auditoria nem fechar os tres criterios gerais.

A [reavaliacao focal posterior do criterio de autoria](V2_META4_AUTHORING_REASSESSMENT.md) explicita o veredito parcial e o segundo experimento necessario. Ela nao altera a reproducao nem os resultados historicos registrados aqui.

A [segunda prova Codex-first](V2_REPEATABLE_AUTHORING_PROOF.md) executou esse experimento e fechou posteriormente apenas o criterio de autoria no escopo declarativo. Os criterios de jogo integrado e matriz de producao e a Meta 4 continuam abertos; esta auditoria permanece historica.

H07 passou localmente; sua primeira execucao hospedada permanece pendente ate push/PR. Esta auditoria e diagnostica: nao implementa a validacao pack↔marcador nem declara CI remoto verde.

Validacao desta auditoria: teste H09 cross-interface 2/2 (inclui MCP `validate_scene` nas duas cenas), reproducao temporaria do desalinhamento, `npm run smoke` com 949/949 testes, `npm run validate:scenes` 10/10 e `git diff --check` sem erro. Nao houve alteracao de runtime, cena ou schema neste pacote.
