#!/usr/bin/env node
// Deterministic regression test for separation/collision ordering.
import { readFileSync } from 'node:fs';

const source = readFileSync('index.html', 'utf8');
function extract(name, endMarker) {
  const start = source.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('Missing runtime function: ' + name);
  const end = endMarker ? source.indexOf(endMarker, start) : source.indexOf('\nfunction ', start + 12);
  if (end < 0) throw new Error('Could not locate end of runtime function: ' + name);
  return source.slice(start, end);
}
const separationSource = extract('separatePeople', '\nwindow.__separatePeople');
const collisionSource = extract('obstacleCollision');

const pond = { x: 750, y: 300, rx: 35, ry: 35 };
const hut = { x: 300, y: 300, stage: 2 };
const extraHuts = [];
const furnaces = [{ x: 450, y: 300 }];
const trees = [{ x: 150, y: 300, s: 1 }];
const rocks = [{ x: 600, y: 300, s: 20 }];
function waterCollision(p) {
  const dx = (p.x - pond.x) / pond.rx, dy = (p.y - pond.y) / pond.ry;
  const d = Math.hypot(dx, dy);
  if (d < 1.03 && d > 0) {
    p.x = pond.x + dx / d * pond.rx * 1.03;
    p.y = pond.y + dy / d * pond.ry * 1.03;
  }
}
const obstacleCollision = new Function(
  'waterCollision','hut','extraHuts','furnaces','trees','rocks',
  collisionSource + '\nreturn obstacleCollision;'
)(waterCollision,hut,extraHuts,furnaces,trees,rocks);
const separatePeople = new Function(
  'WORLD','obstacleCollision',separationSource + '\nreturn separatePeople;'
)({w:1000,h:1000},obstacleCollision);

function insideObstacle(p) {
  const pondD = Math.hypot((p.x-pond.x)/pond.rx,(p.y-pond.y)/pond.ry);
  if (pondD < 1.029) return 'water';
  const hutD = Math.hypot((p.x-hut.x)/58,(p.y-(hut.y-10))/42);
  if (hutD < 0.999 && !(Math.abs(p.x-hut.x)<20 && p.y>hut.y+5)) return 'hut';
  if (Math.hypot(p.x-furnaces[0].x,p.y-furnaces[0].y)<33.999) return 'furnace';
  if (Math.hypot(p.x-trees[0].x,p.y-trees[0].y)<trees[0].s*16+5.999) return 'tree';
  if (Math.hypot(p.x-rocks[0].x,p.y-rocks[0].y)<rocks[0].s+5.999) return 'rock';
  return null;
}

const centres = [
  {x:150,y:300,label:'tree'}, {x:600,y:300,label:'rock'},
  {x:450,y:300,label:'furnace'}, {x:300,y:290,label:'hut'},
  {x:750,y:300,label:'water'}
];
let scenarios = 0, terrainPenetrations = 0, actorOverlaps = 0;
for (const centre of centres) {
  for (let ax=centre.x-65; ax<=centre.x+65; ax+=13)
  for (let ay=centre.y-65; ay<=centre.y+65; ay+=13)
  for (let bx=centre.x-65; bx<=centre.x+65; bx+=26)
  for (let by=centre.y-65; by<=centre.y+65; by+=26) {
    if (Math.hypot(ax-bx,ay-by)>=38) continue;
    const pair=[{id:'a',x:ax,y:ay},{id:'b',x:bx,y:by}];
    separatePeople(pair);
    scenarios++;
    for (const p of pair) if (insideObstacle(p)) terrainPenetrations++;
    if (Math.hypot(pair[0].x-pair[1].x,pair[0].y-pair[1].y)<37.99) actorOverlaps++;
  }
}
if (!scenarios || terrainPenetrations || actorOverlaps) {
  throw new Error('Movement separation regression: scenarios='+scenarios+
    ', terrainPenetrations='+terrainPenetrations+', actorOverlaps='+actorOverlaps);
}
console.log('MOVEMENT SEPARATION PASS: '+scenarios+
  ' crossing/overlap scenarios; zero terrain penetrations; zero residual actor overlaps.');
