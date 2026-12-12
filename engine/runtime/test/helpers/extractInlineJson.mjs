import assert from 'node:assert/strict';

export function extractInlineJson(html) {
  const match = html.match(/<script id="browser-playable-demo-data" type="application\/json">([\s\S]*?)<\/script>/);
  assert.ok(match, 'expected inline json block');
  return match[1];
}
