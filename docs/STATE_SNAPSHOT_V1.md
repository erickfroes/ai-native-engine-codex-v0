# State Snapshot v1

## Objetivo

Definir um contrato opt-in serializável para inspeção do estado inicial estruturado, derivado de `State Model v1`.

## Contrato

- schema formal: `docs/schemas/state-snapshot-v1.schema.json`.

Shape:

```json
{
  "stateSnapshotVersion": 1,
  "scene": "tutorial",
  "seed": 1337,
  "tick": 0,
  "entities": [
    {
      "id": "player.hero",
      "name": "Hero",
      "components": {
        "transform": { "fields": { "position": { "x": 0, "y": 0, "z": 0 } }, "replicated": true, "version": 1 }
      }
    }
  ]
}
```

## Regras

- É apenas **inspeção** (opt-in).
- Deve ser serializável e determinístico.
- Não é embutido em `LoopReport v1`.
- Não substitui report/trace do loop mínimo.
- Preserva as chaves JSON proprias dos componentes, inclusive nomes reservados do JavaScript, sem altera-las em propriedades herdadas.

## Integridade e compatibilidade de serializacao

State Integrity Hardening v1 preserva campos antes omitidos pelo mecanismo de copia/serializacao. Os formatos `StateSnapshot v1` e savegame v1 permanecem iguais.

- Payloads anteriormente preservados corretamente mantem bytes canonicos e checksums; ordem dos arrays e ordenacao atual das chaves nao mudam.
- Quando um payload contem `__proto__` proprio, esse campo deve participar da serializacao, do checksum e da assinatura de replay quando presente no snapshot replicado.
- Hashes de entradas cujo campo era omitido mudam com a correcao. Nao se aceita um checksum legado que ignore um campo ainda presente no payload.
- Saves antigos que ja perderam o campo continuam carregaveis se o checksum conferir com o conteudo remanescente. A correcao nao recupera dados descartados.
- Este slice nao muda atomicidade de gravacao, ordenacao por locale, schemas, protocolos ou o formato de save local da Browser Demo.

## Publicacao de save em H08

No mesmo módulo carregado, cada caminho absoluto de destino tem uma fila apenas para o `rename`. Gravações temporárias e destinos distintos seguem independentes. Cada erro chega ao próprio chamador e libera a próxima publicação. Vale o último envelope publicado com sucesso, sem garantia da ordem de início dos saves. Não há coordenação entre processos, workers ou aliases do mesmo caminho.

No Windows x64 com Node 24.15.0, dois ticks distintos no mesmo diretório temporário produziram 13 rejeições em 30 rodadas no rename do envelope (EPERM, -4048). Após esperar ambos os resultados, o vencedor sempre carregou íntegro. A regressão com rename atrasado demonstrou sobreposição no envelope e também no payload de ticks iguais. A fila eliminou essa sobreposição e as 30 repetições passaram. A causa interna do sistema de arquivos não foi determinada.

O writer de savegame v1 agora calcula os bytes canonicos e o checksum antes da primeira escrita. O novo `payloadRef` usa `state-snapshot-v1.<sha256>.payload.json`; o envelope mantem o caminho fixo `state-snapshot-v1.savegame.json` e os mesmos cinco campos. O payload e publicado por arquivo temporario no mesmo diretorio e renomeado; somente depois o envelope e publicado por outro temporario/rename. O envelope e o ponto de commit: falha anterior a sua publicacao mantem o save anterior carregavel. O loader continua aceitando o `payloadRef` legado `state-snapshot-v1.payload.json`, sem migracao automatica ou troca de `saveVersion`.

O checksum e os bytes do payload para entradas comuns nao mudam; os bytes do envelope de novos saves mudam pelo nome de `payloadRef`. Uma falha pode deixar um payload novo orfao, que nao e removido automaticamente. Gravacoes concorrentes no mesmo diretorio usam a ultima publicacao de envelope; H08 nao adiciona lock nem coleta de orfaos. `rename` protege a visibilidade logica dos arquivos completos, mas H08 nao promete durabilidade contra queda de energia sem `fsync`. O formato browser-local de Playable Save/Load Lite permanece separado.

## Interfaces

- Runtime: `createInitialStateFromScene` + `snapshotStateV1`.
- CLI (opt-in): `inspect-state`.
- MCP (opt-in): `inspect_state`.
