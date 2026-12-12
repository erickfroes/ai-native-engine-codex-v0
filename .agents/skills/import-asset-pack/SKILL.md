---
name: import-asset-pack
description: Integrar sprites locais e manifests de assets ou atlas nos consumidores 2D existentes. Use para entrada de assets; nao presume importador 3D, packer de atlas ou rebuild de indice.
---

# Integrar assets 2D locais

Identifique origem/licenca, destino, formato e consumidor do asset. Consulte
`docs/ASSET_MANIFEST_V1.md` e, para atlas, `docs/ATLAS_MATERIAL_MANIFEST_V1.md`.
Mantenha nomes estaveis, paths relativos seguros e dimensoes coerentes com o
arquivo. Nao baixe packs, substitua assets existentes ou crie indices sem
necessidade do pedido.

Use `validate_asset_manifest` e `inspect_atlas_material_manifest` para contratos
existentes. Um manifesto valido nao garante que o arquivo carrega: confira refs,
arquivo e consumidor visual. Ao editar cena base use MCP `validate_scene` antes;
depois valide por `validate_scene_strict` e, se houver prefab, `validate_prefab`.

No atlas v1 o consumo e sprite-only por `visual.sprite.fields.atlasBindingId`;
tiles permanecem report-only. `assetManifestPath` e `atlasMaterialManifestPath`
sao exclusivos, assim como atlas e Sprite Animation neste slice. Nao invente
packer, importador glTF ou comando de rebuild. Sons e eventos devem seguir
[author-audio-feedback](../author-audio-feedback/SKILL.md), sem prometer playback.

Gere demo pela CLI/MCP real e use
[verify-browser-runtime](../verify-browser-runtime/SKILL.md) quando a entrega
reivindicar carregamento/drawImage. Para portabilidade, verifique o HTML exportado
isoladamente, assets inline e requests observados; nao confunda Browser Demo
com paths locais com artefato portatil.

Cubra uma referencia invalida/arquivo ausente e preserve fallback conforme o
contrato. Registre origem, paths e consumidores; feche a entrega autorizada com
[close-engine-slice](../close-engine-slice/SKILL.md).
