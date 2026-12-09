import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { Sim } = await server.ssrLoadModule('/src/sim/sim.ts');
  const { createDeviceAssembly, addAssemblyComponent, connectAssemblyComponents } =
    await server.ssrLoadModule('/src/sim/deviceAssembly.ts');
  const { createSave, parseSave } = await server.ssrLoadModule('/src/sim/save.ts');
  const sim = await Sim.create(77123);
  const part = (id, slot, interfaces) => ({
    id, slot, def: id, name: id, material: 'circuit-board',
    interfaces, condition: 0.95, faults: [], recovered: true,
  });
  let assembly = createDeviceAssembly('radio-deploy-test', 'Field radio');
  const components = [
    part('receiver', 'receiver-board', ['power.dc', 'signal.receive', 'audio.output', 'input.analog']),
    part('battery-contacts', 'battery-contacts', ['power.input']),
    part('aerial', 'aerial', ['rf.receive']),
    part('speaker', 'speaker', ['audio.input']),
    part('controls', 'controls', ['input.analog']),
  ];
  for (const component of components) assembly = addAssemblyComponent(assembly, component).assembly;
  const link = (a, ai, b, bi) => {
    const result = connectAssemblyComponents(assembly,
      { componentId: a, interfaceId: ai }, { componentId: b, interfaceId: bi });
    assert.deepEqual(result.issues, []);
    assembly = result.assembly;
  };
  link('receiver', 'power.dc', 'battery-contacts', 'power.input');
  link('receiver', 'signal.receive', 'aerial', 'rf.receive');
  link('receiver', 'audio.output', 'speaker', 'audio.input');
  link('receiver', 'input.analog', 'controls', 'input.analog');
  sim.state.deviceAssemblies.push(assembly);
  sim.state.player.inventory.parts.push({ def: 'carBattery', condition: 0.9, charge: 1 });

  const denied = sim.deployRadio(assembly.id);
  assert.equal(denied.ok, true);
  const radio = denied.object;
  assert.equal(sim.state.deviceAssemblies.some((item) => item.id === assembly.id), false);
  assert.equal(sim.state.player.inventory.parts.length, 0);
  assert.equal(radio.deployedRadio.powered, true);
  assert.equal(radio.components.length, 5);
  assert.equal(radio.deployedRadio.connections.length, 4);
  assert.equal(radio.components[0].id, 'receiver');

  const initialCharge = radio.deployedRadio.battery.charge;
  for (let i = 0; i < 60; i++) sim.step();
  assert.ok(radio.deployedRadio.battery.charge < initialCharge, 'radio battery should drain from simulation time');
  assert.ok(['searching', 'weak-signal', 'receiving'].includes(radio.deployedRadio.state));

  const initialFrequency = radio.deployedRadio.frequencyMHz;
  const initialVolume = radio.deployedRadio.volume;
  sim.send({ type: 'radioTune', direction: 1 });
  sim.send({ type: 'radioVolume', direction: 1 });
  sim.step();
  assert.equal(radio.deployedRadio.frequencyMHz, Math.round((initialFrequency + 0.1) * 10) / 10);
  assert.ok(Math.abs(radio.deployedRadio.volume - (initialVolume + 0.05)) < 1e-9,
    'volume control should increase the output by five percentage points');

  sim.send({ type: 'interact' });
  sim.step();
  assert.equal(radio.deployedRadio.powered, false, 'Interact should switch a deployed radio off');
  // A switched-off radio can be recharged beside the yard generator.
  const generatorStation = sim.state.world.stations.find((station) => station.kind === 'generator');
  assert.ok(generatorStation, 'yard should contain a physical generator');
  radio.x = generatorStation.x;
  radio.z = generatorStation.z;
  sim.state.player.x = generatorStation.x;
  sim.state.player.z = generatorStation.z;
  radio.deployedRadio.battery.charge = 0.5;
  sim.state.generator.running = true;
  sim.state.generator.fuelHours = 2;
  for (let i = 0; i < 60; i++) sim.step();
  assert.ok(radio.deployedRadio.battery.charge > 0.5, 'running generator should charge a nearby switched-off radio');
  assert.ok(sim.hints().some((hint) => hint.text.includes('CHARGING')),
    'nearby radio prompt should report generator charging');
  sim.state.generator.running = false;
  const pausedCharge = radio.deployedRadio.battery.charge;
  for (let i = 0; i < 120; i++) sim.step();
  assert.equal(radio.deployedRadio.battery.charge, pausedCharge, 'powered-off radio should not drain when the generator is stopped');

  const parsed = parseSave(JSON.stringify(createSave(sim.state)));
  assert.ok(parsed, 'deployed radio should survive strict save parsing');
  assert.equal(parsed.state.world.objects.find((item) => item.id === radio.id).deployedRadio.battery.charge, pausedCharge);

  sim.send({ type: 'inspect' });
  sim.step();
  assert.equal(sim.state.world.objects.some((item) => item.id === radio.id), false, 'Inspect should pick up a deployed radio');
  assert.equal(sim.state.player.inventory.recoveredComponents.length, 5, 'pickup should return every original component');
  assert.equal(sim.state.player.inventory.parts.length, 1, 'pickup should return the fitted battery');
  assert.equal(sim.state.player.inventory.parts[0].charge, pausedCharge, 'battery charge should be preserved on pickup');
  const recoveredSave = parseSave(JSON.stringify(createSave(sim.state)));
  assert.ok(recoveredSave, 'picked-up radio components should survive save parsing');
  console.log('Device deployment tests passed: assembly validation, tuning, volume, battery use, power toggle, pickup and save/load.');
} finally {
  await server.close();
}
