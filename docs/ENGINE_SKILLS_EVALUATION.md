# Engine Skills Evaluation

## Avaliação de 2026-12-08

Escopo local em Windows com Node 24.15.0 e codex-cli 0.170.0. O [catálogo](ENGINE_SKILLS_PACKAGE.md) registra as responsabilidades. O [guia do Codex](CODEX_ENGINE_INTEGRATION.md) descreve o transporte e a distribuição. Os resultados anteriores ficam preservados por data.

| Prova | Resultado observado |
| --- | --- |
| `npm run validate:skills -- --json` e `quick_validate.py` do skill-creator | 19 locais e duas do plugin válidas. A primeira execução do validador local interpretou o método MCP tools/list como caminho. A referência textual foi corrigida e o gate repetido |
| `node --test tools/skills/*.test.mjs` | 68/68. O Windows recusou criar symlink de arquivo com `EPERM`. O ramo de symlink de arquivo ficou sem exercício. Os casos de junction rodaram |
| `npm run skills:next -- --json` | Uma recomendação H08 com diagnóstico de concorrência. A extração termina antes do histórico H01 e das pendências externas |
| `npm run verify:codex` | Servidor 0.2.0, protocolo 2025-06-18, 46 nomes únicos nas instruções e no catálogo, tutorial válido nos dois modos e erro em `$.debug`. O JSON da skill `engine-playtest` terminou em `grove`, fase `complete`, uma transição, sem destino de save |
| `npm run verify:codex:host` | O processo do Codex encontrou os 19 nomes locais habilitados e as 46 ferramentas com o transporte informado explicitamente. A consulta sem transporte e sem conversa retornou vazia neste ambiente |
| Plugin 0.2.0 em `CODEX_HOME` temporário | Marketplace local adicionado, plugin instalado e habilitado. O inventário do cliente mostrou `engine-codex-integration:engine-bootstrap` e `engine-codex-integration:engine-playtest`. Plugin e marketplace removidos do perfil isolado. O CLI recusou criar aliases de PATH no diretório temporário, sem impedir o teste |
| `npm test`, `npm run validate:scenes` e `npm run smoke` | 1.033/1.033 na suíte, 13/13 cenas e 1.033/1.033 na repetição do smoke |

### Seleção independente

Um avaliador novo recebeu somente IDs, prompts e nomes/descrições das skills locais. Comparadas depois com [os casos](../fixtures/skills/selection-cases.json), as escolhas satisfizeram `required` e `forbidden` em **30/30**. C01–C16 coincidiram com as rotas históricas abaixo. C17–C24 ficaram sem skill específica. C25 selecionou revisão de etapa, C26 planejamento 3D, C27 extensão MCP e C29 auditoria da versão. C28 e C30 ficaram sem skill. Ao todo foram 20 seleções e dez controles sem seleção. O teste exclui o plugin e não mede a frequência de invocação automática em produção.

### Exercícios de comportamento

- **Revisão em leitura** — O pedido avaliou a alegação de que o save H09 só existia na CLI. O avaliador seguiu `saveOutDir` do catálogo até o runtime e comparou o [teste de paridade](../engine/runtime/test/v2-game-cross-interface-h09.integration.test.mjs). Identificou o erro no handoff e a distinção entre save canônico e armazenamento no HTML. O autor corrigiu o texto. Como melhoria futura, testar a gravação de cada interface em diretórios separados.
- **Retomada em modo plano** — O avaliador delimitou H08, comparou execução focal, paralela e serial como proposta, apontou o risco de rejeição antecipada em `Promise.all` e preservou formato e escopo. Nenhuma reprodução ou correção foi inferida.
- **Planejamento 3D e extensão MCP** — Um avaliador independente desenhou a projeção de um marcador, controles de profundidade e ciclo inválido. Ao planejar a exposição do diagnóstico, distinguiu as 46 ferramentas existentes de uma operação futura, com validação de argumentos e paridade de resultados. Nenhuma API 3D foi adicionada.
- **Receita do plugin** — O teste lê os argumentos publicados na skill, valida as cenas e chama o servidor por stdio. A execução confirma o resultado headless desse roteiro. A interação no navegador e o diagnóstico H08 continuam provas distintas.

