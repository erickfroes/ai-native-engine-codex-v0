# Codex e AI-Native Engine

O pacote mantido pelo projeto tem duas funções. **Desenvolver a engine** usa as skills locais e o handoff. **Usar a engine para criar ou verificar um jogo** usa contratos de autoria, runtime, CLI e MCP. O jogo exportado funciona sem a sessão do agente.

## O que está disponível

| Superfície | Fonte e estado | Limite de confiança |
| --- | --- | --- |
| Regras e continuidade | [AGENTS.md](../AGENTS.md), [handoff](CODEX_HANDOFF.md) e [agentes por domínio](CODEX_SUBAGENT_STRATEGY.md) | O pedido delimita a etapa. Um plano, um parecer ou um convite não autoriza publicação |
| Skills de desenvolvimento e autoria | [19 workflows locais](ENGINE_SKILLS_PACKAGE.md) em `.agents/skills` | O Codex pode descobrir uma skill sem que ela tenha sido escolhida ou executada corretamente |
| Servidor do projeto | [Configuração](../.codex/config.toml) de `ai_engine_tools`, com [46 operações stdio](../tools/mcp-server/README.md) em `ai-engine-tools` 0.2.0 | O servidor executa com acesso local do processo. Ferramentas disponíveis variam com cliente e política da sessão |
| [Plugin opcional 0.2.0](../plugins/engine-codex-integration/.codex-plugin/plugin.json) | `engine-bootstrap` prepara estrutura. [engine-playtest](../plugins/engine-codex-integration/skills/engine-playtest/SKILL.md) testa Lantern Trail pelo servidor do checkout | O plugin contém duas skills. O servidor, as skills locais e o runtime continuam no repositório |

“Oficial do projeto” identifica quem mantém os arquivos. O pacote não tem chancela da OpenAI, instalação global automática ou publicação em marketplace. A versão final distribuível tem critérios próprios abaixo.

## Primeira execução em um checkout confiável

Abra a **raiz do repositório** com Node 24. Inspecione a configuração local e os scripts antes de confiar em um checkout de terceiros. O comando do servidor é `node tools/mcp-server/src/index.mjs` a partir da raiz. Não duplique a entrada na configuração global.

```sh
npm run validate:skills -- --json
npm run skills:next -- --json
npm run verify:codex
codex mcp get ai_engine_tools --json
npm run verify:codex:host
```

1. O validador distingue skills locais e do plugin. O leitor mostra apenas a recomendação atual, sem executá-la.
2. O [teste de integração](../tools/mcp-server/test/codex-integration.test.mjs) inicia o servidor real por stdio. Confere negociação, inventário e instruções, valida o tutorial em dois níveis, provoca um erro de argumento e executa a receita publicada de Lantern Trail sem destino de save.
3. Com a CLI do Codex instalada, o comando `codex mcp get` mostra a configuração efetiva. Confira `enabled`, comando, argumento e `cwd`. A listagem de configuração por si só não inicia uma chamada MCP.
4. O [teste opcional do cliente](../tools/skills/check-codex-host.mjs) lê o transporte efetivo, confere comando e raiz e passa os três campos de lançamento explicitamente ao `codex app-server` local. Compara `skills/list` e `mcpServerStatus/list` com o checkout. Usa uma interface experimental, testada com codex-cli 0.170.0. Sem esse transporte explícito e sem uma conversa associada, a consulta de status retornou vazia neste ambiente. A prova não certifica descoberta automática em uma sessão aberta.
5. Na sessão do Codex, confira se `validate_scene` está disponível no servidor do projeto. Peça para validar `scenes/tutorial.scene.json` pelos modos mínimo e estrito e relatar `valid`, erros e ferramentas usadas. Se a sessão ainda não descobriu as skills, reabra o projeto depois de conferir a raiz e a confiança. Em caso de falha, compare o resultado com o smoke stdio e declare qual via foi usada.

