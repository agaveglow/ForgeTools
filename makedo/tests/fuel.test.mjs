import test from 'node:test';
import assert from 'node:assert/strict';
import { refuelFromCan } from '../src/sim/fuel.ts';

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