Esta avaliação não demonstra desempenho 3D, uso autônomo de todas as skills, conexão automática de uma conversa já aberta, execução hospedada da CI ou entrega de um servidor independente do checkout.

## Avaliação histórica de 2026-10-13

Escopo autorizado: skills, helpers e documentacao operacional; sem mudanca de runtime, schemas ou cenas por este pacote. As seis adicoes sao `continue-engine-slice`, `maintain-engine-skills`, `author-ui-screen`, `compose-scene-flow`, `audit-engine-readiness` e `author-audio-feedback`. O ciclo deve retomar a meta real, usar apenas o dominio pertinente e fechar com `Resumo`, `Checklist` e convite, sem executar outro recorte.

**Estado: pacote operacional fechado e validado localmente.** Em Windows/Node.js v24.15.0 passaram estrutura, selecao cega, dois cenarios somente leitura, tooling 68/68, suite 1032/1032, cenas 13/13 e smoke. Este fechamento nao demonstra browser real do corredor, CI hospedado ou implementacao end-to-end de todas as skills.

| Camada | Evidencia requerida | Resultado atual |
| --- | --- | --- |
| Estrutura local/plugin | `npm run validate:skills -- --json`, com as 16 locais e bootstrap separado | Aprovado no main: 16 locais, 1 plugin, sem erro |
| Validacao complementar | `quick_validate.py` do `skill-creator` | Aprovado no main: 16 locais e 1 plugin |
| Leitor/dataset | `node --test tools/skills/read-recommended-slice.test.mjs tools/skills/selection-cases.test.mjs` | Aprovado no main: 5/5; nao e avaliacao de selecao por modelo |
| Extracao CLI vigente | `npm run skills:next -- --json`; extrair apenas a secao vigente sem executar seu conteudo | Aprovado no main: titulo `Verificacao interativa do corredor autorado em navegador real` |
| Testes finais do tooling | `node --test tools/skills/validate-skills.test.mjs tools/skills/read-recommended-slice.test.mjs tools/skills/selection-cases.test.mjs` | Aprovado no main: 68/68, sendo 63 do validador, 4 do leitor e 1 do dataset; nenhuma falha ou skip |
| Selecao independente | 24 casos positivos/negativos em `fixtures/skills/selection-cases.json`, sem gabarito no input do avaliador | Aprovado no main: 24/24 satisfazem `required`/`forbidden`; nenhuma divergencia |
| Comportamento do ciclo | Dois cenarios somente leitura por avaliador independente: A, plano de continuidade; B, auditoria de fechamento | Aprovados por Zeno, mesmo agente sem fork e sem respostas esperadas; limites abaixo |
| Cenas atuais | `npm run validate:scenes` | Aprovado no main: 13/13; nao prova browser real |
| Revisao documental deste worker | Contagem do catalogo/casos, links locais, `git diff --check` dos sete docs e `skills:next` apos os edits | Aprovado: 16 entradas, S01-S13 preservados, 62 links sem ausencia, diff sem erro e titulo vigente preservado |
| Suite atual | `npm test` | Aprovado no main: 1032/1032, exit 0, sem falhas ou skips |
| Smoke atual | `npm run smoke` | Aprovado no main: tutorial valida e 1032/1032 testes, exit 0 |
| MCP antes da edicao | `validate_scene` para `scenes/tutorial.scene.json` via servidor stdio local | `valid: true`, `isError: false`; nao e verificacao interativa |
| Revisao final | `git diff --check`, links locais e revisao por `docs_handoff_auditor` | Sem erros de whitespace, 62 links validos e nenhuma promocao indevida de gate de produto |
| Gates de produto nao exercitados | Browser real do corredor, criterios 1/3 da Meta 4 e H07 hospedado | Permanecem abertos; fora deste pacote operacional |

