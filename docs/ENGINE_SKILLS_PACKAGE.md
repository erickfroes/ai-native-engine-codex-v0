# Engine Skills Package

O projeto mantém **19 skills locais** em `.agents/skills/` e **duas skills de plugin**. [AGENTS.md](../AGENTS.md) reúne regras globais. O [handoff](CODEX_HANDOFF.md) define a prioridade. Consulte a [avaliação](ENGINE_SKILLS_EVALUATION.md) para resultados por data e o [guia de integração](CODEX_ENGINE_INTEGRATION.md) para o MCP, as fontes OpenAI e skills.sh e os critérios de distribuição.

A entrega original criou instrucoes e ajustou planejamento; nao corrigiu os defeitos do runtime. Depois, H01-H06, H08 e H09 foram fechados e validados localmente; H07 configurou o gate CI e passou localmente, com execucao hospedada ainda pendente de push/PR. Ampliar skills/docs/tooling nao fecha gates de runtime, browser ou producao V2.

## Catalogo e uso

| Skill | Quando usar | Limite principal |
| --- | --- | --- |
| [review-engine-slice](../.agents/skills/review-engine-slice/SKILL.md) | Revisar uma etapa ou diff, localizar regressões e provas faltantes | Somente leitura. A saída de uma versão cabe a `audit-engine-readiness` |
| [plan-engine-3d](../.agents/skills/plan-engine-3d/SKILL.md) | Projetar uma prova de 3D, editor ou escala com alternativas e orçamento | Planejamento sem executar V3 ou promover a versão |
| [extend-engine-mcp](../.agents/skills/extend-engine-mcp/SKILL.md) | Integrar uma nova operação ao catálogo, despacho, CLI e runtime | Para corrigir apenas a aceitação de entrada inválida, usar `harden-engine-contracts` |
| [continue-engine-slice](../.agents/skills/continue-engine-slice/SKILL.md) | Retomar o menor recorte recomendado no handoff com escopo, delegacao e gates | Nao para apenas explicar o handoff; nao executa o roadmap inteiro |
| [maintain-engine-skills](../.agents/skills/maintain-engine-skills/SKILL.md) | Criar, revisar e avaliar workflows por lacunas reais, gatilhos e evidencias | Nao implementa features de gameplay nem instala packs por implicacao |
| [close-engine-slice](../.agents/skills/close-engine-slice/SKILL.md) | Validar o pacote autorizado, revisar diff, alinhar handoff e oferecer continuidade | Nao transforma auditoria somente leitura em edicao; gate pendente permanece aberto |
| [create-gameplay-system](../.agents/skills/create-gameplay-system/SKILL.md) | Novo system ECS, comportamento ou integracao de gameplay que exige codigo | Componentes sao dados; nao para composicao com mecanicas existentes |
| [author-prefab-gameplay](../.agents/skills/author-prefab-gameplay/SKILL.md) | Compor cena 2D, `entity.prefab` e mecanica existente com efeito medido | Nao cria system nem integra automaticamente o pack H09 |
| [author-ui-screen](../.agents/skills/author-ui-screen/SKILL.md) | Autorar `ui.screen`, widgets e semantica existente, conferindo reports e overlay | Preview interativo e opt-in so na Browser Demo; exports e save canonico de UI nao ganham comportamento |
| [compose-scene-flow](../.agents/skills/compose-scene-flow/SKILL.md) | Compor refs explicitas de cenas e inspecionar transicao/composicao | Reports nao executam transicao; jogo operacional integrado usa `build-v2-game-slice` |
| [author-audio-feedback](../.agents/skills/author-audio-feedback/SKILL.md) | Autorar clips/bancos/eventos existentes e feedback pequeno no preview opt-in | Cues sintetizados nao provam playback de arquivos; exports continuam passivos |
| [build-v2-game-slice](../.agents/skills/build-v2-game-slice/SKILL.md) | Planejar ou implementar jogo V2 pequeno com gameplay, transicao, save/load e export | Nao para manifesto report-only, mecanica isolada ou 3D |
| [import-asset-pack](../.agents/skills/import-asset-pack/SKILL.md) | Entrada de assets locais, manifestos, atlas/material e prefabs iniciais | Usar interfaces existentes; nao supoe rebuild, importador 3D ou pipeline pesado |
| [add-networked-entity](../.agents/skills/add-networked-entity/SKILL.md) | Entidade replicada, snapshots de rede e mensagens com versao/direcao/payload | Nao para snapshot local; contrato de rede nao prova transporte multiplayer ou authority operacional |
| [preserve-engine-state](../.agents/skills/preserve-engine-state/SKILL.md) | Perda de campos, nao determinismo, copia, JSON canonico, checksum, save/load e replay | Nao cria mecanica nem novo formato de save; preserve compatibilidade V1 |
| [harden-engine-contracts](../.agents/skills/harden-engine-contracts/SKILL.md) | Entradas invalidas aceitas por schemas, registro de systems ou MCP | Nao para mera validacao/autoria de cena valida; provar negativos e paridade |
| [verify-browser-runtime](../.agents/skills/verify-browser-runtime/SKILL.md) | Input, Canvas, audio, animacao e HTML em navegador real | Hashes/mocks nao substituem browser; smoke H09 nao cobre qualquer outra cena |
| [profile-engine-export](../.agents/skills/profile-engine-export/SKILL.md) | Medir e corrigir I/O repetido, cache e tamanho do export HTML portatil | Nao para frame time ou simples importacao de assets; registrar cenario e custo |
| [audit-engine-readiness](../.agents/skills/audit-engine-readiness/SKILL.md) | Confrontar capacidades, evidencias e criterios de saida de uma meta/versao | Auditoria nao autoriza implementacao; report/preview nao demonstra runtime integrado |

