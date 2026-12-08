import test from 'node:test';
import assert from 'node:assert/strict';
import { refuelFromCan, siphonIntoCan } from '../src/sim/fuel.ts';
import { validateSavedInventories } from '../src/sim/save.ts';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);

test('a full fuel can adds one unit when the tank has room', () => {
  assert.deepEqual(refuelFromCan(1.5, 4), { fuel: 2.5, added: 1, remaining: 0 });
});

test('a partly empty can is retained when the tank needs less than one can', () => {
  const transfer = refuelFromCan(3.6, 4);
  close(transfer.fuel, 4);
  close(transfer.added, 0.4);
  close(transfer.remaining, 0.6);
});

test('an empty tank can be filled by the exact remaining can amount', () => {
  assert.deepEqual(refuelFromCan(0, 0.75), { fuel: 0.75, added: 0.75, remaining: 0.25 });
});

test('a full tank leaves the fuel can untouched', () => {
  assert.deepEqual(refuelFromCan(4, 4), { fuel: 4, added: 0, remaining: 1 });
});

test('invalid fuel amounts are rejected', () => {
  assert.throws(() => refuelFromCan(-1, 4), /Fuel amounts/);
  assert.throws(() => refuelFromCan(5, 4), /Fuel amounts/);
  assert.throws(() => refuelFromCan(0, 4, Number.NaN), /Fuel amounts/);
  assert.throws(() => refuelFromCan(0, 4, 1.1), /Fuel amounts/);
});

test('siphoning transfers fuel from a wreck without exceeding the can capacity', () => {
  const transfer = siphonIntoCan(0.5, 1, 0.8, 0.25);
  assert.deepEqual(transfer, { canFuel: 0.75, sourceFuel: 0.55, transferred: 0.25 });
});

test('siphoning stops when the can is full or the wreck tank is empty', () => {
  const partial = siphonIntoCan(0.9, 1, 0.8, 0.25);
  close(partial.canFuel, 1);
  close(partial.sourceFuel, 0.7);
  close(partial.transferred, 0.1);
  assert.deepEqual(siphonIntoCan(0, 1, 0, 0.25), {
    canFuel: 0, sourceFuel: 0, transferred: 0,
  });
});

test('invalid siphon amounts are rejected', () => {
  assert.throws(() => siphonIntoCan(-0.1, 1, 0.8), /Siphon amounts/);
  assert.throws(() => siphonIntoCan(0.2, 1, Number.NaN), /Siphon amounts/);
  assert.throws(() => siphonIntoCan(0.2, 1, 0.8, 0), /Siphon amounts/);
});

test('saved player inventories accept partial fuel cans and reject invalid quantities', () => {
  assert.equal(validateSavedInventories([{
    bag: [{ def: 'fuelCan', condition: 1, fuel: 0.35 }],
    hands: { def: 'siphonHose', condition: 1 },
  }]), true);
  assert.equal(validateSavedInventories([{ bag: [{ def: 'fuelCan', condition: 1, fuel: 1.2 }] }]), false);
  assert.equal(validateSavedInventories([{ bag: [{ def: 'fuelCan', condition: -0.1 }] }]), false);
  assert.equal(validateSavedInventories([{ bag: [], hands: { def: 'fuelCan', condition: 1, fuel: Number.NaN } }]), false);
  assert.equal(validateSavedInventories([{ hands: { def: 'fuelCan', condition: 1 } }]), false);
});
