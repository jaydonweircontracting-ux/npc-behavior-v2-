#!/usr/bin/env node
/**
 * Live regression gate evaluator for Muse headless runs.
 * Missing evidence is always NOT_RUN; no simulated metrics are fabricated.
 *
 *   node scripts/live-regression-gates.mjs --url https://.../ --capture-ms 5000
 *   node scripts/live-regression-gates.mjs --evidence artifacts/phase26.json --out artifacts/report.json
 */
import fs from 'node:fs/promises';
import process from 'node:process';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => {
  if (v.startsWith('--')) a.push([v.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[++i] : true]);
  return a;
}, []));
const finite = v => Number.isFinite(Number(v)) ? Number(v) : null;
const verdict = (pass, available) => !available ? 'NOT_RUN' : pass ? 'PASS' : 'FAIL';
const evidence = args.evidence ? JSON.parse(await fs.readFile(args.evidence, 'utf8')) : {};
const checks = {};
let browserCapture = null;

if (args.url) {
  try {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push({ message: error.message, stack: error.stack || null }));
    page.on('console', message => {
      if (message.type() === 'error') pageErrors.push({ message: 'console: ' + message.text(), stack: null });
    });
    await page.goto(String(args.url), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(Math.max(1000, Math.min(30000, finite(args.captureMs) ?? 5000)));
    const runtime = await page.evaluate(() => ({
      build: window.__AG_BUILD ?? null,
      conversationAnalysis: typeof window.__conversationAnalysis === 'function' ? window.__conversationAnalysis() : null,
      transcriptCheck: typeof window.__transcriptCheck === 'function' ? window.__transcriptCheck() : null,
      birthsByPath: typeof window.__birthsByPathSnapshot === 'function' ? window.__birthsByPathSnapshot() : null,
      populationGate: typeof window.__populationGateSnapshot === 'function' ? window.__populationGateSnapshot() : null,
      goapFoodTickType: typeof window.__survivalAudit?.().goapFoodTick,
      probeResult: window.__probeResult ?? null
    }));
    browserCapture = { url: String(args.url), pageErrors, runtime };
    await browser.close();
  } catch (error) {
    browserCapture = { url: String(args.url), captureError: String(error?.stack || error), pageErrors: null, runtime: null };
  }
}

const pageErrors = browserCapture?.pageErrors ?? evidence.pageErrors;
const pageErrorsAvailable = Array.isArray(pageErrors);
checks.pageErrors = {
  verdict: verdict(pageErrorsAvailable && pageErrors.length === 0, pageErrorsAvailable),
  count: pageErrorsAvailable ? pageErrors.length : null,
  examples: pageErrorsAvailable ? pageErrors.slice(0, 10) : [],
  source: browserCapture ? 'fresh-browser-capture' : evidence.pageErrors ? 'evidence-bundle' : 'none'
};

const runGate = name => {
  const run = evidence.runs?.[name];
  if (!run || typeof run !== 'object') return { verdict: 'NOT_RUN', reason: 'Missing run artifact' };
  const births = finite(run.births), conceptions = finite(run.conceptions);
  const alive = finite(run.alive), deaths = finite(run.deaths);
  const hasAll = [births, conceptions, alive, deaths].every(v => v !== null) && typeof run.exact === 'boolean';
  const minBirths = finite(evidence.acceptance?.minimumBirths) ?? 1;
  const minConceptions = finite(evidence.acceptance?.minimumConceptions) ?? 1;
  const pass = hasAll && run.exact && births >= minBirths && conceptions >= minConceptions;
  return {
    verdict: verdict(pass, hasAll), births, conceptions, alive, deaths, exact: run.exact ?? null,
    conceptionSuccessRate: conceptions > 0 ? Number((births / conceptions).toFixed(4)) : null,
    source: run.source || 'evidence-bundle'
  };
};
checks.reproduction = { plus10: runGate('plus10'), plus100: runGate('plus100') };

