#!/usr/bin/env node
// Differential proof for the blockedAt uniform-clear early exit.
// Compare the optimized runtime helper with the same exact implementation
// with only the early exit removed, across seeded terrain/obstacle worlds.
import { readFileSync } from 'node:fs';

const source=readFileSync('index.html','utf8');
const helperStart=source.indexOf('function lineCellUniformlyClear(');
const helperEnd=source.indexOf('\nfunction lineClear(',helperStart);
const blockedStart=source.indexOf('function blockedAt(');
const blockedEnd=source.indexOf('\nwindow.__biomeAt',blockedStart);
if(helperStart<0||helperEnd<0||blockedStart<0||blockedEnd<0)
 throw new Error('Could not extract production uniform-clear and blockedAt helpers');
const helperSource=source.slice(helperStart,helperEnd);
const blockedSource=source.slice(blockedStart,blockedEnd);
// BUILD #0767: blockedAt inlines the uniform-clear stamp hit; a stamp
// miss still calls the helper. Removing both lines gives the legacy
// exact-tests-only reference. Stamp hits bypass the tracked helper, so
// uniformClearSkips now counts first-visit clear cells, not every query.
const fastMarker='if(uniformClearStamp[cell]===obstacleGridGeneration){if(uniformClearValue[cell]===1)return false}\n else if(lineCellUniformlyClear(cx,cy))return false;';
if(!blockedSource.includes(fastMarker))
 throw new Error('Production blockedAt uniform-clear early exit is missing');
const legacySource=blockedSource.replace(fastMarker,'');
if(legacySource===blockedSource)throw new Error('Could not build legacy blockedAt reference');

