---
name: verify-browser-runtime
description: Verificar input, Canvas, audio, animacao e HTML do engine em navegador real. Use para regressao interativa; hashes ou mocks isolados nao substituem esta verificacao.
---

# Verificar execução no navegador

Os caminhos abaixo são relativos à raiz deste repositório.
Comece pelo contrato da feature e pelo gate em `docs/ENGINE_HARDENING_PLAN.md`.
O gerador principal está em
`engine/runtime/src/render/render-browser-playable-demo-html-v1.mjs`.
Testes existentes ficam em `engine/runtime/test/`, incluindo
`browser-playable-demo-runtime.test.mjs`.

## Selecionar evidências

Distinga três camadas: estrutura/hash determinista, execução em VM com mocks e
execução num navegador real. Cada camada comprova propriedades diferentes.
Gere uma demo mínima pela interface pública existente e use ferramentas de browser
disponíveis no ambiente, respeitando sua documentação e superfícies autorizadas.
Se não houver browser acessível, execute as verificações disponíveis e declare
explicitamente a camada real como não verificada.

Para reproduzir H05/H09, existem `tools/browser-h05-smoke.mjs` e
`npm run smoke:h09:browser`; eles nao verificam automaticamente qualquer outra
cena. Para o corredor autorado ou outro brief, derive a sequencia do contrato e
da fixture atual, sem atribuir ao smoke H09 cobertura que ele nao tem. Se `file://`
nao for suportado pela superficie, sirva o artefato em loopback com helper local
limitado ao diretorio de teste; pare o processo ao terminar. Nao exponha o repo
inteiro ou altere seguranca do navegador para contornar uma restricao.

## Exercitar a mudança

1. Reproduza o comportamento antes de editar e identifique a sequência mínima de
   eventos, estado inicial e resultado esperado pelo contrato.
2. Verifique opção ausente, opção habilitada e fallback aplicável à feature.
3. Registre console, falhas de carregamento, estado observável e ação do usuário;
   screenshots ajudam no visual, mas não demonstram áudio nem estado interno.
4. Após corrigir, repita a sequência original e um fluxo vizinho sujeito a regressão.

Para áudio, cubra gesto do usuário, criação/resume do backend, backend indisponível
e falha previsível de reprodução. Registre se a evidência confirma chamadas/estado
ou som audível; não afirme audição com base apenas em mocks ou console limpo.
Não confunda tons sintetizados com reprodução de arquivos de áudio.

Para reset de animação, observe o frame imediatamente após reset e os próximos
frames. Declare se o relógio reinicia ou preserva fase; uma captura isolada pode
esconder retorno à fase anterior no próximo frame.

## Preservar limites

- Mantenha previews opt-in e o comportamento padrão existente.
- Exports passivos para input de UI e áudio devem continuar passivos conforme
  seus contratos; não copie comportamento de preview para exports implicitamente.
- Uma alteração de render exige registrar custo e cenário medido.
- Não introduza framework de testes ou dependência só para esta skill; aproveite
  infraestrutura existente e proponha mudanças apenas quando necessárias ao pacote.

## Evidência de saída

Informe browser/ambiente, artefato exercitado, ações, resultado e limitações reais.
Separe claramente o que passou em mocks do que foi observado no navegador.
Feche verificacoes autorizadas com [close-engine-slice](../close-engine-slice/SKILL.md).
