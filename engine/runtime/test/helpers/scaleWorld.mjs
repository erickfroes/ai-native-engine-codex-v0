import { readFile } from 'node:fs/promises';
import { createStateModelV1FromScene } from '../../src/state/state-model-v1.mjs';

const fixture = JSON.parse(await readFile(new URL('../../../../scenes/state/movement.scene.json', import.meta.url), 'utf8'));

export function scaleWorld(count) {
  const entities = Array.from({ length: count }, (_, index) => {
    const entity = structuredClone(fixture.entities[0]);
    entity.id = 'courier-' + String(index).padStart(3, '0');
    entity.components.find(component => component.kind === 'transform').fields.x = index;
    entity.components.find(component => component.kind === 'velocity').fields.y = index % 2 ? -3 : 3;
    return entity;
  });
  return createStateModelV1FromScene({ ...fixture, entities }, { seed: 37 });
}