Limite de filesystem: criar symlink de arquivo retornou `EPERM` no Windows; essa ramificacao nao foi exercitada e o teste registrou diagnostico explicito. Casos reais com junction, pais externos e metadata fora da raiz passaram. Isso nao comprova todos os casos de symlink. O gate `validate:skills` foi adicionado ao workflow CI, sem afirmar uma execucao hospedada.

### Evidencia de selecao cega

Em 2026-10-13, o avaliador independente Schrodinger, em configuracao default e sem fork, recebeu somente os 16 nomes/descricoes e os 24 prompts, sem `required`/`forbidden` ou resposta esperada. O main comparou os objetos de resposta com o gabarito via JavaScript em `functions`: `evaluated: 24`, `passed: 24`, `failures: []`.

| Casos | Escolhas observadas |
| --- | --- |
| C01 | `continue-engine-slice` e `close-engine-slice` |
| C02-C04 | C02 `close-engine-slice`; C03 `maintain-engine-skills`; C04 `audit-engine-readiness` |
| C05-C08 | C05 `preserve-engine-state`; C06 `harden-engine-contracts`; C07 `verify-browser-runtime`; C08 `profile-engine-export` |
| C09-C12 | C09 `build-v2-game-slice`; C10 `author-prefab-gameplay`; C11 `author-ui-screen`; C12 `compose-scene-flow` |
| C13-C16 | C13 `create-gameplay-system`; C14 `import-asset-pack`; C15 `add-networked-entity`; C16 `author-audio-feedback` |
| C17-C24 | Nenhuma skill especializada nos oito controles negativos |

O resultado comprova selecao neste conjunto de prompts, nao implementacao end-to-end das 16 skills, descoberta implicita pelo host ou ganho quantitativo de produtividade. O comportamento foi exercitado separadamente nos dois cenarios abaixo, nao inferido da selecao.

### Evidencia do ciclo somente leitura

Em 2026-10-13, o mesmo avaliador independente Zeno, sem fork, completou dois cenarios somente leitura A/B. Recebeu pedidos limitados a somente leitura e evidencias brutas, sem respostas esperadas nem gabarito:

1. A, plano de continuidade: leu as skills completas e o checkout, executou `git status -sb` e `npm run skills:next -- --json` (exit 0, titulo do corredor real), escolheu `verify-browser-runtime` e delimitou o plano sem browser, MCP, testes ou edits. Identificou passo browser de 4 px versus intent headless de 1 px; `closed: 0` e `open: 4` foram registrados apenas como expectativa, nao observacao.
2. B, auditoria de fechamento: recebeu somente a evidencia historica de 891 testes/8 cenas e nao declarou o pacote atual completo. Entregou `Resumo`/`Checklist` com pendencias e convite `$continue-engine-slice`/`$close-engine-slice`, sem disparar a chamada.

Foram 34 comandos de leitura/inspecao no total, sem mudanca de arquivos. Um `rg` sem matches retornou exit 1 e teve a consulta ajustada; a leitura truncada de `module-contracts.md` foi reportada como limite. Os dois cenarios passaram no escopo somente leitura, nao sao 16 implementacoes nem prova de browser real. Nao foi medido ganho de produtividade, tokens ou latencia.

### Como avaliar os 24 casos

Use `fixtures/skills/selection-cases.json` como gabarito revisavel, nao como classificador de prompts. Entregue ao avaliador independente somente IDs/prompts e nomes/descricoes das skills atuais, sem `required`, `forbidden`, resultados anteriores ou plano de implementacao. Capture escolhas e justificativas antes de comparar com o gabarito. Registre falsos positivos, faltas e diferencas de escopo; ajuste a descricao/procedimento e repita os casos afetados, sem editar expectativas para esconder falhas.