Prioridades, evidencias e criterios de saida: [Engine Hardening Plan](ENGINE_HARDENING_PLAN.md). A ordem de trabalho e mantida em [CODEX_HANDOFF](CODEX_HANDOFF.md), nao nas skills.

As seis adicoes de 2026-10-13 sao `continue-engine-slice`, `maintain-engine-skills`, `author-ui-screen`, `compose-scene-flow`, `audit-engine-readiness` e `author-audio-feedback`. `author-prefab-gameplay` foi adicionada depois do pacote original de seis; a [avaliacao historica](ENGINE_SKILLS_EVALUATION.md) preserva a prova independente que a distinguiu de `create-gameplay-system`.

O plugin opcional fornece [engine-bootstrap](../plugins/engine-codex-integration/skills/engine-bootstrap/SKILL.md) para iniciar uma estrutura e [engine-playtest](../plugins/engine-codex-integration/skills/engine-playtest/SKILL.md) para exercitar Lantern Trail. Ele usa o MCP do checkout e não é necessário para as skills locais.

## Ciclo de continuidade

```text
$continue-engine-slice → domínio → $review-engine-slice → $close-engine-slice → convite
```

1. `continue-engine-slice` rele a `Linha de seguimento recomendada`, declara objetivo/fora de escopo/gates e escolhe apenas a skill de dominio pertinente.
2. A skill de dominio produz a mudanca ou evidencia autorizada, usando contratos e CLI/MCP reais; pedido somente leitura continua somente leitura.
3. `review-engine-slice` confronta a etapa com o pedido sem modificar arquivos. O autor trata as regressões confirmadas e repete os testes afetados.
4. `close-engine-slice` compara diff e evidencias, registra pendencias e atualiza continuidade quando autorizado. A entrega apresenta `Resumo` e `Checklist` antes do convite.
5. O convite oferece a proxima chamada ao usuario. Nao executa outro recorte, agenda trabalho, cria chat, faz commit ou push.

Chamada pronta:

```text
Use $continue-engine-slice para executar o menor recorte recomendado em
docs/CODEX_HANDOFF.md; ao concluir, use $close-engine-slice.
```

No app, o convite pode usar `:codex-followup` quando disponível. Consulte `npm run codex:progress` e a linha vigente do [handoff](CODEX_HANDOFF.md).

```bash
npm run skills:next -- --json
```

`skills:next` e somente leitor da secao do handoff: nao escolhe skill, executa comandos nem comprova os gates ali listados. Leia tambem os contratos e artefatos referenciados.

Exemplo historico do pacote H09 concluido:

```text
Use $build-v2-game-slice e $close-engine-slice para executar H09 do handoff:
integre duas cenas pequenas com inicio, gameplay, transicao, save/load e export;
verifique o fluxo no navegador real e no artefato portatil independente.
```

