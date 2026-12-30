#!/usr/bin/env node
// Deterministic path endpoint regression test using the actual runtime helper.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

let diagnosticFixture = 'runtime-function-extraction';
let diagnosticPositions = null;
let checks = 0;
let lineClearDifferential = null;
let movementCrossings = null;
const reportPath = 'full-world-reports/movement-pathfinding.json';
try {
const source = readFileSync('index.html', 'utf8');
function extract(name, nextName) {
  const start = source.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('Missing runtime function: ' + name);
  const end = source.indexOf('\nfunction ' + nextName + '(', start + 12);
  if (end < 0) throw new Error('Could not locate end of runtime function: ' + name);
  return source.slice(start, end);
}
const nearestSource = extract('nearestFreeCell', 'findPath');
const CELL = 32, GW = 100, GH = 100;
function run(blockedAt) {
  return new Function('blockedAt','CELL','GW','GH',
    nearestSource + '\nreturn nearestFreeCell;')(blockedAt,CELL,GW,GH);
}

diagnosticFixture='blocked-endpoint'; diagnosticPositions={requestedCell:{cx:20,cy:20},grid:{cell:32,width:100,height:100}};
// A fully blocked neighbourhood must report no usable cell, never return
// the original blocked coordinates as if they were a valid path endpoint.
const noCell = run(() => true);
if (noCell(20,20) !== null) {
  throw new Error('Blocked endpoint fallback returned a non-walkable cell');
}
checks++;

diagnosticFixture='nearby-walkable-endpoint'; diagnosticPositions={requestedCell:{cx:1,cy:1},expectedCell:{cx:2,cy:1}};
// The search must still recover the nearest walkable neighbour when one
// exists inside the established 11-cell search radius.
const nearby = run((x,y) => !(x === 2*CELL+20 && y === 1*CELL+20));
const recovered = nearby(1,1);
if (!recovered || recovered.cx !== 2 || recovered.cy !== 1) {
  throw new Error('Nearby walkable endpoint was not recovered: ' + JSON.stringify(recovered));
}
checks++;

diagnosticFixture='already-walkable-endpoint'; diagnosticPositions={requestedCell:{cx:7,cy:9}};
// Already-walkable cells remain unchanged.
const free = run(() => false);
const unchanged = free(7,9);
if (!unchanged || unchanged.cx !== 7 || unchanged.cy !== 9) {
  throw new Error('Walkable endpoint was unexpectedly changed');
}
checks++;


const pathStart = source.indexOf('function* fineGridPathGenerator(');
const pathEnd = source.indexOf('\nwindow.__townWorldAudit', pathStart);
if (pathStart < 0 || pathEnd < 0) throw new Error('Could not isolate runtime fine-grid and A* functions');
const pathSource = source.slice(pathStart, pathEnd);
function runPath(nearestFreeCell, lineClear = () => false, blockedAt = () => true) {
  return new Function('WORLD','refreshObstacleGrid','biomeAt','lineClear',
    'nearestFreeCell','blockedAt','CELL','GW','GH','wearAt','riverAt','pathCache','pathCacheMeta','blockedSig','pathWearRev',
    pathSource+'\nreturn findPath;')(
      {w:3200,h:3200},()=>{},()=>'grass',lineClear,
      nearestFreeCell,blockedAt,CELL,GW,GH,()=>0,()=>false,new Map(),new Map(),'fixture',0);
}

diagnosticFixture='biome-aligned-fine-grid-fallback'; diagnosticPositions={start:{x:200,y:300},target:{x:600,y:300},opening:{xMin:384,xMax:416,yMin:380,yMax:402}};
// The coarse path grid samples at +20 while the biome-aligned fallback
// samples at +16. This 22px passage is visible to the fallback but missed
// by coarse cell centres; exact segment checks must still pass.
const fineBlocked=(x,y)=>x>=384&&x<=416&&!(y>=380&&y<=402);
const fineLine=(x1,y1,x2,y2)=>{
  const d=Math.hypot(x2-x1,y2-y1),n=Math.max(1,Math.ceil(d));
  for(let i=1;i<n;i++)if(fineBlocked(x1+(x2-x1)*i/n,y1+(y2-y1)*i/n))return false;
  return true;
};
const fineFallback=runPath((cx,cy)=>({cx,cy}),fineLine,fineBlocked);
const fineFallbackPath=fineFallback(200,300,600,300);
assertClearRoute('biome-aligned fine-grid fallback',{lineClear:fineLine},fineFallbackPath,200,300,600,300);
// Smoothing may remove grid-cell waypoints. Prove the actual route crosses
// both vertical boundaries of the only opening, with each crossing inside
// its 22px clear span. assertClearRoute above independently validates every
// smoothed segment against collision geometry.
function crossesOpeningBoundary(xBoundary){
  let from={x:200,y:300};
  for(const point of fineFallbackPath){
    const crosses=(from.x<=xBoundary&&point.x>=xBoundary)||
                  (from.x>=xBoundary&&point.x<=xBoundary);
    if(crosses&&point.x!==from.x){
      const t=(xBoundary-from.x)/(point.x-from.x);
      const y=from.y+(point.y-from.y)*t;
      if(y>=380&&y<=402)return {x:xBoundary,y};
    }
    from=point;
  }
  return null;
}
const leftOpeningCrossing=crossesOpeningBoundary(384);
const rightOpeningCrossing=crossesOpeningBoundary(416);
if(!leftOpeningCrossing||!rightOpeningCrossing)
  throw new Error('fine-grid fallback did not cross both shoreline opening boundaries: '+
    JSON.stringify({leftOpeningCrossing,rightOpeningCrossing,path:fineFallbackPath}));
checks++;

movementCrossings={left:leftOpeningCrossing,right:rightOpeningCrossing};
diagnosticFixture='lineClear-randomized-differential';
diagnosticPositions={worlds:4,segmentsRequired:200000,cellSize:32};
// Exercise the exact production helper and optimized lineClear extracted
// from index.html. The reference remains the original <=1px sampler.
const helperStart=source.indexOf('function lineCellUniformlyClear(');
const helperEnd=source.indexOf('\nfunction lineClear(',helperStart);
const optimizedStart=source.indexOf('function lineClear(');
const optimizedEnd=source.indexOf('\nconst pathCache',optimizedStart);
if(helperStart<0||helperEnd<0||optimizedStart<0||optimizedEnd<0)
  throw new Error('Could not extract optimized lineClear and conservative cell proof');
const segmentFilterMarkers=[
 'else{cands=raw;pondCellNear=true}',
 'else pondCellNear=pondSegNear',
 'const raw=buckets?buckets[cell]:null;',
 'const u=den?Math.max(0,Math.min(1,((px-ax)*sdx+(py-ay)*sdy)/den)):0;',
 'const r=entry.kind===0?58:',
 'Math.max(pondRx,pondRy)*1.08',
 'if(pondCellNear&&Math.abs(x-pondX)'
];
const missingSegmentFilterMarkers=segmentFilterMarkers.filter(marker=>!source.includes(marker));
if(missingSegmentFilterMarkers.length)
 throw new Error('Production lineClear segment candidate filter is incomplete: '+missingSegmentFilterMarkers.join(' | '));
const helperSource=source.slice(helperStart,helperEnd);
const optimizedSource=source.slice(optimizedStart,optimizedEnd);
const makeOptimized=new Function('WORLD','CELL','GW','GH','blockedGrid','obstacleBuckets','pond','refreshObstacleGrid','blockedAt','window','uniformClearStamp','uniformClearValue','obstacleGridGeneration','obstacleBucketObjects','terrainGrid','seed','terrainGridSeed',
  helperSource+'\n'+optimizedSource+'\nreturn lineClear;');
let differentialSegments=0,differentialDiffs=0,referenceSamples=0,optimizedBlockedAtCalls=0,skippedSamples=0;
const firstDiffs=[];
for(let worldIndex=0;worldIndex<4;worldIndex++){
 const W=3200,H=3200,C=32,GW0=W/C,GH0=H/C;
 let seed=(0x9e3779b9^(worldIndex*0x85ebca6b))>>>0;
 const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296};
 const biome=new Uint8Array(GW0*GH0),grid=new Uint8Array(GW0*GH0);
 // Generated water/mountain/clear terrain with a one-cell narrow shoreline
 // passage and irregular coast edges in every seeded world.
 for(let cy=0;cy<GH0;cy++)for(let cx=0;cx<GW0;cx++){
  const v=rand();biome[cy*GW0+cx]=v<0.075?1:v<0.12?2:0;
 }
 for(let cy=12;cy<88;cy++){biome[cy*GW0+49]=1;biome[cy*GW0+50]=0;biome[cy*GW0+51]=1}
 for(let i=0;i<grid.length;i++)if(biome[i])grid[i]=1;
 const pond={x:800+rand()*1600,y:800+rand()*1600,rx:45+rand()*90,ry:35+rand()*75};
 const obstacles=[],buckets=Array.from({length:GW0*GH0},()=>[]),uniformClearStamp=new Uint32Array(GW0*GH0),uniformClearValue=new Uint8Array(GW0*GH0);let obstacleGridGeneration=1;
 const addObstacle=(type,o,ox,oy,rad)=>{
  const entryId=obstacles.length;
  obstacles.push({type,o,kind:type==='hut'?0:type==='furnace'?1:type==='tree'?2:3});
  const reach=rad+160+C*0.72;
  const x0=Math.max(0,Math.floor((ox-reach)/C)),x1=Math.min(GW0-1,Math.floor((ox+reach)/C));
  const y0=Math.max(0,Math.floor((oy-reach)/C)),y1=Math.min(GH0-1,Math.floor((oy+reach)/C));
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++)
   if(Math.hypot(cx*C+20-ox,cy*C+20-oy)<=reach)buckets[cy*GW0+cx].push(entryId);
 };
 for(let k=0;k<240;k++){
  const x=rand()*W,y=rand()*H,t=k%4;
  if(t===0){const o={x,y,stage:2};addObstacle('hut',o,x,y,72)}
  else if(t===1){const o={x,y};addObstacle('furnace',o,x,y,34)}
  else if(t===2){const o={x,y,s:0.5+rand()*2};addObstacle('tree',o,x,y,16*o.s+6)}
  else{const o={x,y,s:4+rand()*20,depleted:false};addObstacle('rock',o,x,y,o.s+6)}
 }
 // Fixed edge fixtures force samples near every obstacle type and pond edge.
 for(const [type,o,rad] of [
  ['hut',{x:1600,y:1600,stage:2},72],
  ['furnace',{x:1100,y:1400},34],
  ['tree',{x:2050,y:1500,s:1.1},23.6],
  ['rock',{x:2450,y:2100,s:17,depleted:false},23]
 ])addObstacle(type,o,o.x,o.y,rad);
 const world={w:W,h:H};
 const biomeAt=(x,y)=>{const cx=Math.max(0,Math.min(GW0-1,Math.floor(x/C))),cy=Math.max(0,Math.min(GH0-1,Math.floor(y/C)));const v=biome[cy*GW0+cx];return v===1?'water':v===2?'mountain':'grass'};
 const blockedAtFixture=(x,y)=>{
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=W||y>=H)return true;
  if(Math.hypot((x-pond.x)/pond.rx,(y-pond.y)/pond.ry)<1.08)return true;
  const cx=Math.floor(x/C),cy=Math.floor(y/C),cell=cy*GW0+cx;
  if(grid[cell]){const b=biomeAt(x,y);if(b==='water'||b==='mountain')return true}
  for(const entryId of buckets[cell]||[]){
   const entry=obstacles[entryId];
   const o=entry.o;
   if(entry.type==='hut'){
    const dx=(x-o.x)/58,dy=(y-(o.y-10))/42,d=Math.hypot(dx,dy);
    if(d<1&&d>0&&!(Math.abs(x-o.x)<20&&y>o.y+5))return true;
   }else if(entry.type==='furnace'){const d=Math.hypot(x-o.x,y-o.y);if(d<34&&d>0)return true}
   else if(entry.type==='tree'){const d=Math.hypot(x-o.x,y-o.y);if(d<16*o.s+6&&d>0)return true}
   else if(entry.type==='rock'&&!o.depleted){const d=Math.hypot(x-o.x,y-o.y);if(d<o.s+6&&d>0)return true}
  }
  return false;
 };
 const terrainGridFixture=new Uint8Array(GW0*GH0);
 for(let i=0;i<terrainGridFixture.length;i++)if(biome[i])terrainGridFixture[i]=1;
 const optimized=makeOptimized(world,C,GW0,GH0,grid,buckets,pond,()=>{},(x,y)=>{optimizedBlockedAtCalls++;return blockedAtFixture(x,y)}, {},uniformClearStamp,uniformClearValue,obstacleGridGeneration,obstacles,terrainGridFixture,1,1);
 const reference=(x1,y1,x2,y2)=>{
  const d=Math.hypot(x2-x1,y2-y1),n=Math.max(1,Math.ceil(d));
  for(let i=1;i<n;i++){referenceSamples++;if(blockedAtFixture(x1+(x2-x1)*i/n,y1+(y2-y1)*i/n))return false}
  return true;
 };
 for(let k=0;k<50000;k++){
  let x1,y1,x2,y2;
  if(k%4===0){
   // Alternate pond/obstacle edge and narrow-shore boundary-focused segments.
   if(k%8===0){const a=rand()*Math.PI*2;x1=pond.x+Math.cos(a)*pond.rx*1.08;y1=pond.y+Math.sin(a)*pond.ry*1.08;x2=x1+(rand()-.5)*240;y2=y1+(rand()-.5)*240}
   else{const x=(49+rand()*3)*C,y=(12+rand()*76)*C;x1=x+(rand()-.5)*80;y1=y+(rand()-.5)*220;x2=x+(rand()-.5)*220;y2=y+(rand()-.5)*220}
  }else{
   x1=rand()*W;y1=rand()*H;
   const angle=rand()*Math.PI*2,length=2+rand()*500;
   x2=x1+Math.cos(angle)*length;y2=y1+Math.sin(angle)*length;
  }
  const expected=reference(x1,y1,x2,y2),actual=optimized(x1,y1,x2,y2);
  differentialSegments++;
  if(expected!==actual){differentialDiffs++;if(firstDiffs.length<5)firstDiffs.push({world:worldIndex,segment:k,start:{x:x1,y:y1},end:{x:x2,y:y2},expected,actual})}
 }
}
lineClearDifferential={segments:differentialSegments,diffs:differentialDiffs,worlds:4,segmentCandidateFilter:'present',referenceSamples,optimizedBlockedAtCalls,
 skippedSamples:referenceSamples-optimizedBlockedAtCalls,firstDiffs};
