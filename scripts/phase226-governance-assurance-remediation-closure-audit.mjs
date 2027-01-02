#!/usr/bin/env node
/**
 * Phase226 — Governance Assurance Findings, Remediation Tracking and Closure Audit
 * Read-only evaluator. No repository, runtime, or production state is mutated.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iso = v => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const digest = v => typeof v === 'string' && /^[a-f0-9]{40,64}$/i.test(v);
const arr = v => Array.isArray(v) ? v : [];
const read = p => {
  const full = path.resolve(ROOT, p);
  if (!full.startsWith(ROOT + path.sep)) throw new Error('INPUT_PATH_OUTSIDE_REPOSITORY');
  return JSON.parse(fs.readFileSync(full, 'utf8'));
};
function register(x, name, errors) {
  if (!x || x.schemaVersion !== 1 || x.missingCount !== 0 || x.mutated !== false) errors.push(name + ':REGISTER_INTEGRITY_INVALID');
}
export function evaluate({ findings, remediation, retests, policy, now = new Date().toISOString() }) {
  const errors = [];
  for (const [n, x] of Object.entries({ findings, remediation, retests, policy })) register(x, n, errors);
  if (!iso(now)) errors.push('NOW_INVALID');
  const policies = policy && policy.rules && typeof policy.rules === 'object' ? policy.rules : {};
  const remByFinding = new Map();
  for (const r of arr(remediation?.items)) {
    if (!r.findingId) { errors.push('REMEDIATION_FINDING_ID_MISSING'); continue; }
    if (remByFinding.has(r.findingId)) errors.push('DUPLICATE_REMEDIATION:' + r.findingId);
    remByFinding.set(r.findingId, r);
  }
  const retestByFinding = new Map();
  for (const t of arr(retests?.items)) {
    if (!t.findingId) { errors.push('RETEST_FINDING_ID_MISSING'); continue; }
    const list = retestByFinding.get(t.findingId) || [];
    list.push(t); retestByFinding.set(t.findingId, list);
  }
  const outcomes = [];
  const seen = new Set();
  const nowMs = Date.parse(now);
  for (const f of arr(findings?.items)) {
    const id = f.findingId;
    const local = [];
    if (!id || seen.has(id)) local.push('FINDING_ID_MISSING_OR_DUPLICATE');
    seen.add(id);
    if (!['LOW','MEDIUM','HIGH','CRITICAL'].includes(f.severity)) local.push('SEVERITY_INVALID');
    if (!f.sourceRequirementId || !f.sourceCoverageId || !digest(f.sourceEvidenceDigest)) local.push('SOURCE_ASSURANCE_EVIDENCE_INVALID');
    if (!iso(f.identifiedAt)) local.push('IDENTIFIED_AT_INVALID');
    const rule = policies[f.severity] || {};
    const r = remByFinding.get(id);
    if (!r) local.push('REMEDIATION_RECORD_MISSING');
    else {
      if (!r.ownerId || r.ownerId === f.ownerId) local.push('REMEDIATION_OWNER_NOT_INDEPENDENT');
      if (!iso(r.dueAt)) local.push('REMEDIATION_DUE_DATE_INVALID');
      if (!r.action || !r.actionRef || !digest(r.actionDigest)) local.push('REMEDIATION_PLAN_EVIDENCE_INVALID');
      if (!r.status || !['OPEN','IN_PROGRESS','IMPLEMENTED','CANCELLED'].includes(r.status)) local.push('REMEDIATION_STATUS_INVALID');
      if (iso(r.dueAt) && Date.parse(r.dueAt) < nowMs && !['IMPLEMENTED','CANCELLED'].includes(r.status)) local.push('REMEDIATION_OVERDUE');
      if (rule.maxRemediationDays && iso(f.identifiedAt) && iso(r.dueAt)) {
        const days = (Date.parse(r.dueAt) - Date.parse(f.identifiedAt)) / 86400000;
        if (days < 0 || days > rule.maxRemediationDays) local.push('REMEDIATION_DEADLINE_OUTSIDE_POLICY');
      }
    }
    const ts = retestByFinding.get(id) || [];
    const validRetests = ts.filter(t => t.result === 'PASS' && t.reviewerId && t.reviewerId !== (r?.ownerId || '') &&
      t.reviewerId !== f.ownerId && t.testRef && digest(t.testDigest) && iso(t.testedAt) &&
      t.correctiveActionRef === r?.actionRef && t.correctiveActionDigest === r?.actionDigest);
    if (r?.status === 'IMPLEMENTED' && validRetests.length === 0) local.push('INDEPENDENT_RETEST_PASS_MISSING');
    if (f.status === 'CLOSED') {
      if (r?.status !== 'IMPLEMENTED') local.push('CLOSURE_BEFORE_IMPLEMENTATION');
      if (validRetests.length === 0) local.push('PREMATURE_CLOSURE_NO_INDEPENDENT_RETEST');
      if (!f.closureRef || !digest(f.closureDigest) || !iso(f.closedAt)) local.push('CLOSURE_EVIDENCE_INVALID');
      if (validRetests.length && iso(f.closedAt) && Date.parse(validRetests[0].testedAt) > Date.parse(f.closedAt)) local.push('CLOSED_BEFORE_RETEST');
    } else if (!['OPEN','IN_PROGRESS','CLOSED','ACCEPTED_RISK'].includes(f.status)) local.push('FINDING_STATUS_INVALID');
    if (f.status === 'ACCEPTED_RISK') {
      if (!f.riskApprovalRef || !digest(f.riskApprovalDigest) || !iso(f.riskAcceptanceExpiresAt) ||
          Date.parse(f.riskAcceptanceExpiresAt) <= nowMs) local.push('RISK_ACCEPTANCE_INVALID_OR_EXPIRED');
    }
    outcomes.push({ findingId: id || null, status: local.length ? 'BLOCKED' : 'PASS', issues: local });
  }
  for (const id of remByFinding.keys()) if (!seen.has(id)) errors.push('ORPHAN_REMEDIATION:' + id);
  for (const id of retestByFinding.keys()) if (!seen.has(id)) errors.push('ORPHAN_RETEST:' + id);
  const blocked = outcomes.filter(x => x.status === 'BLOCKED').length;
  return {
    phase: 226,
    decision: errors.length || blocked ? 'GOVERNANCE_ASSURANCE_REMEDIATION_CLOSURE_BLOCKED' : 'GOVERNANCE_ASSURANCE_REMEDIATION_CLOSURE_VERIFIED',
    readOnly: true,
    mutationPerformed: false,
    findingCount: outcomes.length,
    passedCount: outcomes.length - blocked,
    blockedCount: blocked,
    registerErrors: errors,
    findings: outcomes
  };
}
function selfTest() {
  const base = {
    findings: {schemaVersion:1,missingCount:0,mutated:false,items:[{findingId:'F-1',severity:'HIGH',sourceRequirementId:'REQ-1',sourceCoverageId:'COV-1',sourceEvidenceDigest:'a'.repeat(40),identifiedAt:'2026-01-01T00:00:00Z',ownerId:'control-owner',status:'CLOSED',closureRef:'close/evidence',closureDigest:'b'.repeat(40),closedAt:'2026-01-03T00:00:00Z'}]},
    remediation: {schemaVersion:1,missingCount:0,mutated:false,items:[{findingId:'F-1',ownerId:'fix-owner',dueAt:'2026-01-02T00:00:00Z',action:'Correct control',actionRef:'fix/1',actionDigest:'c'.repeat(40),status:'IMPLEMENTED'}]},
    retests: {schemaVersion:1,missingCount:0,mutated:false,items:[{findingId:'F-1',reviewerId:'independent-reviewer',result:'PASS',testRef:'test/1',testDigest:'d'.repeat(40),testedAt:'2026-01-02T00:00:00Z',correctiveActionRef:'fix/1',correctiveActionDigest:'c'.repeat(40)}]},
    policy: {schemaVersion:1,missingCount:0,mutated:false,rules:{HIGH:{maxRemediationDays:30}}},
    now:'2026-01-04T00:00:00Z'
  };
  const good = evaluate(base);
  if (good.decision !== 'GOVERNANCE_ASSURANCE_REMEDIATION_CLOSURE_VERIFIED') throw new Error('SELF_TEST_VALID_CASE_FAILED');
  const negatives = [];
  const check = (name, mutate, expected) => {
    const x = structuredClone(base); mutate(x);
    const out = evaluate(x);
    const all = [...out.registerErrors, ...out.findings.flatMap(f => f.issues)];
    if (!all.some(s => s.includes(expected))) throw new Error('SELF_TEST_NEGATIVE_NOT_BLOCKED:' + name);
    negatives.push({name,blocked:true,expected});
  };
  check('missing-owner',x=>{x.remediation.items[0].ownerId='control-owner'},'REMEDIATION_OWNER_NOT_INDEPENDENT');
  check('missing-retest',x=>{x.retests.items=[]},'INDEPENDENT_RETEST_PASS_MISSING');
  check('premature-close',x=>{x.remediation.items[0].status='OPEN'},'CLOSURE_BEFORE_IMPLEMENTATION');
  check('overdue-remediation',x=>{x.remediation.items[0].dueAt='2026-01-01T00:00:00Z';x.remediation.items[0].status='IN_PROGRESS'},'REMEDIATION_OVERDUE');
  check('bad-source-digest',x=>{x.findings.items[0].sourceEvidenceDigest='bad'},'SOURCE_ASSURANCE_EVIDENCE_INVALID');
  return {phase:226,decision:'SELF_TEST_PASS',validCase:'PASS',negativeCases:negatives};
}
if (process.argv.includes('--self-test')) {
  process.stdout.write(JSON.stringify(selfTest(),null,2)+'\n');
} else if (process.argv.includes('--check')) {
  const arg = name => { const i=process.argv.indexOf('--'+name); return i<0?null:process.argv[i+1]; };
  const names=['findings','remediation','retests','policy'];
  const input={}; for (const n of names) { const p=arg(n); if (!p) throw new Error('MISSING_ARGUMENT:--'+n); input[n]=read(p); }
  const result=evaluate({...input,now:arg('now')||new Date().toISOString()});
  const out=arg('out');
  if (out) { const full=path.resolve(ROOT,out); if(!full.startsWith(ROOT+path.sep)) throw new Error('OUTPUT_PATH_OUTSIDE_REPOSITORY'); fs.writeFileSync(full,JSON.stringify(result,null,2)+'\n'); }
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
} else {
  process.stdout.write('Usage: node scripts/phase226-governance-assurance-remediation-closure-audit.mjs --self-test | --check --findings FILE --remediation FILE --retests FILE --policy FILE [--now ISO] [--out FILE]\n');
}
