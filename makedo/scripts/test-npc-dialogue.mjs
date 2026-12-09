import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { Sim } = await server.ssrLoadModule('/src/sim/sim.ts');
  const { createSave, parseSave } = await server.ssrLoadModule('/src/sim/save.ts');

  const graft = await Sim.create(7101);
  const ada = graft.state.world.npcs.find(npc => npc.id === 'ada');
  assert.ok(ada?.dialogue?.length >= 2, 'Graft parts-shop NPC has authored dialogue');
  graft.state.player.x = ada.x;
  graft.state.player.z = ada.z + 0.5;
  assert.ok(graft.hints().some(hint => hint.control === 'interact' && hint.text.includes('Talk to Ada Dobson')), 'nearby NPC exposes a talk prompt');
  graft.send({ type: 'interact' });
  graft.step();
  assert.equal(graft.getConversation()?.npcId, 'ada');
  assert.equal(graft.getConversation()?.lineIndex, 0);
  graft.send({ type: 'interact' });
  graft.step();
  assert.equal(graft.getConversation()?.lineIndex, 1, 'interact advances the conversation');
  graft.send({ type: 'interact' });
  graft.step();
  assert.equal(graft.getConversation()?.lineIndex, 2);
  graft.send({ type: 'interact' });
  graft.step();
  assert.equal(graft.getConversation(), undefined, 'conversation closes after the final line');

  const saved = parseSave(JSON.stringify(createSave(graft.state)));
  assert.ok(saved, 'NPC dialogue data remains valid in a world save');
  assert.deepEqual(saved.state.world.npcs.find(npc => npc.id === 'ada').dialogue, ada.dialogue);

  const moorland = await Sim.create(7102, undefined, [], 'moorland-depot');
  assert.ok(moorland.state.world.npcs.length >= 2, 'Moorland has a mechanic and relay technician');
  assert.ok(moorland.state.world.npcs.every(npc => npc.dialogue?.length), 'Moorland NPCs have conversation content');

  console.log('NPC conversation checks passed: proximity prompts, dialogue progression, completion, save round-trip and both map presets.');
} finally {
  await server.close();
}