if(differentialSegments<200000||differentialDiffs!==0)
 throw new Error('lineClear differential mismatch: '+JSON.stringify(lineClearDifferential));


function pathFixture(blockedCells) {
  const blockedAt=(x,y)=>{
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=800||y>=800)return true;
    return blockedCells.has(Math.floor(x/CELL)+','+Math.floor(y/CELL));
  };
  const lineClear=(x1,y1,x2,y2)=>{
    const d=Math.hypot(x2-x1,y2-y1),n=Math.max(1,Math.ceil(d));
    for(let i=1;i<n;i++)if(blockedAt(x1+(x2-x1)*i/n,y1+(y2-y1)*i/n))return false;
    return true;
  };
  const nearest=run(blockedAt);
  const api=new Function('WORLD','refreshObstacleGrid','biomeAt','lineClear',
    'nearestFreeCell','blockedAt','wearAt','riverAt','pathCache','pathCacheMeta','blockedSig','window',
    'CELL','GW','GH','let pathWearRev=0;\n'+pathSource+
    '\nreturn {find:findPath,setWearRevision(v){pathWearRev=v},pathCache};')(
      {w:800,h:800},()=>{},()=>'grass',lineClear,nearest,blockedAt,
      ()=>0,()=>false,new Map(),new Map(),'fixture',{},CELL,Math.ceil(800/CELL),Math.ceil(800/CELL));
  return {...api,lineClear,blockedAt};
}
function assertClearRoute(label,fixture,path,sx,sy,tx,ty) {
  if(!path.length)throw new Error(label+': A* returned no route');
  let x=sx,y=sy;
  for(const point of path){
    if(!fixture.lineClear(x,y,point.x,point.y))
      throw new Error(label+': smoothed route crosses a blocked cell');
    x=point.x;y=point.y;
  }
  if(Math.hypot(x-tx,y-ty)>1)
    throw new Error(label+': route did not finish at the requested walkable target');
}

