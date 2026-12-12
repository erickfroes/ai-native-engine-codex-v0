import assert from "node:assert/strict";
import test from "node:test";
import { projectPoints } from "../src/spatial/project-points.mjs";

const camera = { position: [0, 0, 0], width: 200, height: 200, verticalFov: 90, near: 0.1, far: 10 };
const child = { id: "child", parent: "root", translation: [0, 0, -2] };
const root = { id: "root", translation: [1, 0, 0] };

test("perspective resolves parents independent of order and tracks translation and depth", () => {
  for (const [depth, offset, expected] of [[-2, 0, 150], [-2, 1, 100], [-4, 0, 125]]) {
    const nodes = [{ ...child, translation: [0, 0, depth] }, root];
    const [point, origin] = projectPoints(nodes, { ...camera, position: [offset, 0, 0] });
    assert.deepEqual(point, { id: "child", visible: true, pixelX: expected, pixelY: 100 });
    assert.deepEqual(origin, { id: "root", visible: false });
  }
});

test("vertical field of view respects aspect ratio, screen origin and clipping", () => {
  const project = translation => projectPoints([{ ...root, translation }], { ...camera, width: 400 })[0];
  const point = project([3, 1, -2]);
  assert.deepEqual(project([-4, 2, -2]), { id: "root", visible: true, pixelX: 0, pixelY: 0 });
  assert.equal(point.pixelX, 350);
  assert.ok(Math.abs(point.pixelY - 50) < 1e-10);
  for (const depth of [-0.1, -10]) assert.ok(project([0, 0, depth]).visible);
  for (const coordinates of [[0, 0, 1], [0, 0, -0.01], [0, 0, -11], [5, 0, -2], [0, -3, -2]]) {
    assert.deepEqual(project(coordinates), { id: "root", visible: false });
  }
});

test("invalid hierarchy, nonfinite coordinates and invalid cameras reject the entire batch", () => {
  assert.throws(() => projectPoints([child, { ...root, parent: "child" }], camera), /cycle/);
  assert.throws(() => projectPoints([child], camera), /Missing parent/);
  assert.throws(() => projectPoints([root, root], camera), /duplicate/);
  assert.throws(() => projectPoints([{ ...root, translation: [0, NaN, 0] }], camera), /finite/);
  for (const invalid of [{ near: 11 }, { near: 0 }, { far: Infinity }, { verticalFov: 180 },
    { width: 0 }, { height: -1 }, { position: [0, 0] }]) {
    assert.throws(() => projectPoints([root], { ...camera, ...invalid }));
  }
});
