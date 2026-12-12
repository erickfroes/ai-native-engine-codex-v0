---
name: plan-engine-3d
description: Projetar uma etapa futura de 3D, editor AA ou produção AAA da engine, com decisões de arquitetura, orçamento e prova mínima. Use para planejamento, sem implementar importação ou render.
---

# Projetar uma prova 3D

Leia `ROADMAP.md`, `docs/ENGINE_VERSION_ROADMAP.md` e a versão pertinente de
`docs/AAA_3D_PRODUCTION_PLAN.md`. Confirme em `docs/module-contracts.md` e no
runtime o que existe. Separe dependência pendente, hipótese e decisão tomada.
Uma solicitação sobre V6 pode receber um desenho V6 mesmo com V2 aberta.

1. Escolha uma ação observável do jogador ou do autor. Declare o projeto, o alvo
   e a condição de falha. Mapeie a menor cadeia de dados necessária e quem
   controla cada estado. Marque os trechos ainda sem implementação.
2. Compare opções reais para a decisão pedida. Explicite custo, reversibilidade e
   qual experimento discriminaria as opções. Não prescreva migração de linguagem
   ou backend sem dados comparáveis.
3. Para uma cena, fixe unidades, eixos, hierarquia e referências. Para editor,
   defina comando, revisão da origem e undo. Para streaming, defina quando a
   simulação pode acessar a região e o que acontece se o carregamento atrasar.
4. Proponha fixture mínima, negativo, controle de compatibilidade 2D, observação
   headless e uma verificação visual ou de custo quando aplicável. Especifique
   hardware, roteiro, amostras, métrica e limite proposto, sem inventar medidas.
5. Indique como CLI e MCP observariam o mesmo resultado, distinguindo interfaces
   existentes e propostas. O jogo distribuído deve iniciar sem o Codex.

Entregue uma decisão revisável com pré-requisitos, alternativa rejeitada e motivo,
experimento de menor custo, critério de desistência e evidência de saída.
Mantenha a prioridade vigente no handoff. Implementação e promoção de versão
exigem trabalho separado do plano.
