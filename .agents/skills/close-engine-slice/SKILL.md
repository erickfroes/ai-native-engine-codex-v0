---
name: close-engine-slice
description: Finalizar um recorte autorizado com gates, handoff, Resumo, Checklist e chamada de continuidade. Use no fechamento; nao transforma auditoria somente leitura em autorizacao para editar.
---

# Fechar um slice com evidência

Os caminhos abaixo são relativos à raiz deste repositório.
Leia somente as seções relevantes de `docs/ENGINE_HARDENING_PLAN.md` e
`docs/ENGINE_SKILLS_PACKAGE.md` para mapear o pacote e os gates correspondentes.

## Definir o que realmente fechou

O orquestrador registra a evidência no diário de `docs/CODEX_HANDOFF.md`,
alinha a linha recomendada e confere `npm run codex:progress` antes da entrega.

Compare o pedido autorizado, o diff e as evidências produzidas.
Separe implementação, documentação, diagnóstico e verificação pendente.
Uma skill escrita ou um item adicionado ao roadmap não corrige a falha de runtime.
Um teste antigo verde não comprova um bug novo sem regressão correspondente.
Preserve alterações locais de outros autores e delimite o que pertence ao slice.

## Gates

- Execute os testes focados que demonstram o comportamento alterado.
- Aplique os gates do repositório pertinentes ao pacote, incluindo `npm test` e
  `npm run validate:scenes` quando requeridos por `AGENTS.md`, e `npm run smoke`
  conforme a validacao obrigatoria do README/plano do slice.
- Para cenas alteradas, use MCP `validate_scene` e verifique carregamento conforme
  a superfície afetada; não substitua o resultado de runtime por revisão textual.
- Registre comando, resultado e falhas. Se um gate não puder executar, marque-o
  pendente com causa concreta, sem declarar validação completa.
- Verificação de browser, performance ou compatibilidade de save entra quando
  a mudança depende dessas propriedades, com evidência específica.
- Para skills ou seus helpers, execute `npm run validate:skills` e os testes de
  tooling; selecao por avaliador e estrutura YAML sao evidencias diferentes.

## Continuidade documental

Para alterações autorizadas de continuidade, inclua `docs_handoff_auditor`, como
exige `AGENTS.md`. Subagentes devem revisar o escopo sem criar features adicionais.
Atualize `docs/CODEX_HANDOFF.md` no mesmo pacote do slice validado e reescreva a
`Linha de seguimento recomendada` com o menor próximo passo seguro.
Confira `ROADMAP.md`, `docs/ENGINE_VERSION_ROADMAP.md` e `docs/STATUS.md` quando
seus marcos ou descrições de capacidade forem afetados.
Se o pacote mudar apenas skills/docs/tooling, mantenha o recorte de produto ainda
nao executado como proximo passo; acrescente o fechamento do pacote operacional
sem promover gates de runtime, navegador ou CI hospedado.
Use os arquivos presentes no checkout; não invente um documento ausente para
satisfazer uma lista. Preserve pendências e dependências ainda não demonstradas.

Se o pedido for somente leitura, entregue propostas de atualização e evidências
sem editar documentos ou tratar o audit como implementação concluída.

## Revisão e entrega

Use o parecer de [review-engine-slice](../review-engine-slice/SKILL.md) quando
disponível. Confira o que mudou desde a revisão e se as correções foram testadas.
Achado bloqueante em aberto impede considerar a etapa concluída.

Revise o diff para mudanças fora do escopo, números desatualizados e divergência
entre capacidades report-only, preview e runtime integrado.
Apresente `Resumo` com o resultado e `Checklist` com contratos, testes, cenas e docs.
Marque explicitamente o que ficou pendente e vincule evidências aos arquivos reais.
Não declare release, integração V2 ou correção concluída apenas pela existência
de um plano, skill ou documentação de contrato.

## Chamada para continuar

Depois de `Resumo` e `Checklist`, identifique em uma linha o menor proximo recorte
do handoff atualizado. Ofereca esta chamada pronta para o usuario:

```text
Use $continue-engine-slice para executar o menor recorte recomendado em
docs/CODEX_HANDOFF.md; ao concluir, use $close-engine-slice.
```

A skill [continue-engine-slice](../continue-engine-slice/SKILL.md) relera a meta
vigente quando invocada. No app, o convite pode ser um item `:codex-followup` com
esse prompt, se suportado. Fora dele, use o texto simples acima. Nao execute a
chamada, agende trabalho nem crie outro chat como efeito colateral do fechamento.
Se houve gate falho ou indisponivel, descreva a pendencia no checklist e mantenha
o recorte aberto, sem apresentar uma entrega parcial como validada.