const W=3200,H=3200,CELL=32,GW=W/CELL,GH=H/CELL,PER_WORLD=50000;
let total=0,mismatches=0,uniformClearSkips=0,terrainBlocked=0,obstacleCount=0;
const firstDiffs=[];
function makeWorld(worldIndex){
 let state=(0x9e3779b9^(worldIndex*0x85ebca6b))>>>0;
 const rand=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return(state>>>0)/4294967296};
 const seed=1000+worldIndex;
 const terrainGrid=new Uint8Array(GW*GH);
 const blockedGrid=new Uint8Array(GW*GH);
 const obstacleBuckets=Array.from({length:GW*GH},()=>[]),obstacleBucketObjects=[];
 const uniformClearStamp=new Uint32Array(GW*GH),uniformClearValue=new Uint8Array(GW*GH);let obstacleGridGeneration=1;
 const pond={x:800+rand()*1600,y:800+rand()*1600,rx:55+rand()*110,ry:45+rand()*90};
 for(let cy=0;cy<GH;cy++)for(let cx=0;cx<GW;cx++){
  if(rand()<0.07){const i=cy*GW+cx;terrainGrid[i]=1;blockedGrid[i]=1;terrainBlocked++}
 }
 const obstacles=[];
 const bucket=(type,o,ox,oy,rad)=>{
  const reach=rad+30;
  const x0=Math.max(0,Math.floor((ox-reach)/CELL)),x1=Math.min(GW-1,Math.floor((ox+reach)/CELL));
  const y0=Math.max(0,Math.floor((oy-reach)/CELL)),y1=Math.min(GH-1,Math.floor((oy+reach)/CELL));
  const entryId=obstacleBucketObjects.length;obstacleBucketObjects.push({type,o,kind:type==='hut'?0:type==='furnace'?1:type==='tree'?2:3});
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++)
   if(Math.hypot(cx*CELL+20-ox,cy*CELL+20-oy)<=reach)obstacleBuckets[cy*GW+cx].push(entryId);
 };
 const stamp=(ox,oy,rad)=>{
  const x0=Math.max(0,Math.floor((ox-rad)/CELL)),x1=Math.min(GW-1,Math.floor((ox+rad)/CELL));
  const y0=Math.max(0,Math.floor((oy-rad)/CELL)),y1=Math.min(GH-1,Math.floor((oy+rad)/CELL));
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++)
   if(Math.hypot(cx*CELL+20-ox,cy*CELL+20-oy)<rad)blockedGrid[cy*GW+cx]=1;
 };
 const add=(type,o,ox,oy,rad,bucketRad=rad)=>{
  obstacles.push({type,o,ox,oy,rad});bucket(type,o,ox,oy,bucketRad);stamp(ox,oy,rad);
 };
 for(let k=0;k<180;k++){
  const x=120+rand()*(W-240),y=120+rand()*(H-240),kind=k%4;
  if(kind===0){
   const o={x,y,stage:2};add('hut',o,x,y,72,72);
   const x0=Math.max(0,Math.floor((x-70)/CELL)),x1=Math.min(GW-1,Math.floor((x+70)/CELL));
   const y0=Math.max(0,Math.floor((y-60)/CELL)),y1=Math.min(GH-1,Math.floor((y+40)/CELL));
   for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){
    const wx=cx*CELL+20,wy=cy*CELL+20;
    if(Math.abs(wx-x)<20&&wy>y+5)continue;
    if(Math.hypot((wx-x)/58,(wy-(y-10))/42)<1)blockedGrid[cy*GW+cx]=1;
   }
  }else if(kind===1){const o={x,y};add('furnace',o,x,y,34,34)}
  else if(kind===2){const o={x,y,s:0.5+rand()*2};add('tree',o,x,y,22*o.s+10,16*o.s+6)}
  else{const o={x,y,s:4+rand()*20,depleted:false};add('rock',o,x,y,o.s+10,o.s+6)}
 }
 // Pond stamping mirrors refreshObstacleGrid's conservative ellipse mask.
 const px0=Math.max(0,Math.floor((pond.x-pond.rx*1.12)/CELL));
 const px1=Math.min(GW-1,Math.floor((pond.x+pond.rx*1.12)/CELL));
 const py0=Math.max(0,Math.floor((pond.y-pond.ry*1.12)/CELL));
 const py1=Math.min(GH-1,Math.floor((pond.y+pond.ry*1.12)/CELL));
 for(let cy=py0;cy<=py1;cy++)for(let cx=px0;cx<=px1;cx++)
  if(Math.hypot((cx*CELL+20-pond.x)/pond.rx,(cy*CELL+20-pond.y)/pond.ry)<1.12)
   blockedGrid[cy*GW+cx]=1;
 const WORLD={w:W,h:H};
 const refreshObstacleGrid=()=>{};
 const makeHelper=new Function('WORLD','CELL','GW','GH','blockedGrid','obstacleBuckets','obstacleBucketObjects','pond','refreshObstacleGrid','uniformClearStamp','uniformClearValue','obstacleGridGeneration',
  helperSource+'\nreturn lineCellUniformlyClear;');
 const helper=makeHelper(WORLD,CELL,GW,GH,blockedGrid,obstacleBuckets,obstacleBucketObjects,pond,refreshObstacleGrid,uniformClearStamp,uniformClearValue,obstacleGridGeneration);
 const tracked=(cx,cy)=>{const clear=helper(cx,cy);if(clear)uniformClearSkips++;return clear};
 const makeBlocked=body=>new Function('WORLD','CELL','GW','GH','blockedGrid','terrainGrid','terrainGridSeed','seed','pond','obstacleBuckets','obstacleBucketObjects','refreshObstacleGrid','lineCellUniformlyClear','uniformClearStamp','uniformClearValue','obstacleGridGeneration',
  body+'\nreturn blockedAt;');
 const fast=makeBlocked(blockedSource)(WORLD,CELL,GW,GH,blockedGrid,terrainGrid,seed,seed,pond,obstacleBuckets,obstacleBucketObjects,refreshObstacleGrid,tracked,uniformClearStamp,uniformClearValue,obstacleGridGeneration);
 const legacy=makeBlocked(legacySource)(WORLD,CELL,GW,GH,blockedGrid,terrainGrid,seed,seed,pond,obstacleBuckets,obstacleBucketObjects,refreshObstacleGrid,tracked,uniformClearStamp,uniformClearValue,obstacleGridGeneration);
 return{fast,legacy,rand,obstacles,pond};
}
for(let worldIndex=0;worldIndex<4;worldIndex++){
 const world=makeWorld(worldIndex);
 obstacleCount+=world.obstacles.length;
 for(let i=0;i<PER_WORLD;i++){
  let x,y;
  if(i%5===0&&world.obstacles.length){
   const o=world.obstacles[Math.floor(world.rand()*world.obstacles.length)];
   x=o.ox+(world.rand()-0.5)*220;y=o.oy+(world.rand()-0.5)*220;
  }else if(i%5===1){
   x=world.pond.x+(world.rand()-0.5)*world.pond.rx*3;
   y=world.pond.y+(world.rand()-0.5)*world.pond.ry*3;
  }else if(i%97===0){
   x=[-1,0,W-0.001,W,W+1][Math.floor(world.rand()*5)];
   y=[-1,0,H-0.001,H,H+1][Math.floor(world.rand()*5)];
  }else{x=world.rand()*W;y=world.rand()*H}
  const expected=world.legacy(x,y),actual=world.fast(x,y);
  total++;
  if(expected!==actual){
   mismatches++;
   if(firstDiffs.length<12)firstDiffs.push({world:worldIndex,x,y,expected,actual});
  }
 }
}
const report={test:'blockedAt-uniform-clear-differential',worlds:4,queries:total,
 obstacleCount,terrainBlockedCells:terrainBlocked,uniformClearSkips,mismatches,firstDiffs};
console.log('BLOCKED_AT_UNIFORM_CLEAR_DIFFERENTIAL '+JSON.stringify(report));
if(total!==200000||mismatches!==0||uniformClearSkips<1000)
 throw new Error('blockedAt uniform-clear differential failed: '+JSON.stringify(report));
