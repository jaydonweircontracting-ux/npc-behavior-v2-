#!/usr/bin/env node
/**
 * Phase216 — Governance Control Failure Detection and Response Readiness Audit
 * Read-only evidence auditor. Never changes control state or production.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PASS = 'GOVERNANCE_CONTROL_FAILURE_RESPONSE_READY_READ_ONLY';
const FAIL = 'GOVERNANCE_CONTROL_FAILURE_RESPONSE_BLOCKED';
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonempty = v => typeof v === 'string' && v.trim().length > 0;
const digest = v => typeof v === 'string' && /^[a-f0-9]{64}$/i.test(v);
const iso = v => typeof v === 'string' && Number.isFinite(Date.parse(v));
const withinRepo = p => {
  const resolved = path.resolve(ROOT, p);
  return resolved === ROOT || resolved.startsWith(ROOT + path.sep);
};
function evaluate({controls, detections, response}) {
  const errors = [];
  const add = (code, detail) => errors.push({code, detail});
  if (!isObj(controls) || controls.schemaVersion !== 1 || !Array.isArray(controls.items)) add('INVALID_CONTROL_INVENTORY','Expected schemaVersion 1 and items array.');
  if (!isObj(detections) || detections.schemaVersion !== 1 || !Array.isArray(detections.items)) add('INVALID_DETECTION_REGISTER','Expected schemaVersion 1 and items array.');
  if (!isObj(response) || response.schemaVersion !== 1 || !Array.isArray(response.items)) add('INVALID_RESPONSE_REGISTER','Expected schemaVersion 1 and items array.');
  if (errors.length) return {status:FAIL, errors};
  const unique = (items, field, label) => {
    const seen = new Set();
    for (const x of items) {
      if (!isObj(x) || !nonempty(x[field]) || seen.has(x[field])) add('INVALID_OR_DUPLICATE_ID',label + ': ' + String(x?.[field]));
      else seen.add(x[field]);
    }
    return seen;
  };
  const controlIds = unique(controls.items,'controlId','control');
  const detectionIds = unique(detections.items,'detectionId','detection');
  const responseIds = unique(response.items,'responseId','response');
  const controlMap = new Map(controls.items.filter(isObj).map(x=>[x.controlId,x]));
  const detectionMap = new Map(detections.items.filter(isObj).map(x=>[x.detectionId,x]));
  const responseMap = new Map(response.items.filter(isObj).map(x=>[x.detectionId,x]));
  if (controls.items.length === 0 || detections.items.length === 0 || response.items.length === 0) add('EMPTY_EVIDENCE_SET','All three registers must contain evidence.');
  for (const c of controls.items) {
    if (!isObj(c) || !controlIds.has(c.controlId)) continue;
    if (!nonempty(c.owner) || !nonempty(c.failureMode) || !nonempty(c.severity) || !nonempty(c.detectionMethod)) add('INCOMPLETE_CONTROL_FAILURE_PROFILE',c.controlId);
    if (!Number.isFinite(c.maxDetectionMinutes) || c.maxDetectionMinutes <= 0) add('INVALID_DETECTION_SLA',c.controlId);
  }
  for (const d of detections.items) {
    if (!isObj(d) || !detectionIds.has(d.detectionId)) continue;
    const c = controlMap.get(d.controlId);
    if (!c) add('UNKNOWN_CONTROL_REFERENCE',d.detectionId);
    if (!iso(d.detectedAt) || !iso(d.failureStartedAt) || Date.parse(d.detectedAt) < Date.parse(d.failureStartedAt)) add('INVALID_DETECTION_CHRONOLOGY',d.detectionId);
    else if (c && (Date.parse(d.detectedAt)-Date.parse(d.failureStartedAt))/60000 > c.maxDetectionMinutes) add('DETECTION_SLA_BREACH',d.detectionId);
    if (d.independentlyVerified !== true || !nonempty(d.verifier) || d.verifier === c?.owner) add('DETECTION_NOT_INDEPENDENTLY_VERIFIED',d.detectionId);
    if (!digest(d.evidenceDigest)) add('INVALID_DETECTION_DIGEST',d.detectionId);
    if (d.falseNegative !== false) add('UNRESOLVED_FALSE_NEGATIVE_STATE',d.detectionId);
  }
  for (const id of detectionIds) if (!responseMap.has(id)) add('MISSING_RESPONSE_RECORD',id);
  for (const [id,r] of responseMap) {
    if (!detectionMap.has(id)) add('ORPHAN_RESPONSE_RECORD',id);
    if (!responseIds.has(r.responseId)) continue;
    if (!iso(r.acknowledgedAt) || !iso(r.containedAt) || !iso(r.recoveredAt)) add('INCOMPLETE_RESPONSE_TIMESTAMPS',id);
    else if (!(Date.parse(r.acknowledgedAt) <= Date.parse(r.containedAt) && Date.parse(r.containedAt) <= Date.parse(r.recoveredAt))) add('INVALID_RESPONSE_SEQUENCE',id);
    if (!nonempty(r.incidentOwner) || !nonempty(r.containmentAction) || !nonempty(r.recoveryEvidence)) add('INCOMPLETE_RESPONSE_EVIDENCE',id);
    if (r.independentlyReviewed !== true || !nonempty(r.reviewer) || r.reviewer === r.incidentOwner) add('RESPONSE_REVIEW_NOT_INDEPENDENT',id);
    if (!digest(r.evidenceDigest)) add('INVALID_RESPONSE_DIGEST',id);
    if (r.residualRiskAccepted !== true || !nonempty(r.residualRiskAuthority)) add('RESIDUAL_RISK_NOT_AUTHORIZED',id);
  }
  if (detections.missingCount !== 0 || response.missingCount !== 0 || controls.missingCount !== 0) add('INVENTORY_COMPLETENESS_NOT_PROVEN','All missingCount values must be numeric zero.');
  if (controls.missingCount !== 0 || detections.missingCount !== 0 || response.missingCount !== 0) { /* explicit guard; no coercion */ }
  return {status:errors.length?FAIL:PASS, errors, summary:{controls:controlIds.size,detections:detectionIds.size,responses:responseIds.size,readOnly:true}};
}
function selfTest() {
  const base = {
    controls:{schemaVersion:1,missingCount:0,items:[{controlId:'C1',owner:'owner',failureMode:'missed control',severity:'HIGH',detectionMethod:'monitor',maxDetectionMinutes:30}]},
    detections:{schemaVersion:1,missingCount:0,items:[{detectionId:'D1',controlId:'C1',failureStartedAt:'2026-01-01T00:00:00Z',detectedAt:'2026-01-01T00:10:00Z',independentlyVerified:true,verifier:'reviewer',evidenceDigest:'a'.repeat(64),falseNegative:false}]},
    response:{schemaVersion:1,missingCount:0,items:[{responseId:'R1',detectionId:'D1',acknowledgedAt:'2026-01-01T00:11:00Z',containedAt:'2026-01-01T00:20:00Z',recoveredAt:'2026-01-01T01:00:00Z',incidentOwner:'responder',containmentAction:'isolate',recoveryEvidence:'recovery proof',independentlyReviewed:true,reviewer:'auditor',evidenceDigest:'b'.repeat(64),residualRiskAccepted:true,residualRiskAuthority:'risk-owner'}]}
  };
  const cases = [
    ['valid',x=>x.status===PASS,base],
    ['late detection',x=>x.errors.some(e=>e.code==='DETECTION_SLA_BREACH'),{...base,detections:{...base.detections,items:base.detections.items.map(d=>({...d,detectedAt:'2026-01-01T01:00:00Z'}))}}],
    ['bad digest',x=>x.errors.some(e=>e.code==='INVALID_DETECTION_DIGEST'),{...base,detections:{...base.detections,items:base.detections.items.map(d=>({...d,evidenceDigest:'not-a-sha'}))}}],
    ['missing response',x=>x.errors.some(e=>e.code==='MISSING_RESPONSE_RECORD'),{...base,response:{...base.response,items:[]}}],
    ['self review',x=>x.errors.some(e=>e.code==='RESPONSE_REVIEW_NOT_INDEPENDENT'),{...base,response:{...base.response,items:base.response.items.map(r=>({...r,reviewer:r.incidentOwner}))}}],
    ['unapproved residual risk',x=>x.errors.some(e=>e.code==='RESIDUAL_RISK_NOT_AUTHORIZED'),{...base,response:{...base.response,items:base.response.items.map(r=>({...r,residualRiskAccepted:false}))}}],
    ['missing inventory',x=>x.errors.some(e=>e.code==='INVENTORY_COMPLETENESS_NOT_PROVEN'),{...base,controls:{...base.controls,missingCount:1}}]
  ];
  let failed=0;
  for (const [name,check,input] of cases) { const result=evaluate(input); const ok=check(result); if(!ok) failed++; process.stdout.write((ok?'PASS ':'FAIL ')+name+'\n'); }
  process.stdout.write(failed?'SELF_TEST_FAILED '+failed+'\n':'SELF_TEST_PASS\n');
  return failed?1:0;
}
function readJson(p) {
  if (!withinRepo(p)) throw new Error('Path escapes repository: '+p);
  return JSON.parse(fs.readFileSync(path.resolve(ROOT,p),'utf8'));
}
const args=process.argv.slice(2);
if (args.includes('--self-test')) process.exitCode=selfTest();
else {
  const value=k=>{const i=args.indexOf('--'+k);return i<0?null:args[i+1];};
  const cp=value('controls'), dp=value('detections'), rp=value('response'), out=value('out');
  if(!cp||!dp||!rp||!out){process.stderr.write('Usage: --controls <json> --detections <json> --response <json> --out <report.json>\n');process.exitCode=2;}
  else {
    try {
      const report=evaluate({controls:readJson(cp),detections:readJson(dp),response:readJson(rp)});
      if(!withinRepo(out)) throw new Error('Output path escapes repository.');
      fs.writeFileSync(path.resolve(ROOT,out),JSON.stringify(report,null,2)+'\n',{flag:'w'});
      process.stdout.write(report.status+'\n');process.exitCode=report.status===PASS?0:1;
    } catch(e) {process.stderr.write(String(e.message)+'\n');process.exitCode=2;}
  }
}
