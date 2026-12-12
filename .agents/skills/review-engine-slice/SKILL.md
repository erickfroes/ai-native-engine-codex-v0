---
name: review-engine-slice
description: Revisar uma etapa ou diff da engine antes do fechamento, somente leitura. Identificar regressões, lacunas de teste e risco de integração. Para avaliar uma versão inteira use audit-engine-readiness.
---

# Revisar uma etapa de desenvolvimento

Delimite o pedido, a base e o resultado observável. Em um checkout compartilhado,
compare `git status -sb`, `git diff` e `git diff --cached` nos caminhos da etapa.
Leia também arquivos novos pertinentes. Se a base for incerta, identifique a
incerteza e evite atribuir defeitos anteriores ao patch. Para uma proposta sem
código, revise a decisão e seus critérios, sem fingir execução.

## Seguir o efeito até o consumidor

- Confronte o contrato da etapa com a implementação e uma entrada concreta.
  Siga produtor, serialização e consumidor. Confira o caso válido, um negativo
  e o comportamento anterior que precisa continuar válido.
- Para CLI/MCP compare os campos estruturados, erros e efeitos em disco. Uma
  ferramenta anunciada pode não ter despacho. Para cenas, siga o preflight de
  `AGENTS.md`. Diferencie diagnóstico, preview e interação efetiva.
- Para estado, confira determinismo, falha parcial e leitura de saves antigos.
  Para render, confronte a cena e a plataforma com a medição fornecida.
  Para skills, diferencie descoberta, escolha e execução.
- Use verificações pertinentes que respeitem o escopo de leitura. Se um teste
  sobrescreve baselines, precisa de publicação ou altera o workspace, examine o
  teste e assinale o que não executou. Nunca regenere a evidência em revisão.

## Emitir parecer

Comece pelos achados em ordem de impacto. Para cada um, mostre arquivo e linha,
entrada que dispara o problema, efeito, evidência e menor teste de regressão.
Separe fatos reproduzidos, hipóteses e falta de cobertura. Sem achados, registre
os caminhos inspecionados e o risco residual.

Em **Resumo** e **Checklist**, classifique a etapa como pronta para fechamento,
requer correção ou evidência insuficiente. Liste os comandos executados, falhas e
a primeira verificação faltante. Preserve o diff, o handoff e as decisões de
release. O autor integra o parecer no trabalho já autorizado.
