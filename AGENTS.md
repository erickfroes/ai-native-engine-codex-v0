# AGENTS.md

## Missão do repositório

Este projeto implementa um **game engine AI-native**.
O objetivo é maximizar:

- clareza estrutural,
- segurança de mudança,
- validação automática,
- produtividade com Codex.

## Roadmap de produto

A evolucao do engine segue uma progressao explicita:

- V1: jogos pequenos 2D;
- V2: jogos 2D/2.5D de escopo indie;
- V3: 3D indie;
- V4: runtime/editor AA;
- V5/V6: caminho aspiracional para 3D AAA.

Antes de propor uma feature grande, verifique `ROADMAP.md` e `docs/ENGINE_VERSION_ROADMAP.md`. Nao pular direto para metas AAA sem fechar as metas anteriores.

## Orquestracao intensiva com subagentes

Para pacotes medios ou grandes, use subagentes de forma explicita:

- `explorer` ou agente equivalente para mapear o estado real;
- `engine_architect` para limites arquiteturais;
- `render_architect` para impacto visual/render;
- `gameplay_worker` para implementacao de sistemas;
- `asset_pipeline_architect` para manifests/assets;
- `tooling_editor_architect` para editor/tooling;
- `netcode_architect` para networking/authority;
- `qa_contract_auditor` para schemas, fixtures, CLI/MCP e cross-interface;
- `perf_auditor` para performance, determinismo e regressao.
- `docs_handoff_auditor` para README, STATUS, ROADMAP, handoff e checklists.

Subagentes devem reduzir risco, nao aumentar escopo. Se um subagente sugerir mudanca fora da meta, registre como backlog.
Atualizacao de `docs/CODEX_HANDOFF.md`, roadmap ou estrategia de continuidade tambem conta como pacote que exige subagentes.

## Antes de editar qualquer coisa

Leia nesta ordem:

1. `README.md`
2. `docs/CODEX_HANDOFF.md`
3. `SPEC.md`
4. `docs/module-contracts.md`
5. `schemas/`
6. este arquivo

## Layout importante

- `engine/runtime/` -> runtime e CLI
- `scenes/` -> fixtures de validação
- `schemas/` -> contratos formais
- `tools/mcp-server/` -> ferramentas MCP do domínio
- `.codex/agents/` -> subagentes especializados
- `.agents/skills/` -> workflows reutilizáveis
- `plugins/engine-codex-integration/` -> pacote opcional de distribuição

## Ciclo de skills

- Antes de retomar, execute `npm run codex:progress`, confira /goal, Git e a linha vigente. Somente o orquestrador acrescenta eventos no handoff. Em divergência, reconcilie antes de avançar.
- Aplique codex-economy, codex-progress, codex-hygiene e codex-refine conforme a tarefa. Consulte `docs/CODEX_SUBAGENT_STRATEGY.md` para delegação, recuperação e retenção.

- Para retomar desenvolvimento, use `continue-engine-slice`: a prioridade vem da `Linha de seguimento recomendada` atual, nao de uma meta fixada na skill.
- Escolha a skill de dominio pelo catalogo em `docs/ENGINE_SKILLS_PACKAGE.md`; autoria de dados existentes nao exige um novo system.
- Para revisar uma etapa delimitada, use `review-engine-slice` em leitura. Para verificar a saída de uma versão, use `audit-engine-readiness`. O parecer registra riscos e evidências antes do fechamento.
- Para encerrar um recorte autorizado, use `close-engine-slice` com evidencias atuais, `Resumo`, `Checklist` e uma chamada pronta para `continue-engine-slice`.
- A chamada e um convite ao usuario, nao autorizacao para executar outro recorte, criar chat, agendar, commitar ou publicar.
- Ao mudar skills ou seus helpers, rode `npm run validate:skills` e os testes focados. `npm run skills:next -- --json` apenas le o recorte, sem executa-lo.

## Regras de mudança

1. Faça a menor mudança defensável.
2. Não misture refatoração ampla com feature nova.
3. Não introduza comportamento implícito quando um contrato formal resolver.
4. Se um schema mudar, atualize validação, documentação e fixtures.
5. Se a mudança tocar render, registre impacto de performance.
6. Se a mudança tocar rede, mantenha versão, direção e payload explícitos.
7. Se a mudança tocar savegame, preserve compatibilidade ou documente migração.
8. Componentes ECS devem permanecer dados simples; comportamento vai para sistemas.

## Use MCP quando apropriado

Sempre prefira as ferramentas MCP do projeto para:

- validar cenas;
- inspecionar erros de contrato;
- medir se uma alteração manteve os invariantes esperados.

Se a tool existir, não replique manualmente por edição cega de arquivos.

## Quando usar subagentes

- `render_architect`: pipeline de render, materiais, frame graph, métricas visuais.
- `gameplay_worker`: implementação direta de sistemas e integrações.
- `perf_auditor`: benchmark, replay e regressões.
- `docs_handoff_auditor`: alinhamento de `CODEX_HANDOFF`, roadmap, status e linha de continuidade.

## Definição de pronto

Uma tarefa só está pronta quando, se aplicável:

- contratos relevantes continuam válidos;
- `npm test` passa;
- `npm run validate:scenes` passa;
- cenas de exemplo continuam carregando;
- documentação curta foi atualizada;
- a mudança é revisável em diff pequeno.

## Não fazer

- Não esconder lógica crítica em macros mágicas.
- Não duplicar formato de dados sem motivo forte.
- Não criar dependências cíclicas entre módulos.
- Não acoplar gameplay ao backend gráfico.
- Não introduzir ferramenta GUI-only se existir necessidade clara de automação.

## Estilo de implementação

- nomes claros;
- poucas abstrações por arquivo;
- comentários explicam intenção, não o óbvio;
- testes pequenos e reproduzíveis;
- exemplos mínimos funcionais.

## Instrução operacional para Codex

Se a tarefa envolver validação de cena, use a tool MCP `validate_scene` antes de editar arquivos.
Se a tarefa for grande, quebre em plano, contrato, implementação, validação e revisão.
Se surgir incerteza sobre comportamento, preserve compatibilidade com a V0 e adicione fixture de teste.
Ao concluir um slice validado, atualize `docs/CODEX_HANDOFF.md` no mesmo pacote, registrando o que fechou e reescrevendo a `Linha de seguimento recomendada` para o menor próximo passo seguro.
Antes de qualquer pacote medio ou grande, use subagentes explicitos; se a tarefa tocar continuidade documental, inclua `docs_handoff_auditor`.
Salvo redirecionamento explicito do usuario, siga a `Linha de seguimento recomendada` vigente em `docs/CODEX_HANDOFF.md`.

## Formato padrao de resposta do Codex

Ao concluir cada passo relevante ou tarefa concluida, o Codex deve sempre apresentar ao usuario:

- `Resumo`: linhas curtas com o que foi feito, alterado ou validado.
- `Checklist`: lista curta com contratos, testes, cenas e docs afetados, marcando o que ficou concluido ou pendente.

Nao esperar o usuario pedir esse formato novamente.
