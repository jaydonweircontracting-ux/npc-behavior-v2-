#!/usr/bin/env node
// Headless browser test: run the runtime's generated-world audit and actual
// NPC movement functions against multiple deterministic generated worlds.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const html = readFileSync('index.html');
const server = createServer((req,res) => {
  res.writeHead(200, {'content-type':'text/html; charset=utf-8'});
  res.end(html);
});
await new Promise(resolve => server.listen(4173,'127.0.0.1',resolve));
let browser;
try {
  browser = await chromium.launch({headless:true,args:['--no-sandbox']});
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(String(error)));
  await page.goto('http://127.0.0.1:4173/', {waitUntil:'load',timeout:60000});
  await page.waitForFunction(() => typeof window.__townWorldAudit === 'function', null, {timeout:30000});
  const report = await page.evaluate(() => window.__townWorldAudit([1,42,73421,20261228,0xdecafbad]));
  console.log('GENERATED WORLD MOVEMENT AUDIT:');
  console.log(JSON.stringify(report && report.results ? report.results.map(r=>({seed:r.seed,pass:r.pass,movement:r.movement,crossing:r.crossing,riverBankValid:r.riverBankValid,riverBankDistance:r.riverBankDistance,waterHomeValid:r.waterHomeValid})) : report,null,2));
  if (pageErrors.length) {
    console.error('BROWSER RUNTIME ERRORS:', JSON.stringify(pageErrors));
    process.exitCode = 1;
  }
  if (!report || !report.pass) {
    console.error('GENERATED WORLD MOVEMENT AUDIT FAILED');
    process.exitCode = 1;
  } else {
    const moved = report.results.reduce((n,r)=>n+r.movement.steps,0);
    const crossed = report.results.reduce((n,r)=>n+(r.crossing.overlaps===0?1:0),0);
    console.log('GENERATED WORLD MOVEMENT PASS: '+report.results.length+
      ' seeds; '+moved+' travel quanta; dynamic obstacle replan, 60-minute stuck recovery, task arrival, obstacle removal and crossing paths verified in '+crossed+' worlds.');
  }
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
