---
name: engine-bootstrap
description: Criar a fundacao de um novo repo de engine AI-native ou reorganizar sua estrutura quando solicitado. Nao use para continuar um engine existente pelo handoff.
---

Passos:

1. Confirme o escopo da versão atual.
2. Confira arquivos e interfaces ja implementados antes de listar contratos ausentes.
3. Crie apenas a estrutura AGENTS/config/agentes/skills que o pedido requer; preserve configuracoes existentes.
4. Reutilize schemas presentes, sem regenerar contratos de cena, componente e rede por conveniencia.
5. Proponha MCP/CLI de validacao faltantes; nao anuncie benchmarking ou ferramentas ainda nao implementadas.
6. Produza um backlog curto e vertical.

Em um checkout com CODEX_HANDOFF, a continuidade pertence ao workflow local do
projeto, nao a este bootstrap. Este bundle nao distribui as skills locais,
subagentes ou o servidor MCP por si so.

Saída esperada:

- estrutura do repo coerente
- contratos mínimos
- fluxo operacional do Codex definido
- backlog inicial pronto para execução