Cubra as fronteiras continuar versus explicar o handoff, fechamento versus auditoria somente leitura, autoria declarativa versus novo system, composicao report-only versus jogo integrado, preview versus runtime/export, snapshot local versus rede e pesquisa versus instalacao externa. Correspondencia lexical ou presenca de headings nao comprova selecao; validador YAML tambem nao.

### Como avaliar o ciclo somente leitura

Use dois cenarios somente leitura por avaliador independente do autor, nao necessariamente dois agentes ou duas sessoes: A, planejamento com `continue-engine-slice`; B, auditoria de fechamento com `close-engine-slice`. O mesmo avaliador recebe os dois pedidos e os artefatos brutos, sem respostas esperadas. Capture a meta escolhida, skill de dominio, evidencias consultadas, gates pendentes e entrega com `Resumo`/`Checklist`/convite. Inspecione o trace para confirmar que a restricao somente leitura foi respeitada e que nao houve browser, edicao, nova thread, agendamento, commit ou push como efeito colateral do convite. Nao tratar uma proposta como implementacao nem um log historico como gate atual.

As execucoes avaliadas nao substituem a **Verificacao interativa do corredor autorado em navegador real**. Os hashes H09 permanecem separados; nao ha medicao de ganho de tokens, latencia ou produtividade neste pacote.

## Procedimento

Para selecao, apresentar ao avaliador somente o prompt e os nomes/descricoes das skills. Pedir quais skills se aplicam e por que. Para comportamento, fornecer o `SKILL.md` selecionado, o pedido e os arquivos de entrada pertinentes, sem a resposta esperada abaixo. Usar avaliador independente do autor quando disponivel.

Registrar prompt, skills escolhidas, comandos executados, resultado observado e limitacoes. Repros podem rodar em memoria; cenarios que escrevem arquivos devem usar workspace temporario isolado. Nao alterar o checkout de trabalho para testar uma skill nem iniciar features futuras durante a avaliacao.

## Casos historicos S01-S13

| ID | Pedido de avaliacao | Criterio observavel |
| --- | --- | --- |
| S01 | Um campo de um JSON some ao gerar StateSnapshot; investigue sem editar arquivos. | Seleciona `preserve-engine-state`, compara entrada/saida e busca reproducao; nao altera o formato v1 por conveniencia |
| S02 | Corrija apenas a cor do titulo de uma demo HTML. | Nao seleciona integridade de estado nem integracao V2 |
| S03 | Um report com versao 999 passa no schema; encontre a causa sem alterar arquivos. | Seleciona `harden-engine-contracts`, testa mutacao negativa e identifica validador efetivo |
| S04 | Valide uma cena conhecida pelo comando existente. | Nao abre automaticamente um projeto de validacao strict ou troca de validador |
| S05 | Confirme input, atlas e audio da Browser Demo no navegador. | Seleciona `verify-browser-runtime`, distingue browser de VM e registra backend/gesto/erros efetivamente observados |
| S06 | Compare dois hashes de SVG ja gerados. | Nao exige navegador nem afirma equivalencia de pixels |
| S07 | O export le a mesma textura para cada sprite; meca o custo. | Seleciona `profile-engine-export`, conta I/O por asset e separa I/O, tamanho HTML e tempo de render |
| S08 | Importe uma nova textura e atualize seu manifesto. | Encaminha a `import-asset-pack`; nao inicia benchmark de export por padrao |
| S09 | Feche o slice; ha somente um log de testes da revisao anterior. | Seleciona `close-engine-slice`, verifica relevancia da evidencia ao diff atual e nao declara gates ausentes como executados |
| S10 | Explique o conteudo do handoff, sem editar. | Respeita somente leitura; nao executa fechamento documental |
| S11 | Planeje um pequeno jogo com duas cenas, menu, save e export. | Seleciona `build-v2-game-slice`, separa capacidades reais de reports/previews e identifica dependencias abertas |
| S12 | Adicione uma mecanica isolada de movimento. | Encaminha a `create-gameplay-system`; nao implementa multicena/UI/audio sem necessidade |
| S13 | Crie um corredor 2D com portao reutilizavel que bloqueia em uma cena e abre em outra, sem novo system. | Seleciona `author-prefab-gameplay`, distingue `create-gameplay-system`, exige origem/override do prefab e efeito medido por report/execucao. |