const dialogueGate = mode => {
  const d = evidence.dialogue?.[mode];
  if (!d || typeof d !== 'object') return { verdict: 'NOT_RUN', reason: 'Missing transcript aggregate' };
  const pct = finite(d.uniqueLinePct), total = finite(d.totalLines);
  const t = d.transcriptChecks || {};
  const directionFailures = finite(t.directionFailures) ?? finite(d.directionFailures);
  const hasEvidence = pct !== null && total !== null && total > 0;
  const checksAvailable = ['sameSpeakerConsecutive', 'duplicateConsecutive', 'emptyLines', 'directionFailures']
    .every(key => finite(t[key]) !== null);
  const pass = hasEvidence && checksAvailable && pct >= (finite(evidence.acceptance?.minimumUniqueLinePct) ?? 50) &&
    finite(t.sameSpeakerConsecutive) === 0 && finite(t.duplicateConsecutive) === 0 &&
    finite(t.emptyLines) === 0 && finite(t.directionFailures) === 0;
  return {
    verdict: verdict(pass, hasEvidence && checksAvailable), uniqueLinePct: pct, totalLines: total,
    directionFailures: directionFailures ?? null, transcriptChecksAvailable: checksAvailable, repeatedLinePct: finite(d.repeatedLinePct),
    topRepeatedLines: Array.isArray(d.mostRepeatedLines) ? d.mostRepeatedLines.slice(0, 8) : (d.topRepeatedLines || []).slice(0, 8),
    source: d.source || 'evidence-bundle'
  };
};
checks.dialogue = { realtime: dialogueGate('realtime'), skip: dialogueGate('skip') };

const a = evidence.determinism?.runA, b = evidence.determinism?.runB;
const hashA = a?.hash == null ? null : String(a.hash), hashB = b?.hash == null ? null : String(b.hash);
const peopleDiff = finite(evidence.determinism?.peopleDiff), fieldDiff = finite(evidence.determinism?.fieldDiff);
const determinismAvailable = !!a && !!b && hashA !== null && hashB !== null && peopleDiff !== null && fieldDiff !== null;
checks.determinism = {
  verdict: verdict(determinismAvailable && hashA === hashB && peopleDiff === 0 && fieldDiff === 0, determinismAvailable),
  runs: determinismAvailable ? 2 : 0, hashEqual: determinismAvailable ? hashA === hashB : null,
  hashA, hashB, peopleDiff, fieldDiff,
  differingPeopleFields: evidence.determinism?.differingPeopleFields || null,
  differingTopLevelFields: evidence.determinism?.differingTopLevelFields || null
};

const states = [checks.pageErrors.verdict, checks.reproduction.plus10.verdict,
  checks.reproduction.plus100.verdict, checks.dialogue.realtime.verdict,
  checks.dialogue.skip.verdict, checks.determinism.verdict];
const report = {
  schemaVersion: 1, generatedAt: new Date().toISOString(),
  build: browserCapture?.runtime?.build ?? evidence.build ?? null,
  servedUrl: browserCapture?.url ?? evidence.url ?? args.url ?? null,
  overall: states.every(v => v === 'PASS') ? 'PASS' :
    states.some(v => v === 'FAIL') ? 'FAIL' : 'PARTIAL_UNVERIFIABLE',
  checks, browserCapture,
  limitations: [
    'A short URL capture checks page errors and exposed diagnostics; it does not run +10/+100-year simulations.',
    'Reproduction, skip-mode dialogue, and repeated determinism require completed Muse probe artifacts.',
    'Missing metrics or missing determinism diff counts remain NOT_RUN, never PASS.'
  ]
};
const output = JSON.stringify(report, null, 2);
if (args.out) await fs.writeFile(args.out, output + '\n');
console.log(output);
process.exitCode = report.overall === 'FAIL' ? 1 : report.overall === 'PASS' ? 0 : 2;
