function checkVector(vector) {
  if (!Array.isArray(vector) || vector.length !== 3 || ![...vector].every(Number.isFinite)) {
    throw new TypeError("Expected three finite coordinates");
  }
  return vector;
}

export function projectPoints(nodes, { position, width, height, verticalFov, near, far }) {
  checkVector(position);
  if (![width, height, verticalFov, near, far].every(Number.isFinite) ||
      width <= 0 || height <= 0 || verticalFov <= 0 || verticalFov >= 180 ||
      near <= 0 || far <= near) {
    throw new RangeError("Invalid camera");
  }
  const byId = new Map();
  for (const node of nodes) {
    if (typeof node.id !== "string" || !node.id.trim() || byId.has(node.id)) {
      throw new Error("Invalid or duplicate node id");
    }
    checkVector(node.translation);
    byId.set(node.id, node);
  }

  const world = new Map();
  for (const node of nodes) {
    const path = new Set();
    let current = node;
    while (!world.has(current.id)) {
      if (path.has(current)) throw new Error("Parent cycle");
      path.add(current);
      if (current.parent == null) break;
      current = byId.get(current.parent);
      if (!current) throw new Error("Missing parent");
    }
    for (const child of [...path].reverse()) {
      const origin = world.get(child.parent) ?? [0, 0, 0];
      world.set(child.id, checkVector(child.translation.map((value, axis) => value + origin[axis])));
    }
  }

  const focal = height / (2 * Math.tan(verticalFov * Math.PI / 360));
  if (!Number.isFinite(focal)) throw new RangeError("Invalid focal length");
  return nodes.map(({ id }) => {
    const point = world.get(id);
    const depth = position[2] - point[2];
    if (depth < near || depth > far) return { id, visible: false };
    const pixelX = width / 2 + (point[0] - position[0]) / depth * focal;
    const pixelY = height / 2 - (point[1] - position[1]) / depth * focal;
    const tolerance = Number.EPSILON * Math.max(width, height) * 4;
    if (pixelX < -tolerance || pixelX > width + tolerance ||
        pixelY < -tolerance || pixelY > height + tolerance) {
      return { id, visible: false };
    }
    return {
      id, visible: true,
      pixelX: Math.max(0, Math.min(width, pixelX)),
      pixelY: Math.max(0, Math.min(height, pixelY)),
    };
  });
}
