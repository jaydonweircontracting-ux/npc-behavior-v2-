#!/usr/bin/env node
// Frame-by-frame render-only movement diagnostic. Authoritative positions are
// advanced in deterministic 225px quanta while the simulation clock is paused.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

let html=readFileSync('index.html','utf8');
const captureAnchor="window.__renderSmoothnessPrepare=(speed=1)=>{";
const captureHook="window.__renderSmoothnessCapture=cb=>{const original=draw;draw=function(){const out=original.apply(this,arguments);if(window.__renderSmoothnessAfterDraw)window.__renderSmoothnessAfterDraw();return out};window.__renderSmoothnessAfterDraw=cb};\\n";
if(!html.includes(captureAnchor))throw new Error('render capture anchor missing');
html=html.replace(captureAnchor,captureHook+captureAnchor);
const server=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html)});
await new Promise(resolve=>server.listen(4174,'127.0.0.1',resolve));
let browser;
const report={test:'render-smoothness',durationSeconds:10,quantumPixels:225,results:[],passed:true};
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 for(const speed of [1,2,4]){
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:4174/',{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>typeof window.__renderSmoothnessPrepare==='function'&&typeof window.__renderSmoothnessSnapshot==='function',null,{timeout:30000});
  const count=await page.evaluate(speed=>window.__renderSmoothnessPrepare(speed),speed);
  const sample=await page.evaluate(async({speed,durationMs,count})=>{
   const interval=1000*225/(67.5*speed);
   const frames=[],offsets=[],cameraOffsets=[],reversalsById={};
   let previous=null,last=performance.now();
   window.__renderSmoothnessCapture(()=>{
    const now=performance.now(),snap=window.__renderSmoothnessSnapshot(),dt=Math.max(0,now-last)/1000;last=now;
    if(previous){
     const before=new Map(previous.people.map(p=>[p.id,p]));
     for(const p of snap.people){const q=before.get(p.id);if(!q||!Number.isFinite(q.rx)||!Number.isFinite(p.rx))continue;
      const dx=p.rx-q.rx,dy=p.ry-q.ry,delta=Math.hypot(dx,dy),expected=67.5*speed*dt;
      const prior=reversalsById[p.id];
      if(prior&&delta>0.01&&prior.dx*dx+prior.dy*dy< -0.001)prior.count++;
      reversalsById[p.id]={dx:delta>0.001?dx:prior?.dx||0,dy:delta>0.001?dy:prior?.dy||0,count:prior?.count||0};
      const offset=Math.hypot(p.x-p.rx,p.y-p.ry),ratio=expected>0?delta/expected:0;
      frames.push({id:p.id,dt,delta,dx,dy,expected,ratio,offset,snap:delta>expected*1.75+0.25});
      offsets.push(offset);
     }
     if(snap.follow&&Number.isFinite(snap.follow.rx))cameraOffsets.push(Math.hypot(snap.camera.x-snap.follow.rx,snap.camera.y-snap.follow.ry));
    }
    previous=snap;
   });
   const timer=setInterval(()=>{for(const p of window.__npc().people)p.x+=225},interval);
   await new Promise(resolve=>setTimeout(resolve,durationMs));
   clearInterval(timer);
   const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0;
   const deltas=frames.map(f=>f.delta),snaps=frames.filter(f=>f.snap);
   const founders=[...new Set(frames.map(f=>f.id))].map(id=>{
    const fs=frames.filter(f=>f.id===id);return{id,frames:fs.length,maxDelta:Math.max(0,...fs.map(f=>f.delta)),meanDelta:mean(fs.map(f=>f.delta)),maxAuthoritativeDisplayOffset:Math.max(0,...fs.map(f=>f.offset)),meanAuthoritativeDisplayOffset:mean(fs.map(f=>f.offset)),snaps:fs.filter(f=>f.snap).length,reversals:reversalsById[id]?.count||0};
   });
   return{speed,durationSeconds:durationMs/1000,founderCount:count,frames:frames.length,
    displayDeltaPx:{max:Math.max(0,...deltas),mean:mean(deltas),maxExpectedSpeedRatio:Math.max(0,...frames.map(f=>f.ratio))},snaps:snaps.length,
    directionReversals:Object.values(reversalsById).reduce((s,v)=>s+v.count,0),
    authoritativeDisplayOffsetPx:{max:Math.max(0,...offsets),mean:mean(offsets)},
    cameraToFollowDisplayOffsetPx:{max:Math.max(0,...cameraOffsets),mean:mean(cameraOffsets)},
    founders};
  },{speed,durationMs:10000});
  report.results.push(sample);
  if(errors.length)report.browserErrors=errors;
  await page.close();
 }
 report.passed=report.results.every(r=>r.snaps===0&&r.directionReversals===0&&r.displayDeltaPx.maxExpectedSpeedRatio<=1.75);
 mkdirSync('full-world-reports',{recursive:true});
 writeFileSync('full-world-reports/render-smoothness.json',JSON.stringify(report,null,2));
 console.log('RENDER SMOOTHNESS DIAGNOSTIC: '+JSON.stringify(report));
 if(process.argv.includes('--enforce')&&!report.passed)process.exitCode=1;
 if(report.browserErrors?.length)process.exitCode=1;
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve))}
