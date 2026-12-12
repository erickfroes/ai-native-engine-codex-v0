---
name: continue-engine-slice
description: Continuar o desenvolvimento pelo menor recorte recomendado no CODEX_HANDOFF, com escopo, delegacao e gates. Use para retomar o projeto; nao para apenas explicar o handoff.
---

# Continuar o recorte recomendado

## Encontrar a meta vigente

Execute `npm run codex:progress` e reconcilie eventos, /goal e alterações locais
conforme [estratégia](../../../docs/CODEX_SUBAGENT_STRATEGY.md). Preserve os
contadores entre sessões. Se não houver tarefa elegível, informe o bloqueio.

Respeite a leitura inicial de `AGENTS.md` e confira `git status -sb` para separar
trabalho existente do pacote atual. A fonte de prioridade e a secao
`Linha de seguimento recomendada` de `docs/CODEX_HANDOFF.md`, nao o historico da
conversa nem o nome de um Hxx citado nesta skill. Confira dependencias em
`ROADMAP.md` e `docs/ENGINE_VERSION_ROADMAP.md`.

`npm run skills:next -- --json` extrai essa secao sem executar nada. Leia tambem
os docs e artefatos referenciados: a extracao nao prova capacidade ou validacao.
Se a secao faltar, estiver ambigua ou conflitar com evidencias atuais, delimite a
divergencia antes de escolher uma feature. Um redirecionamento explicito do usuario
prevalece; planejar ou investigar somente leitura nao autoriza implementar.

## Executar uma fatia, nao o roadmap inteiro

Declare objetivo observavel, fora de escopo e gates pertinentes. Use o catalogo
em `docs/ENGINE_SKILLS_PACKAGE.md` para escolher somente a skill de dominio
necessaria. Leia seu `SKILL.md` antes de atuar; nao carregue todas as skills.
Confirme interfaces em `tools/mcp-server/src/tool-catalog.mjs` e na CLI real.

Para pacote medio/grande, delegue tarefas independentes com ownership por arquivo
e criterio de entrega; mantenha o caminho critico local. Inclua
`docs_handoff_auditor` quando tocar continuidade e os auditores de dominio que
reduzem risco concreto. Integre e revise os resultados antes de declarar pronto.
Se a superficie de subagentes estiver indisponivel, registre a limitacao.

Ao tocar cenas, use MCP `validate_scene` antes de editar; depois use o gate estrito
e os reports/consumidores afetados. Se MCP nao estiver conectado, use o servidor
stdio existente; declare a interface realmente exercitada. Para comportamento
interativo, hashes e mocks nao substituem navegador real.

Implemente a menor mudanca defensavel ou produza a evidencia pedida. Nao avance
para outro recorte automaticamente, nao altere hashes para esconder regressao e
nao marque um gate de produto como fechado pela existencia de docs ou skills.

## Revisar e encerrar

Antes de fechar, use [review-engine-slice](../review-engine-slice/SKILL.md) para
confrontar a entrega com o pedido. Informe a base, os arquivos da etapa e as
evidências novas. Para mudanças de risco, obtenha uma leitura independente.
Corrija achados confirmados dentro do escopo e repita os testes afetados.
Se faltar evidência, preserve a pendência no fechamento. Em pedido apenas de
plano ou parecer, pare na entrega solicitada.

Quando o pacote autorizado estiver implementado ou verificado, use
[close-engine-slice](../close-engine-slice/SKILL.md) para validar, atualizar o
handoff e entregar `Resumo`, `Checklist` e o convite para a proxima chamada.
Uma falha de gate permanece pendente; o convite nao e execucao automatica,
agendamento, commit, push ou criacao de outro chat.
