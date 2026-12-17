/* All power values are estimates in watts at the switch, including cable loss. */
(function (root) {
  'use strict';
  const devices = {
    empty: ['Available', 0],
    ap: ['Access point', 22],
    camera: ['IP camera', 12],
    phone: ['VoIP phone', 7],
    desk: ['Workstation', 0],
    uplink: ['Uplink', 0],
    other: ['Other device', 10],
  };
  const empty = () => ({ type: 'empty', label: '', watts: 0 });
  function sample() {
    const ports = Array.from({ length: 16 }, empty);
    [
      [1, 'ap', 'Front office', 22],
      [2, 'camera', 'Entrance', 12],
      [3, 'phone', 'Reception', 7],
      [4, 'desk', 'Front office', 0],
      [5, 'camera', 'Workshop', 14],
      [7, 'phone', 'Workshop', 7],
      [9, 'ap', 'Meeting room', 22],
      [10, 'camera', 'Stockroom', 12],
      [11, 'phone', 'Meeting room', 7],
      [16, 'uplink', 'Router', 0],
    ].forEach(([n, type, label, watts]) => {
      ports[n - 1] = { type, label, watts };
    });
    return { version: 1, budget: 150, limit: 30, reserve: 20, ports };
  }
  function number(value, min, max, field) {
    if (!Number.isInteger(value) || value < min || value > max)
      throw new Error(field + ' must be a whole number from ' + min + ' to ' + max + '.');
    return value;
  }
  function validate(input) {
    if (
      !input ||
      input.version !== 1 ||
      !Array.isArray(input.ports) ||
      ![8, 16, 24, 48].includes(input.ports.length)
    )
      throw new Error('Choose a version 1 plan with 8, 16, 24 or 48 ports.');
    const ports = input.ports.map((p, i) => {
      const id = 'Port ' + (i + 1);
      if (!p || typeof p.type !== 'string' || !Object.hasOwn(devices, p.type))
        throw new Error(id + ' has an unknown device type.');
      if (typeof p.label !== 'string' || p.label.length > 40 || /[\u0000-\u001f]/.test(p.label))
        throw new Error(id + ' needs a single line label up to 40 characters.');
      const watts = number(p.watts, 0, 500, id + ' power');
      if (p.type === 'empty' && (watts || p.label.trim()))
        throw new Error(id + ' is available but has an assignment.');
      return { type: p.type, label: p.label.trim(), watts };
    });
    return {
      version: 1,
      budget: number(input.budget, 1, 10000, 'Budget'),
      limit: number(input.limit, 1, 100, 'Port limit'),
      reserve: number(input.reserve, 0, 90, 'Reserve'),
      ports,
    };
  }
  function resize(plan, size) {
    if (![8, 16, 24, 48].includes(size)) throw new Error('Unsupported switch size.');
    const p = validate(plan);
    const first = p.ports.findIndex((port, i) => i >= size && port.type !== 'empty');
    if (first >= 0)
      throw new Error('Clear or move port ' + (first + 1) + ' before reducing the switch size.');
    p.ports = Array.from({ length: size }, (_, i) => p.ports[i] || empty());
    return p;
  }
  function analyze(plan) {
    const p = validate(plan);
    const load = p.ports.reduce((sum, port) => sum + port.watts, 0);
    const free = p.ports.filter((port) => port.type === 'empty').length;
    const target = Math.floor((p.budget * (100 - p.reserve)) / 100);
    const faults = p.ports.flatMap((port, i) => (port.watts > p.limit ? [i + 1] : []));
    const state = faults.length || load > p.budget ? 'over' : load > target ? 'reserve' : 'ok';
    return { load, free, target, faults, state, spare: p.budget - load, available: target - load };
  }
  const api = { devices, empty, sample, validate, resize, analyze };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PortPlan = api;
})(globalThis);
