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
const CELL = 40, GW = 25, GH = 25;
const obstacleBuckets = Array.from({length:GW*GH},()=>[]),obstacleBucketObjects=[];
const bucket = (type,o,ox,oy,rad) => {
  const reach=rad+160+CELL*0.72;
  const x0=Math.max(0,Math.floor((ox-reach)/CELL)),
    x1=Math.min(GW-1,Math.floor((ox+reach)/CELL)),
    y0=Math.max(0,Math.floor((oy-reach)/CELL)),
    y1=Math.min(GH-1,Math.floor((oy+reach)/CELL));
  const entry=obstacleBucketObjects.length;obstacleBucketObjects.push({type,o,kind:type==='hut'?0:type==='furnace'?1:type==='tree'?2:3});
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++)
    if(Math.hypot(cx*CELL+20-ox,cy*CELL+20-oy)<=reach)
      obstacleBuckets[cy*GW+cx].push(entry);
};
bucket('hut',hut,hut.x,hut.y,72);
bucket('furnace',furnaces[0],furnaces[0].x,furnaces[0].y,34);
bucket('tree',trees[0],trees[0].x,trees[0].y,16*trees[0].s+6);
bucket('rock',rocks[0],rocks[0].x,rocks[0].y,rocks[0].s+6);
const obstacleCollision = new Function(
  'waterCollision','hut','extraHuts','furnaces','trees','rocks',
  'blockedGrid','obstacleBuckets','obstacleBucketObjects','refreshObstacleGrid','CELL','GW','GH',
  collisionSource + '\nreturn obstacleCollision;'
)(waterCollision,hut,extraHuts,furnaces,trees,rocks,{},obstacleBuckets,obstacleBucketObjects,()=>{},CELL,GW,GH);
const separatePeople = new Function(
  'WORLD','obstacleCollision','window',separationSource + '\nreturn separatePeople;'
)({w:1000,h:1000},obstacleCollision,{});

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
// Collision broadphase cache must refresh once per simulation quantum and
// after an explicit same-quantum obstacle invalidation. Reproduce a new tree
// entering the world after the first bucket build; the old conditional refresh
// silently missed it because both cache objects were still present.
let dynamicTime=0,dynamicCheckedAt=-1,dynamicBlockedGrid={},dynamicTrees=[{x:150,y:300,s:1}];
const dynamicBuckets=Array.from({length:GW*GH},()=>[]),dynamicEntries=[];
function refreshDynamicBuckets(){
 if(dynamicBlockedGrid&&dynamicBuckets&&dynamicCheckedAt===dynamicTime)return;
 dynamicCheckedAt=dynamicTime;
 for(const cell of dynamicBuckets)cell.length=0;
 for(const t of dynamicTrees){
  const rad=16*t.s+6,reach=rad+160+CELL*0.72;
  const x0=Math.max(0,Math.floor((t.x-reach)/CELL)),
   x1=Math.min(GW-1,Math.floor((t.x+reach)/CELL)),
   y0=Math.max(0,Math.floor((t.y-reach)/CELL)),
   y1=Math.min(GH-1,Math.floor((t.y+reach)/CELL));
  const entry=dynamicEntries.length;dynamicEntries.push({type:'tree',o:t,kind:2});
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++)
   if(Math.hypot(cx*CELL+20-t.x,cy*CELL+20-t.y)<=reach)
    dynamicBuckets[cy*GW+cx].push(entry);
 }
 dynamicBlockedGrid={};
}
const makeDynamicCollision=blocked=>new Function(
 'waterCollision','hut','extraHuts','furnaces','trees','rocks',
 'blockedGrid','obstacleBuckets','obstacleBucketObjects','refreshObstacleGrid','CELL','GW','GH',
 collisionSource+'\nreturn obstacleCollision;'
)(waterCollision,null,[],[],dynamicTrees,[],blocked,dynamicBuckets,dynamicEntries,refreshDynamicBuckets,CELL,GW,GH);
refreshDynamicBuckets();
dynamicTime=5;
dynamicTrees.push({x:500,y:500,s:1});
const afterQuantum={x:505,y:500};
makeDynamicCollision(dynamicBlockedGrid)(afterQuantum);
if(afterQuantum.x<521.99||afterQuantum.x>522.01)
 throw new Error('Broadphase cache did not refresh after simulation time advanced: '+JSON.stringify(afterQuantum));
dynamicTrees.push({x:700,y:700,s:1});
dynamicBlockedGrid=null; // same-minute insertion must force a rebuild
const sameQuantum={x:705,y:700};
makeDynamicCollision(null)(sameQuantum);
if(sameQuantum.x<721.99||sameQuantum.x>722.01)
 throw new Error('Broadphase cache did not refresh after same-quantum invalidation: '+JSON.stringify(sameQuantum));
const loadStart=source.indexOf('function loadGame');
const loadEnd=source.indexOf('generate();loadGame();',loadStart);
const loadBody=loadStart>=0&&loadEnd>loadStart?source.slice(loadStart,loadEnd):'';
if(!loadBody.includes('blockedGrid=null;obstacleBuckets=null;obstacleCheckedAt=-1;'))
 throw new Error('Saved-world restore did not invalidate generated collision caches');
console.log('BROADPHASE CACHE PASS: new obstacles detected after time advance, same-quantum invalidation and saved-world restore.');
console.log('MOVEMENT SEPARATION PASS: '+scenarios+
  ' crossing/overlap scenarios; zero terrain penetrations; zero residual actor overlaps.');