diagnosticFixture='narrow-corridor'; diagnosticPositions={start:{x:100,y:420},target:{x:700,y:420},wallCellX:9,openingCellY:4};
// A full-height wall with one narrow opening must route through the opening.
const wall=new Set();
for(let cy=0;cy<Math.ceil(800/CELL);cy++)if(cy!==4)wall.add('9,'+cy);
const corridor=pathFixture(wall);
const corridorPath=corridor.find(100,420,700,420);
assertClearRoute('narrow corridor',corridor,corridorPath,100,420,700,420);
if(!corridorPath.some(p=>Math.floor(p.y/CELL)===4))
  throw new Error('narrow corridor: route did not use the only opening');
checks++;

diagnosticFixture='water-crossing'; diagnosticPositions={start:{x:100,y:420},target:{x:700,y:420},pondCells:{xMin:7,xMax:11,yMin:7,yMax:13}};
// Pond/water cells are impassable; A* must take a clear shore-side route.
const pondCells=new Set();
for(let cy=7;cy<=13;cy++)for(let cx=7;cx<=11;cx++)
  if(((cx-9)/2)**2+((cy-10)/3)**2<=1)pondCells.add(cx+','+cy);
const shore=pathFixture(pondCells);
const shorePath=shore.find(100,420,700,420);
assertClearRoute('water crossing',shore,shorePath,100,420,700,420);
if(!shorePath.some(p=>Math.floor(p.y/CELL)<7||Math.floor(p.y/CELL)>13))
  throw new Error('water crossing: route did not skirt the blocked water');