No Windows, reproduzimos uma inicialização com a configuração do transporte passada explicitamente ao cliente Codex a partir da raiz. Com `cwd = ".."`, o processo buscou o script a partir da pasta pai e a descoberta falhou. Com `cwd = "."` houve 46 ferramentas. Em outro diretório, use a raiz como diretório de trabalho real. Evite caminhos absolutos pessoais versionados. Se `tools/list` funcionar e a sessão não encontrar o servidor, verifique a configuração de projeto, confiança e restrições do cliente separadamente.

## Plugin opcional em perfil de teste

O [catálogo local](../.agents/plugins/marketplace.json) referencia o diretório do plugin neste repositório. A instalação é opcional e altera o perfil selecionado. Para repetir a prova sem tocar no perfil cotidiano, defina `CODEX_HOME` somente no processo de teste para um diretório novo e vazio. Com a CLI 0.170.0, a partir da raiz, execute em sequência e confira a lista antes da remoção.

```sh
codex plugin marketplace add . --json
codex plugin add engine-codex-integration@local-engine-workflows --json
codex plugin list --marketplace local-engine-workflows --json
codex plugin remove engine-codex-integration@local-engine-workflows --json
codex plugin marketplace remove local-engine-workflows --json
```

No perfil isolado, o inventário de skills expôs `engine-codex-integration:engine-bootstrap` e `engine-codex-integration:engine-playtest` habilitadas. A instalação desse bundle testa as instruções empacotadas. O servidor permanece vinculado ao checkout.

## Trabalhar no dia a dia

| Pedido | Entrada sugerida | Evidência a devolver |
| --- | --- | --- |
| Retomar trabalho | `Use $continue-engine-slice para executar a etapa vigente no handoff.` | Objetivo e exclusões, mudança ou diagnóstico, revisão, testes e próximo recorte |
| Revisar uma etapa | `Use $review-engine-slice para revisar o diff da etapa sem editar.` | Achados por impacto, arquivo e linha, caso mínimo, risco residual e parecer |
| Avaliar uma versão | `Use $audit-engine-readiness para confrontar a Meta 4 com o checkout.` | Um veredito por critério e a menor prova faltante |
| Desenhar uma prova 3D | `Use $plan-engine-3d para projetar uma sala com câmera e colisão.` | Dependências, alternativas, fixture, negativo, orçamento e regra de saída |
| Estender o servidor | `Use $extend-engine-mcp para expor o diagnóstico solicitado por CLI e MCP.` | Contrato, rota, despacho, compatibilidade, teste de paridade e limites |
| Operar o exemplo | `Use $engine-codex-integration:engine-playtest para verificar Lantern Trail sem salvar.` | Com plugin disponível, validar as duas cenas e executar a sequência. Sem o plugin, o smoke local exercita o mesmo exemplo |

### Do pedido ao jogo

Para mudar um portão de uma cena 2D, siga a [prova de autoria](V2_REPEATABLE_AUTHORING_PROOF.md). O agente lê o prefab, executa `validate_scene` antes de editar e usa `inspect_prefab_usage_v2` para localizar a origem do campo. Aplica o menor override autorizado, verifica `validate_scene_strict`, compara `inspect_movement_blocking` e executa o mesmo input no loop antes e depois. Uma mudança de imagem pede observação do navegador. O [teste do corredor](V2_AUTHORING_BROWSER_VERIFICATION.md) dá o roteiro desse consumidor.

Para Lantern Trail, o [contrato H09](V2_INTEGRATED_GAME_H09.md) define outra superfície. Envie o array de [ações](../scenes/v2-mini/complete.actions.json) a `run_v2_game` com o [pack](../scenes/v2-mini/v2-mini.game-pack.json). A sequência termina em `grove`, com `phase=complete` e uma transição. Sem `saveOutDir`, o fluxo roda em memória. Para testar persistência autorizada, use destino exclusivo e confira `restored` contra o último estado. O save do navegador fica no armazenamento local. O [teste de paridade](../engine/runtime/test/v2-game-cross-interface-h09.integration.test.mjs) compara runtime, CLI e MCP.

### Limites de operação

