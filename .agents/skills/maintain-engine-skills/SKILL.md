---
name: maintain-engine-skills
description: Criar, revisar e avaliar skills locais do engine por lacunas reais de workflow, gatilhos e evidencias. Use para manter o catalogo; nao para implementar features de gameplay.
---

# Manter skills do engine

Compare o workflow solicitado com `.agents/skills/` e o catalogo em
`docs/ENGINE_SKILLS_PACKAGE.md`. Skills ensinam procedimentos; `AGENTS.md` mantem
as regras globais, o handoff mantem a prioridade e MCP/CLI executam operacoes.
Nao duplique essas fontes nem conte mais arquivos como melhoria por si so.

## Escolher a menor melhoria

- Corrija uma skill existente quando o problema for selecao, instrucoes obsoletas
  ou falta de evidencia de um workflow que ela ja cobre.
- Crie outra apenas para uma responsabilidade distinta, repetivel e demonstrada
  pelas capacidades atuais. Nao crie rotas ficticias de editor, multiplayer ou 3D.
- Use `skill-creator` quando disponivel e leia suas instrucoes atuais. Mantenha
  descricoes curtas, gatilho principal no inicio e referencias condicionais.
- Consulte OpenAI Docs e skills.sh quando o pedido exigir pesquisa. Revise origem,
  permissao e scripts de terceiros antes de qualquer instalacao autorizada;
  popularidade/audit do catalogo nao comprova seguranca ou adequacao ao engine.

Escreva `SKILL.md` com `name` e `description`. Use a convencao local documentada
em `docs/ENGINE_SKILLS_PACKAGE.md` para YAML e `agents/openai.yaml`, incluindo
prompt com `$nome-da-skill`. Preserve politicas/metadados existentes; nao mude
configuracao global, modelo, plugin ou descoberta implicita sem pedido.
Adicione scripts apenas quando automatizarem trabalho repetido e testavel.

## Avaliar estrutura e comportamento separadamente

Execute `npm run validate:skills -- --json`; o relatório separa as skills
do checkout das skills do plugin. Use `quick_validate.py` do `skill-creator`
tambem quando disponivel. Nenhum desses validadores comprova bom roteamento.

Os casos em `fixtures/skills/selection-cases.json` sao um gabarito de avaliacao,
nao um classificador de prompts. Apresente ao avaliador independente somente
prompts e nomes/descricoes, sem `required`/`forbidden`. Compare escolhas depois;
inclua controles negativos e pedidos adjacentes. Para comportamento, forneca
skill, pedido e artefatos brutos sem a resposta esperada; use modo somente leitura
ou workspace isolado. Registre limites e nao invente medicao de tokens/latencia.

Atualize catalogo e evidencia em `docs/ENGINE_SKILLS_EVALUATION.md` com resultados
observados, nao com correspondencia de palavras ou headings. Para um pacote
autorizado, feche com [close-engine-slice](../close-engine-slice/SKILL.md), mantendo
o recorte de produto pendente quando esta entrega muda apenas skills/tooling.