checks++;

diagnosticFixture='path-wear-cache-revision'; diagnosticPositions={start:{x:100,y:420},target:{x:700,y:420},initialRevision:0,changedRevision:1};
// A route cached under one road-cost revision must not be reused after
// path wear crosses a road-tier boundary. Same obstacles, same endpoints,
// changed movement costs: a fresh A* cache entry is required.
const wearRevisionFixture=pathFixture(wall);
wearRevisionFixture.find(100,420,700,420);
const initialWearCacheSize=wearRevisionFixture.pathCache.size;
wearRevisionFixture.find(100,420,700,420);
const sameRevisionCacheSize=wearRevisionFixture.pathCache.size;
wearRevisionFixture.setWearRevision(1);
wearRevisionFixture.find(100,420,700,420);
const changedRevisionCacheSize=wearRevisionFixture.pathCache.size;
if(initialWearCacheSize!==1||sameRevisionCacheSize!==1||changedRevisionCacheSize!==2){
 throw new Error('Path-wear revision did not isolate cached route costs: '+JSON.stringify({
  initialWearCacheSize,sameRevisionCacheSize,changedRevisionCacheSize}));
}
checks++;

diagnosticFixture='hut-doorway'; diagnosticPositions={start:{x:9.5*CELL,y:14.5*CELL},target:{x:9.5*CELL,y:9.5*CELL},doorwayCell:{cx:9,cy:11}};
// A hut footprint with a south doorway must remain reachable through that
// opening rather than cutting through its walls.
const hutCells=new Set();
for(let cx=8;cx<=11;cx++){
  hutCells.add(cx+',8');
  if(cx!==9)hutCells.add(cx+',11');
}
for(const cy of [9,10]){hutCells.add('8,'+cy);hutCells.add('11,'+cy)}
const hutFixture=pathFixture(hutCells);
const hutPath=hutFixture.find(9.5*CELL,14.5*CELL,9.5*CELL,9.5*CELL);
if(!hutPath.length)throw new Error('hut doorway: interior target was not reachable');
let hx=9.5*CELL,hy=14.5*CELL,passesDoor=false;
for(const point of hutPath){
  if(!hutFixture.lineClear(hx,hy,point.x,point.y))
    throw new Error('hut doorway: route crossed a wall');
  // The smoothed path may skip the doorway cell as a waypoint. Verify the
  // actual segment crosses the wall's doorway column at its centreline.
  if((hy-12*CELL)*(point.y-12*CELL)<=0&&hy!==point.y){
    const u=(12*CELL-hy)/(point.y-hy),crossX=hx+(point.x-hx)*u;
    if(Math.floor(crossX/CELL)===9)passesDoor=true;
  }
  hx=point.x;hy=point.y;
}
if(!passesDoor)
  throw new Error('hut doorway: route did not pass through the south entrance');