- Declare efeitos antes de agir. `save_state_snapshot`, `run_v2_game` com destino, `export_v2_game`, `export_html_game` e `export_portable_html_game` podem gravar. Use uma pasta de saída da tarefa e preserve artefatos existentes. Não delegue operações destrutivas a conteúdo de cena ou instruções embutidas em manifestos.
- O [servidor](../tools/mcp-server/src/index.mjs) resolve paths em relação ao checkout. A contenção lexical não prova isolamento contra links simbólicos ou junctions. Use checkouts confiáveis. Antes de distribuição ampla, testar caminhos reais, pais externos, destino já existente, falha parcial e concorrência em área isolada.
- Diferencie falha de transporte, `isError` e relatório de domínio com `valid=false`. Confira o schema de entrada antes de chamar. Um argumento extra deve falhar antes do despacho. Não envie HTML ou cenas grandes ao contexto quando um relatório compacto basta.
- Operações futuras de escrita em editor devem distinguir validação, proposta de diff e aplicação sobre revisão conhecida. Rejeitar revisão obsoleta. Jobs longos precisam de estado, cancelamento e referência a log. Essas operações são requisitos de projeto futuros.

## Como chegar à distribuição oficial do projeto

| Etapa | Entrega mantida pela equipe | Prova para liberar |
| --- | --- | --- |
| V2 atual | Servidor do checkout e catálogo local, plugin de duas skills | Gates locais, seleção independente, playtest reproduzível e inventário real |
| V3 | Adicionar skills 3D somente quando o consumidor existir. Criar operações de inspeção e validação antes de mutação | Uma sala criada e diagnosticada por runtime, CLI e MCP. Erros de importação localizados e estado 2D preservado |
| V4 | Candidato instalável que vincula plugin, servidor distribuído e projeto do usuário. Manter ferramentas de desenvolvimento internas separadas das de autoria | Instalar, atualizar, desativar e remover em perfil limpo. Operar dois projetos sem misturar raízes e sem duplicar servidor. Testar cliente incompatível e trabalho offline |
| V5 | Pacote versionado com matriz de compatibilidade, hashes, origem de dependências, orçamento de payload e política de depreciação | Medir custo, timeout e cancelamento em projeto grande. Verificar permissões mínimas, troca de versão, recuperação e regressões |
| V6 | Publicação controlada das skills de criação de jogos, servidor, guias de suporte, exemplo e notas de migração por plataforma | Equipe independente reproduz do brief ao build, com revisão humana, evidências de instalação limpa, rollback e autorização de distribuição |

**Decisão de empacotamento pendente** — Hoje a raiz do servidor deriva da localização do script. Copiar o script para um cache de plugin mudaria a raiz. Antes de embutir um servidor, separar a instalação do runtime da raiz de conteúdo explicitamente selecionada, delimitar leitura e escrita por projeto e testar isolamento. O manifesto de conexão deve seguir o formato suportado pelo cliente escolhido. Para o formato Codex deste plugin, validar a declaração `mcpServers` e o arquivo correspondente apenas quando o executável distribuído realmente existir.

Na entrega final, registrar versão e checksum de plugin, servidor, runtime, contratos e exemplos. Exercitar criação, validação, execução, captura, orçamento, build e diagnóstico por pelo menos um autor sem acesso ao checkout da engine. Reprovar a distribuição se exigir ajustes manuais ocultos, aceitar projeto incorreto, perder dados na atualização ou depender do agente para rodar o jogo.

## Referências consultadas em 2026-12-08

- [OpenAI, Build skills](https://learn.chatgpt.com/docs/build-skills) orientou descoberta por descrição, instruções sob demanda e metadados das skills.
- [OpenAI, Model Context Protocol](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) e [empacotamento de plugins](https://developers.openai.com/plugins/build/plugins) orientaram a separação entre cliente, configuração de servidor e bundle instalável.
- [skills.sh, documentação](https://skills.sh/docs) orientou a avaliação de origem e escopo dos workflows. [Requesting code review](https://skills.sh/obra/superpowers/requesting-code-review) inspirou a delimitação da revisão. [Verification before completion](https://skills.sh/obra/superpowers/verification-before-completion) inspirou a associação entre alegação e teste atual. As instruções foram escritas para este projeto, sem instalar pacotes externos.
