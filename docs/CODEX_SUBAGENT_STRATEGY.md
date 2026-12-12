# Codex Subagent Strategy

Este projeto deve ser desenvolvido com Codex como parceiro principal e subagentes como revisores/especialistas por dominio.

## Fontes oficiais de comportamento do Codex

- `AGENTS.md` define instrucoes duraveis do repositorio.
- `.codex/agents/` define agentes customizados por papel.
- `.agents/skills/` empacota workflows repetiveis.
- `.codex/config.toml` define modelo, subagents e MCP local.
- `tools/mcp-server/` expoe tools do engine para validacao/inspecao.

## Operação econômica

Use as skills globais codex-economy, codex-progress, codex-hygiene e codex-refine quando disponíveis. Standard, esforço médio. Sol 6.2 coordena o dia a dia e implementa com gameplay_worker. Para ciclos complexos selecione Astra 6.3 no host, também consultor engine_architect. Luna cobre inventory_explorer, economy_worker e revisão documental. Sol revisa contratos e Terra cobre render_architect. Confira disponibilidade no host. Assinatura, créditos extras e API têm contabilidade separada. Sem medição, deixe custos desconhecidos.

Comece com ferramentas e trabalho direto. Nos pacotes médios ou grandes distribua investigações independentes entre até dois agentes simultâneos, incluindo docs_handoff_auditor para continuidade. Cada delegação recebe ID, objetivo, contexto e provas, dependências, arquivos exclusivos, aceite, limite, recursos a encerrar e entrega curta. Sem recursão. Só o orquestrador integra e registra eventos.

## Papeis atuais

- `gameplay_worker`: implementacao de sistemas, integracoes e features de gameplay.
- `render_architect`: revisao de render, draw calls, contratos visuais e acoplamento.
- `perf_auditor`: performance, determinismo, replay e regressao de custo.

## Papeis recomendados adicionados

- `engine_architect`: boundaries de modulo, progressao V1-V6 e decisoes de arquitetura.
- `qa_contract_auditor`: schemas, fixtures, CLI/MCP, reports e cross-interface.
- `asset_pipeline_architect`: manifests, sprites, atlas, glTF, materials e imports.
- `tooling_editor_architect`: editor, inspector, scene tooling e workflows GUI/CLI.
- `netcode_architect`: replication, authority, snapshots, rollback e multiplayer.
- `docs_handoff_auditor`: README, STATUS, ROADMAP, handoff e checklists.

## Checkpoint e recuperação

Na implantação e após mudanças estruturais, `npm run codex:inventory -- 30` lista metadados sem ler conteúdo ou remover arquivos. Ajuste os dias para revisão de artefatos não rastreados. Idade não autoriza exclusão. Entre marcos, examine apenas deltas.

O handoff concentra prioridade, backlog operacional, tentativas e decisões. ROADMAP mantém metas, STATUS resume marcos, SPEC dá a visão, module-contracts e schemas definem contratos, package.json define dependências e Git preserva histórico. Para /goal respeite escopo, orçamento e parada do usuário. Compare HEAD e git status -sb com o último recibo e confira diffs e entradas das provas.

Execute `npm run codex:progress`. O leitor reproduz eventos do handoff e confere o prefixo do título. Só o orquestrador acrescenta linhas por patch e atualiza a recomendação na mesma alteração. Em erro, preserve o sufixo, confira accepted e corrija a primeira linha inválida com a evidência original. Com bloco truncado restaure delimitadores antes de validar. O leitor não intercepta comandos nem comprova a veracidade das provas.

- Defina id único, owner, acceptance, priority inteira menor primeiro e needs com IDs anteriores. Estime prioridade por caminho crítico, valor, risco, custo e capacidade. BACKLOG e DEFERRED aguardam READY. O leitor prefere VALIDATING, IN_PROGRESS e depois READY, com dependências concluídas. Desempate por ordem de entrada.
- Registre mudanças com id, state e proof nova. READY → IN_PROGRESS → VALIDATING → DONE. Para reabrir DONE use READY com reason regression, requirement, dependency ou unmet e prova objetiva. Para bloqueio use BLOCKED e error com condição de retorno. Retome via READY com evidência.
- Tentativa sem state usa id, action (comando ou auditoria), input (versão ou hash), hypothesis e error ou proof nova. Use nomes canônicos para comparar investigações, reversões e refinamentos. Após duas falhas ou repetição, inclua basis e hipótese inédita. Três falhas bloqueiam. Trocar owner não zera tentativas. Compare provas e descarte ganhos apenas aparentes em revisão.
- Temporários mínimos por tarefa. Registre no evento caminho, responsável, finalidade, recursos, encerramento e retenção. Por padrão remova temporários próprios ao fim, preserve builds, logs, caches e relatórios até revisão ou prazo definido no evento. Simule antes, confira referências, processos, Git, conteúdo e recuperação. Sem cópias integrais, travessia de links, limpeza forçada ou exclusão por hash.
- Use testes focados e gates do AGENTS.md na integração. Registre comandos, resultados e limites. Branch, worktree isolada, publicação e merge somente quando necessários e autorizados.

## MCP como ferramenta de agentes

Sempre que existir tool MCP, preferir MCP para validacao e inspecao, em vez de inferir manualmente.

Exemplos:

- validar cena: `validate_scene`;
- inspecionar loop: `run_loop`, `plan_loop`;
- validar save: `validate_save`, `load_save`;
- renderizar: `render_snapshot`, `render_svg`, `render_browser_demo`;
- colisao: `inspect_collision_bounds`.

## Escolha de skills por tarefa

O [catálogo](ENGINE_SKILLS_PACKAGE.md) distingue operação atual e proposta. `continue-engine-slice` lê a prioridade. O autor escolhe o domínio e compartilha a base, o diff e as provas com quem usa `review-engine-slice`. O autor corrige achados confirmados e usa `close-engine-slice` para registrar o resultado. Uma revisão somente leitura termina no parecer.

- V1 em manutenção e V2 em desenvolvimento usam `author-prefab-gameplay`, `author-ui-screen`, `author-audio-feedback` e `import-asset-pack` para dados. `create-gameplay-system` cobre comportamento novo.
- `compose-scene-flow` inspeciona composição. `build-v2-game-slice` cobre o fluxo operacional. `verify-browser-runtime` cobre o consumidor real.
- `extend-engine-mcp` expõe uma operação de domínio. `harden-engine-contracts` trata aceitação indevida. `audit-engine-readiness` confronta uma versão com evidências.
- Para V3–V6, `plan-engine-3d` desenha a prova. Importação glTF, edição de materiais, captura de GPU e simulação de rede permanecem propostas de workflows, dependentes de consumidores reais. Ver o [plano de produção](AAA_3D_PRODUCTION_PLAN.md).

## Criterio de qualidade AI-native

Uma feature so esta bem integrada ao Codex quando:

- possui contrato ou doc curta;
- tem fixture minima;
- runtime e test coverage existem;
- CLI/MCP existem quando a feature precisa ser operavel por agentes;
- cross-interface existe para fluxos criticos;
- docs/handoff refletem a mudanca;
- a linha de seguimento do handoff foi atualizada para o menor proximo passo seguro;
- subagentes revisaram riscos de dominio.