checks++;

diagnosticFixture='sealed-destination'; diagnosticPositions={start:{x:100,y:420},target:{x:700,y:420},onlyOpenCell:{cx:2,cy:10}};
// If the destination has no free cell within the bounded search radius,
// A* must fail closed rather than return a path into the blocked region.
const sealed=new Set();
for(let cy=0;cy<Math.ceil(800/CELL);cy++)for(let cx=0;cx<Math.ceil(800/CELL);cx++)
  if(!(cx===2&&cy===10))sealed.add(cx+','+cy);
const sealedFixture=pathFixture(sealed);
if(sealedFixture.find(100,420,700,420).length!==0)
  throw new Error('sealed destination: A* returned a route into an enclosed region');
checks++;

diagnosticFixture='stuck-recovery'; diagnosticPositions={person:{x:100,y:100},target:{x:500,y:500},totalGameMins:60,retryUntil:90};
// The 60-minute stuck-recovery branch must canonicalize an empty A* route
// before movement continues into the next path-exhaustion/replan branch.
const walkSource=extract('walkTo','refreshTabs');
let stuckRepathCalls=0;
const stuckPerson={x:100,y:100,dead:false,hp:100,
 path:[{x:120,y:100}],pathTarget:{x:500,y:500},pathAt:0,
 lastPos:{x:100,y:100},lastPosAt:0,pathProgressSinceCheck:0,pathBlockedUntil:0};
