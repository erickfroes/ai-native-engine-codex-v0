---
name: profile-engine-export
description: Medir e corrigir I/O repetido, cache e tamanho do export HTML portatil. Use para regressao ou otimizacao de export; nao para frame time ou simples importacao de assets.
---

# Medir o custo do export

Os caminhos abaixo são relativos à raiz deste repositório.
Consulte `docs/ENGINE_HARDENING_PLAN.md` para o escopo autorizado.
Comece em `engine/runtime/src/render/materialize-portable-export-asset-src-v2.mjs`
e no contrato `docs/PORTABLE_HTML_EXPORT_V2.md`.

## Medir antes de otimizar

- Defina uma hipótese: leitura duplicada, materialização repetida, crescimento do
  HTML, tempo de export ou uso de memória. Não trate essas métricas como equivalentes.
- Capture cena, manifests, quantidade de sprites/assets únicos, opções e ambiente.
- Meça bytes finais, hash, leituras e duração; compare várias execuções quando o
  tempo variar. Separe cache do processo de cache do sistema operacional.
- Use um caso pequeno com muitos sprites apontando para o mesmo arquivo e um
  controle com assets distintos. Preserve outputs fora das fixtures versionadas.

## Cache assíncrono

Quando chamadas concorrentes encontram cache vazio, preencher o cache só depois
do `await` pode repetir I/O. Teste se armazenar a Promise antes da espera compartilha
o trabalho, mantendo a política de erros e a identidade correta do asset.

Use 100 sprites para 1 imagem como experimento reproduzível: conte as leituras
antes/depois. A expectativa de 100 para 1 deve ser demonstrada nesse cenário,
não repetida como número universal ou resultado obtido sem instrumentação.
Cubra imagem ausente/falha e verifique que a correção não mascara o erro original.
Não introduza cache global sem demonstrar invalidação e limites de vida necessários.

## Contratos e orçamento

Preserve `htmlHash`, `sizeBytes` e comportamento quando a otimização mudar apenas I/O.
Se bytes mudarem intencionalmente, explique o motivo e valide o novo artefato;
não atualize baselines automaticamente para absorver regressões.
Defina limites de bytes ou leituras a partir do caso controlado e do objetivo.
Não estabeleça um limite rígido de milissegundos sem ambiente e variância conhecidos.

Deduplicar imagens embutidas no HTML é um pacote separado de compartilhar leituras.
Avalie essa mudança apenas quando autorizada, pois altera serialização, referências
e potencialmente carregamento no navegador.
Use [verify-browser-runtime](../verify-browser-runtime/SKILL.md) se a alteração afetar execução visual.

## Evidência de saída

Entregue cenário, medidas antes/depois, variância relevante e efeito nos hashes.
Registre o custo de render/export sem inferir desempenho de hardware não medido.
Uma otimização está pronta quando o custo alvo melhora e os contratos permanecem
válidos, não apenas quando um cronômetro mostra uma execução mais rápida.
Feche o pacote autorizado com [close-engine-slice](../close-engine-slice/SKILL.md).
