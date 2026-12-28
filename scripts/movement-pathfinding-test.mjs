#!/usr/bin/env node
// Deterministic path endpoint regression test using the actual runtime helper.
import { readFileSync } from 'node:fs';

const source = readFileSync('index.html', 'utf8');
function extract(name, nextName) {
  const start = source.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('Missing runtime function: ' + name);
  const end = source.indexOf('\nfunction ' + nextName + '(', start + 12);
  if (end < 0) throw new Error('Could not locate end of runtime function: ' + name);
  return source.slice(start, end);
}
const nearestSource = extract('nearestFreeCell', 'findPath');
const CELL = 40, GW = 80, GH = 80;
function run(blockedAt) {
  return new Function('blockedAt','CELL','GW','GH',
    nearestSource + '\nreturn nearestFreeCell;')(blockedAt,CELL,GW,GH);
}
let checks = 0;

// A fully blocked neighbourhood must report no usable cell, never return
// the original blocked coordinates as if they were a valid path endpoint.
const noCell = run(() => true);
if (noCell(20,20) !== null) {
  throw new Error('Blocked endpoint fallback returned a non-walkable cell');
}
checks++;

// The search must still recover the nearest walkable neighbour when one
// exists inside the established 11-cell search radius.
const nearby = run((x,y) => !(x === 100 && y === 60));
const recovered = nearby(1,1);
if (!recovered || recovered.cx !== 2 || recovered.cy !== 1) {
  throw new Error('Nearby walkable endpoint was not recovered: ' + JSON.stringify(recovered));
}
checks++;

// Already-walkable cells remain unchanged.
const free = run(() => false);
const unchanged = free(7,9);
if (!unchanged || unchanged.cx !== 7 || unchanged.cy !== 9) {
  throw new Error('Walkable endpoint was unexpectedly changed');
}
checks++;

console.log('MOVEMENT PATH ENDPOINT PASS: ' + checks +
  ' checks; blocked search returns null, nearby recovery and free-cell identity preserved.');
