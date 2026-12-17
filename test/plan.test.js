'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sample, resize, analyze, validate, empty } = require('../plan');
test('Office example totals powered devices but reserves data ports', () => {
  assert.deepEqual(analyze(sample()), {
    load: 103,
    free: 6,
    target: 120,
    faults: [],
    state: 'ok',
    spare: 47,
    available: 17,
  });
});
test('A port can exceed its own rating within the total budget', () => {
  const p = sample();
  p.ports[0].watts = 31;
  assert.deepEqual(analyze(p).faults, [1]);
  assert.equal(analyze(p).state, 'over');
});
test('Reserve threshold, switch limit and a one-watt overload', () => {
  const p = sample();
  p.limit = 90;
  for (const [watts, state] of [
    [39, 'ok'],
    [40, 'reserve'],
    [69, 'reserve'],
    [70, 'over'],
  ]) {
    p.ports[0].watts = watts;
    assert.equal(analyze(p).state, state);
  }
});
test('Plans survive JSON roundtrips and resizing cannot drop a connected port', () => {
  const p = sample();
  assert.deepEqual(validate(JSON.parse(JSON.stringify(p))), p);
  assert.throws(() => resize(p, 8), /port 9/);
  const big = resize(p, 48);
  big.ports[25].watts = 5;
  assert.equal(big.ports[26].watts, 0);
  assert.equal(p.ports.length, 16);
});
test('Data-only uplinks block shrinking too', () => {
  const p = sample();
  p.ports.fill(empty(), 8, 15);
  assert.throws(() => resize(p, 8), /port 16/);
  p.ports[15] = empty();
  assert.equal(resize(p, 8).ports.length, 8);
});
test('Reject unknown devices, invalid watts, malformed data and oversized labels', () => {
  for (const p of [
    null,
    {},
    { ...sample(), reserve: 98 },
    { ...sample(), budget: 0 },
    ...[
      { watts: -1 },
      { watts: '2' },
      { watts: 2.1 },
      { watts: Infinity },
      { type: '__proto__' },
      { label: 'x'.repeat(41) },
      { type: 'empty' },
    ].map((v) => {
      const p = sample();
      Object.assign(p.ports[0], v);
      return p;
    }),
  ])
    assert.throws(() => validate(p));
});
test('Fractional target is rounded down and zero reserve allows the whole budget', () => {
  assert.equal(analyze({ ...sample(), budget: 151 }).target, 120);
  assert.equal(analyze({ ...sample(), reserve: 0 }).target, 150);
});
