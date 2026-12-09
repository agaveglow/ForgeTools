import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { DEFAULT_KEYMAP, parseKeymap } = await server.ssrLoadModule('/src/client/input.ts');

  const defaults = parseKeymap(null);
  assert.deepEqual(defaults, DEFAULT_KEYMAP, 'missing settings use the complete default keymap');
  defaults.forward.push('KeyI');
  assert.deepEqual(parseKeymap(null).forward, ['KeyW', 'ArrowUp'], 'returned defaults do not mutate the shared defaults');

  const custom = parseKeymap(JSON.stringify({ forward: ['KeyI'], interact: ['KeyF', 'KeyG'] }));
  assert.deepEqual(custom.forward, ['KeyI'], 'valid custom bindings are retained');
  assert.deepEqual(custom.interact, ['KeyF', 'KeyG'], 'multiple valid bindings are retained');
  assert.deepEqual(custom.back, DEFAULT_KEYMAP.back, 'unspecified controls retain defaults');

  const malformedEntries = parseKeymap(JSON.stringify({
    forward: 'KeyI',
    back: ['ArrowDown', 42, null, 'not a key!', 'KeyS'],
    left: [],
    right: ['KeyD', 'KeyD', 'KeyA', 'KeyW', 'KeyS', 'KeyQ'],
    unknownControl: ['KeyZ'],
  }));
  assert.deepEqual(malformedEntries.forward, DEFAULT_KEYMAP.forward, 'a non-array binding falls back safely');
  assert.deepEqual(malformedEntries.back, ['ArrowDown', 'KeyS'], 'invalid entries are filtered without discarding valid keys');
  assert.deepEqual(malformedEntries.left, DEFAULT_KEYMAP.left, 'empty bindings fall back to defaults');
  assert.deepEqual(malformedEntries.right, ['KeyD', 'KeyA', 'KeyW', 'KeyS'], 'duplicates are removed and bindings are capped');
  assert.equal(Object.hasOwn(malformedEntries, 'unknownControl'), false, 'unknown controls are ignored');

  assert.deepEqual(parseKeymap('{broken'), DEFAULT_KEYMAP, 'invalid JSON falls back to defaults');
  assert.deepEqual(parseKeymap('null'), DEFAULT_KEYMAP, 'non-object JSON falls back to defaults');
  assert.deepEqual(parseKeymap('[]'), DEFAULT_KEYMAP, 'array JSON falls back to defaults');
  console.log('Input checks passed: defaults, custom bindings, partial settings, malformed JSON, invalid entries, duplicate keys and unknown controls.');
} finally {
  await server.close();
}