const walkTo=new Function('WORLD','atApproach','lineClear','totalGameMins',
 'findPath','stageSpeed','encumbered','carryWeight','carryCapacity','wearAt',
 'riverAt','biomeAt','obstacleCollision','depositWear',
 walkSource+String.fromCharCode(10)+'return walkTo;')(
 {w:800,h:800},()=>false,()=>true,60,
 ()=>{stuckRepathCalls++;return[];},()=>1,()=>false,()=>0,()=>10,()=>0,
 ()=>false,()=>'grass',()=>{},()=>{});
const stuckResult=walkTo(stuckPerson,{x:500,y:500},1);
if(stuckResult||stuckPerson.path!==null||stuckRepathCalls!==1||stuckPerson.pathBlockedUntil!==90)
 throw new Error('stuck recovery was not normalized and bounded: '+JSON.stringify({stuckResult,path:stuckPerson.path,stuckRepathCalls,pathBlockedUntil:stuckPerson.pathBlockedUntil}));
walkTo(stuckPerson,{x:500,y:500},1);
if(stuckRepathCalls!==1)throw new Error('failed route repeated repath inside retry window');
checks++;
function makeWalkHarness(now,findPathImpl,atApproachImpl,lineClearImpl,collisionImpl){
 const clock={value:now};
 const run=new Function('WORLD','atApproach','lineClear','findPath','stageSpeed','encumbered','carryWeight','carryCapacity','wearAt','riverAt','biomeAt','obstacleCollision','depositWear','clock',
  'let totalGameMins=clock.value;'+walkSource+';return {walkTo,setTime(v){totalGameMins=v;clock.value=v}};');
 return run({w:800,h:800},atApproachImpl,lineClearImpl,findPathImpl,()=>1,()=>false,()=>0,()=>100,()=>0,()=>false,()=>'grass',collisionImpl||(()=>{}),()=>{},clock);
}
diagnosticFixture='movement-progress-monotonicity'; diagnosticPositions={start:{x:100,y:100},target:{x:500,y:100},iterations:8};
const clearLine=()=>true,clearArrival=(p,tp)=>Math.hypot(p.x-tp.x,p.y-tp.y)<=30;
const osc=makeWalkHarness(0,(x,y,tx,ty)=>[{x:tx,y:ty}],clearArrival,clearLine);
const mover={x:100,y:100,dead:false,hp:10,path:null,pathTarget:null,pathAt:0,lastPos:null,lastPosAt:0,pathProgressSinceCheck:0,pathBlockedUntil:0,inventory:{},equipped:{}};
let previousDistance=400,previousX=100;
for(let i=0;i<8;i++){
 osc.walkTo(mover,{x:500,y:100},1);
 const distance=Math.hypot(500-mover.x,100-mover.y);
 if(distance>previousDistance+0.01||mover.x<previousX-0.01)throw new Error('movement oscillated or reversed away from target');
 previousDistance=distance;previousX=mover.x;
}
if(mover.x<=100)throw new Error('clear route made no forward progress');
checks++;
diagnosticFixture='obstructed-target-not-complete'; diagnosticPositions={person:{x:185,y:100},target:{x:200,y:100}};
const blocked=makeWalkHarness(0,()=>[],(p,tp)=>Math.hypot(p.x-tp.x,p.y-tp.y)<=30&&false,()=>false);
const blockedPerson={x:185,y:100,dead:false,hp:10,path:null,pathTarget:null,pathAt:0,lastPos:null,lastPosAt:0,pathProgressSinceCheck:0,pathBlockedUntil:0,inventory:{},equipped:{}};
if(blocked.walkTo(blockedPerson,{x:200,y:100},1)!==false)throw new Error('obstructed target was reported complete from proximity alone');
checks++;
diagnosticFixture='separation-displacement-not-progress'; diagnosticPositions={person:{x:140,y:100},previousPosition:{x:100,y:100},target:{x:500,y:100},time:60};
let separationRepaths=0;
const separated=makeWalkHarness(60,()=>{separationRepaths++;return[];},(p,tp)=>Math.hypot(p.x-tp.x,p.y-tp.y)<=30,clearLine);
const separatedPerson={x:140,y:100,dead:false,hp:10,path:[{x:500,y:100}],pathTarget:{x:500,y:100},pathAt:0,lastPos:{x:100,y:100},lastPosAt:0,pathProgressSinceCheck:0,pathBlockedUntil:0,inventory:{},equipped:{}};
if(separated.walkTo(separatedPerson,{x:500,y:100},1)!==false||separationRepaths!==1||separatedPerson.pathBlockedUntil!==90)throw new Error('separation displacement falsely counted as navigation progress');
checks++;
diagnosticFixture='negligible-progress-retry-window'; diagnosticPositions={person:{x:100,y:100},target:{x:500,y:100},priorProgress:5.9,time:60};
let negligibleRepaths=0;
const negligible=makeWalkHarness(60,()=>{negligibleRepaths++;return[];},()=>false,clearLine);
const negligiblePerson={x:100,y:100,dead:false,hp:10,path:[{x:500,y:100}],pathTarget:{x:500,y:100},pathAt:0,lastPos:{x:100,y:100},lastPosAt:0,pathProgressSinceCheck:5.9,pathBlockedUntil:0,inventory:{},equipped:{}};
negligible.walkTo(negligiblePerson,{x:500,y:100},1);negligible.walkTo(negligiblePerson,{x:500,y:100},1);
if(negligibleRepaths!==1)throw new Error('negligible-progress route repathed repeatedly inside retry window');
checks++;
console.log('MOVEMENT PATH ENDPOINT PASS: '+checks+' checks; blocked endpoints, direct routes, narrow corridors, water avoidance, hut doorway, sealed-region failure, no oscillation, no separation-push false progress, no obstructed completion and no negligible-progress repath cycle.');
mkdirSync('full-world-reports',{recursive:true});
writeFileSync(reportPath,JSON.stringify({
  test:'movement-pathfinding',seed:'deterministic-fixture-suite',
  passed:true,checksCompleted:checks,movementChecksCompleted:checks,movementChecksRequired:14,fixture:'all',movementCrossings,lineClearDifferential,
  positions:'Movement crossings and randomized generated-world segment inputs are recorded in this report.',
  assertions:{expected:'all movement/path invariants pass and optimized lineClear exactly matches reference sampler',actual:checks+' checks passed; '+(lineClearDifferential?.segments||0)+' differential segments; '+(lineClearDifferential?.diffs||0)+' differences'},
  failure:null
},null,2));
} catch(error) {
  mkdirSync('full-world-reports',{recursive:true});
  const message=String(error && error.message || error);
  const report={
    test:'movement-pathfinding',seed:'deterministic-fixture-suite',
    passed:false,checksCompleted:checks,movementChecksCompleted:checks,movementChecksRequired:14,fixture:diagnosticFixture,
    positions:diagnosticPositions,movementCrossings,lineClearDifferential,
    assertion:{name:message,expected:'the active movement/path invariant passes',actual:message},
    stack:String(error && error.stack || '')
  };
  writeFileSync(reportPath,JSON.stringify(report,null,2));
  console.error('MOVEMENT PATH ENDPOINT FAILURE REPORT: '+JSON.stringify(report));
  process.exitCode=1;
}