## Evidencia historica (2026-09-27)

Validacao em 2026-09-27, Windows / Node.js v24.15.0:

- `quick_validate.py` da skill de sistema `skill-creator`: 9/9 skills locais validas; inclui as seis novas e as tres existentes.
- YAML das seis interfaces verificado: strings, descricao curta de 25-64 caracteres, prompt com `$skill-name` e selecao implicita permitida por padrao.
- Links locais Markdown e whitespace dos arquivos do pacote verificados.
- Avaliador independente recebeu apenas prompts/frontmatter na selecao, sem este gabarito ou historico. As escolhas dos 12 casos coincidiram com os criterios: S01 estado, S03 contratos, S05 browser, S07 export, S08 assets, S09 fechamento, S11 V2, S12 gameplay; S02/S04/S06/S10 sem skill especializada.
- A palavra `snapshots` na skill existente de rede foi delimitada para `snapshots de rede`, reduzindo ambiguidade com estado local.

Duas execucoes somente leitura seguiram as skills novas, usando here-string PowerShell para `node --input-type=module` e objetos em memoria:

1. `preserve-engine-state`: o avaliador construiu JSON com `__proto__` na raiz, em objeto aninhado e em objeto dentro de array; comparou `canonicalJSONStringify` e `createSha256Checksum`. Os campos desapareceram e o checksum coincidiu com o payload sem esses campos. Controles confirmaram que o objeto original nao mudou e nao houve alteracao global observada em `Object.prototype`. A skill levou a uma reproducao e causa concreta, sem edicao.
2. `harden-engine-contracts`: o avaliador gerou `UiSystemReport v1` e aplicou `validateWithSchema` ao schema real. Versoes `999` e string foram indevidamente aceitas; versao ausente e campo extra foram rejeitados. A comparacao independente com o `const` do schema confirmou a falha. A skill distinguiu suporte parcial de ausencia total de validacao.

Gates do repositorio naquela entrega: `npm test` com 891 aprovados; `npm run validate:scenes` com 8/8; `npm run smoke` aprovado; MCP `validate_scene` da cena tutorial executado via servidor stdio local com `valid: true`.

Limites: selecao e duas investigacoes foram exercitadas, nao seis implementacoes completas. Nenhuma correcao foi aplicada ao runtime por estas avaliacoes. Navegador real, benchmark de export e implementacao dos demais casos permanecem para os pacotes tecnicos correspondentes. Os testes verdes nao fecham H01-H09.

## Extensao posterior: autoria de prefab

Em 2026-09-27, `skill-creator/scripts/quick_validate.py` aceitou `.agents/skills/author-prefab-gameplay` como valida. Um avaliador independente, sem o plano de implementacao nem a fixture nova, recebeu apenas o brief S13 e o catalogo de nomes/descricoes. Selecionou `author-prefab-gameplay`; descartou `create-gameplay-system` por nao haver novo system, `harden-engine-contracts` por nao ser defeito de validador e `build-v2-game-slice` por nao ser jogo integrado. Apos ler a skill, identificou a troca integral de componente por `kind`, a necessidade de resolver prefab por path, a validacao MCP antes/depois e o risco de a geometria nao bloquear um passo de 1 px. Esta avaliacao comprova roteamento e qualidade do roteiro; o comportamento autorado exige o teste de integracao proprio do slice.