Exemplo historico de investigacao anterior a H02, nao defeito atual:

```text
Use $harden-engine-contracts para investigar por que toString e reconhecido
como system registrado. Reproduza em memoria e apresente o menor patch.
```

O pacote nao supoe editor, importador 3D, transporte multiplayer ou comando de rebuild ja implementados.

## Descoberta e limites

Cada skill local usa `SKILL.md` com `name`/`description` e `agents/openai.yaml` com `interface.display_name`, `short_description` e `default_prompt` contendo `$nome-da-skill`. Descricoes curtas com gatilho e limite no inicio ajudam a selecao; referencias e procedimento sao carregados somente quando pertinentes. Preserve politicas existentes; ausencia de `policy.allow_implicit_invocation` usa o padrao permitido. Essa estrutura segue [OpenAI: Build skills](https://learn.chatgpt.com/docs/build-skills).

O [validador dependency-free](../tools/skills/validate-skills.mjs) usa um perfil local simples, nao YAML completo:

- Frontmatter: somente `name` e `description`, strings plain ou entre aspas em uma unica linha. Nome igual a pasta, lowercase-hyphen e ate 64 caracteres; descricao ate 1024 caracteres.
- Interface: somente o mapa `interface` com as tres strings entre aspas `display_name`, `short_description` (25-64 caracteres) e `default_prompt`, com filhos indentados por exatamente dois espacos. Prompt menciona `$nome-da-skill`.
- Politica opcional: somente `policy.allow_implicit_invocation`, booleano `true`/`false` sem aspas e com dois espacos de indentacao. Nao ha campos `dependencies`, icons ou metadata adicional neste perfil.
- Chaves duplicadas/desconhecidas, nesting extra, valores multiline/flow, tags, aliases e anchors sao erros explicitos. Aspas duplas usam escapes JSON; aspas simples escapam apostrofo com `''`. Comentarios/linhas vazias sao aceitos.

Esses limites sao convencao deste repositorio, nao a especificacao YAML geral nem todos os metadados que o Codex suporta. Se `metadata`, `dependencies`, icons ou outros campos oficiais forem necessarios, ampliar o perfil com contrato/testes em vez de remover ou regenerar dados existentes apenas para passar o gate. O pacote nao introduz override de invocacao implicita. O conteúdo do plugin é inventariado separadamente, sem exigir que seja copia das interfaces locais.

O gate local rejeita symlinks no inventario e nao le `SKILL.md`, interface ou paths resolvidos fora da raiz. Isso nao e limitacao geral do Codex, que aceita pastas de skills symlinked: [OpenAI: Build skills](https://learn.chatgpt.com/docs/build-skills).

O Codex descobre `.agents/skills` no repositorio; se uma atualizacao nao aparecer, reinicie a sessao. Nao e necessario instalar pacote npm, copiar skills para uma pasta global ou instalar o plugin opcional. Nenhum pack externo foi instalado, copiado ou publicado no skills.sh neste pacote. Descoberta local: [OpenAI: Build skills](https://learn.chatgpt.com/docs/build-skills).

Os paths de codigo nas instrucoes partem da raiz do repo. O MCP local e preferido para operacoes de dominio; quando nao estiver conectado, use o servidor stdio existente ou a CLI equivalente e registre qual interface foi realmente exercitada. Confirme a existencia de cada comando citado antes de usa-lo.

## Fontes consultadas em 2026-10-13

Sintese de principios aplicados ao engine, nao transcricao de skills externas. Instaladores, wrappers e regras de outros agentes nao foram importados.

| Fonte | Principio aplicado |
| --- | --- |
| [OpenAI: Build skills](https://learn.chatgpt.com/docs/build-skills) | Responsabilidade unica, descoberta local, gatilhos claros e referencias condicionais |
| [OpenAI: Rethinking skills and prompts for GPT-6 Astra](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra) | Reduzir instrucoes repetidas; nao duplicar regras globais nem a prioridade do handoff nas skills |
| [OpenAI: Testing Agent Skills Systematically with Evals](https://developers.openai.com/blog/eval-skills) | Separar estrutura, selecao e comportamento; comparar resultados observaveis com positivos e controles negativos |
| [skills.sh: documentacao](https://www.skills.sh/docs) | Descobrir workflows por capacidade; ranking/audit nao substitui revisao de origem e adequacao |
| [skills.sh: CLI](https://www.skills.sh/docs/cli) | Instalacao altera arquivos/configuracao; pesquisar nao e autorizacao para instalar, e a CLI externa nao e dependencia local |
| [skills.sh: verification-before-completion](https://www.skills.sh/obra/superpowers/verification-before-completion) | Vincular conclusao ao comando, resultado e evidencia atual pertinente, sem promover logs antigos |
| [skills.sh: systematic-debugging](https://www.skills.sh/obra/superpowers/systematic-debugging) | Reproduzir e testar a causa antes do patch, preservando um controle de regressao |
| [skills.sh: skill-creator](https://www.skills.sh/anthropics/skills/skill-creator) | Iterar gatilhos e procedimento a partir de casos reais e avaliacao independente; nao alegar ganho de tokens/latencia sem medicao |

## Base historica consultada em 2026-09-27

O texto foi escrito para este engine. As fontes servem de referencia de estrutura e metodo; nenhum pacote externo foi instalado ou copiado integralmente.

| Fonte | Aplicacao neste pacote |
| --- | --- |
| [OpenAI: Build skills](https://learn.chatgpt.com/docs/build-skills) | Uma responsabilidade por skill, metadados de descoberta, instrucoes curtas, escopo local e `agents/openai.yaml` |
| [OpenAI: Testing Agent Skills Systematically with Evals](https://developers.openai.com/blog/eval-skills) | Casos positivos, controles negativos e avaliacao de resultados observaveis |
| [skills.sh: documentacao](https://www.skills.sh/docs) | Organizacao de workflows reutilizaveis e descoberta por capacidade |
| [skills.sh: systematic-debugging](https://www.skills.sh/obra/superpowers/systematic-debugging) | Reproduzir e localizar a causa antes de corrigir |
| [skills.sh: verification-before-completion](https://www.skills.sh/obra/superpowers/verification-before-completion) | Vincular afirmacoes de conclusao a comandos e resultados |
| [skills.sh: webapp-testing](https://www.skills.sh/anthropics/skills/webapp-testing) | Inspecionar a aplicacao renderizada e exercitar interacoes reais |

As convencoes especificas de outros agentes, wrappers Python e instaladores dessas referencias nao se tornam dependencias deste repo. Escolha ferramentas ja disponiveis e respeite a autorizacao da tarefa.

## Validacao do pacote

```bash
npm run validate:skills -- --json
npm run skills:next -- --json
npm run verify:codex
npm test
npm run validate:scenes
npm run smoke
```

- `validate:skills` verifica estrutura/frontmatter/interface e referencias locais no perfil suportado, listando as 19 locais e as duas do plugin separadamente. Nao testa a qualidade da selecao ou implementacao.
- Executar tambem os testes focados de tooling e `quick_validate.py` da skill de sistema `skill-creator`, quando disponivel; registrar indisponibilidade, nao um passe presumido.
- Avaliar os 30 casos positivos/negativos de `fixtures/skills/selection-cases.json` com avaliador independente. Entregar somente prompts e nomes/descricoes, sem `required`/`forbidden`; comparar escolhas com o gabarito depois. Nao usar correspondencia de palavras como avaliacao de selecao.
- Exercitar dois cenarios somente leitura por avaliador independente: A, plano de continuidade; B, auditoria de fechamento. O mesmo agente pode receber ambos, com artefatos brutos e sem respostas esperadas; registrar fronteiras de autorizacao e o convite, sem iniciar o proximo recorte.
- Os gates gerais do repositorio acima continuam pertinentes ao pacote. Browser, performance, MCP de cena e comandos H09 entram quando a superficie correspondente for afetada; nao estender a cobertura H09 para o corredor.
- Registrar estrutura, selecao, comportamento, runtime, mock/VM e navegador real como evidencias distintas em [Engine Skills Evaluation](ENGINE_SKILLS_EVALUATION.md). No checkpoint operacional, browser real do corredor ainda estava pendente; a verificacao posterior tem doc propria. Criterios 1/3 da Meta 4 e H07 hospedado permanecem pendentes.
