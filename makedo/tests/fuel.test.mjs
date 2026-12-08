import test from 'node:test';
import assert from 'node:assert/strict';
import { refuelFromCan, siphonIntoCan } from '../src/sim/fuel.ts';

test('a full fuel can adds one unit when the tank has room', () => {
  assert.deepEqual(refuelFromCan(1.5, 4), { fuel: 2.5, added: 1, remaining: 0 });
});

test('a partly empty can is retained when the tank needs less than one can', () => {
  assert.deepEqual(refuelFromCan(3.6, 4), { fuel: 4, added: 0.3999999999999999, remaining: 0.6000000000000001 });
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
});

test('siphoning transfers fuel from a wreck without exceeding the can capacity', () => {
  const transfer = siphonIntoCan(0.5, 1, 0.8, 0.25);
  assert.deepEqual(transfer, { canFuel: 0.75, sourceFuel: 0.55, transferred: 0.25 });
});

test('siphoning stops when the can is full or the wreck tank is empty', () => {
  assert.deepEqual(siphonIntoCan(0.9, 1, 0.8, 0.25), {
    canFuel: 1, sourceFuel: 0.7, transferred: 0.09999999999999998,
  });
  assert.deepEqual(siphonIntoCan(0, 1, 0, 0.25), {
    canFuel: 0, sourceFuel: 0, transferred: 0,
  });
});

test('invalid siphon amounts are rejected', () => {
  assert.throws(() => siphonIntoCan(-0.1, 1, 0.8), /Siphon amounts/);
  assert.throws(() => siphonIntoCan(0.2, 1, Number.NaN), /Siphon amounts/);
  assert.throws(() => siphonIntoCan(0.2, 1, 0.8, 0), /Siphon amounts/);
});
