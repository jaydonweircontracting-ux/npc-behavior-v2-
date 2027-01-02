#!/usr/bin/env node
/**
 * Phase 322 — Supplier continuity exit readiness, replacement mobilization,
 * cutover acceptance and stabilization audit.
 * Read-only deterministic evidence-register assessment. No network or writes.
 */
import fs from 'node:fs';

const arr = (v) => Array.isArray(v) ? v : [];
const str = (v) => typeof v === 'string' ? v.trim() : '';
const has = (v) => str(v).length > 0;
const date = (v) => {
  if (!has(v)) return null;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : null;
};
const isPast = (v, now) => { const n = date(v); return n !== null && n < now; };

export function evaluate(input, nowValue = Date.now()) {
  const now = typeof nowValue === 'number' ? nowValue : Date.parse(nowValue);
  const issues = [];
  const add = (code, severity, path, message) => issues.push({ code, severity, path, message });
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    add('INPUT_INVALID', 'BLOCKER', '$', 'Input must be a JSON object.');
    return report(issues);
  }
  const transition = input.transition && typeof input.transition === 'object' ? input.transition : {};
  const criteria = arr(transition.exitReadinessCriteria);
  const milestones = arr(transition.replacementMilestones);
  const cutover = transition.cutoverPlan && typeof transition.cutoverPlan === 'object' ? transition.cutoverPlan : {};
  const transfers = arr(transition.transfers);
  const validations = arr(transition.operationalValidations);
  const handoffs = arr(transition.openItemHandoffs);
  const stabilization = transition.stabilization && typeof transition.stabilization === 'object' ? transition.stabilization : {};
  const evidence = arr(input.evidence);
  const evidenceIds = new Set();
  for (const [i, e] of evidence.entries()) {
    const p = `evidence[${i}]`;
    if (!has(e?.id)) add('EVIDENCE_ID_MISSING', 'BLOCKER', p, 'Evidence record requires a stable id.');
    else if (evidenceIds.has(str(e.id))) add('EVIDENCE_ID_DUPLICATE', 'BLOCKER', p, `Duplicate evidence id: ${str(e.id)}.`);
    else evidenceIds.add(str(e.id));
    if (!has(e?.uri) && !has(e?.reference)) add('EVIDENCE_REFERENCE_MISSING', 'REVIEW', p, 'Evidence needs a retrievable uri or reference.');
    if (e?.verified !== true) add('EVIDENCE_NOT_VERIFIED', 'REVIEW', p, 'Evidence has not been marked verified.');
  }
  const linked = (id, path) => {
    if (!has(id)) { add('EVIDENCE_LINK_MISSING', 'BLOCKER', path, 'A supporting evidence id is required.'); return; }
    if (!evidenceIds.has(str(id))) add('EVIDENCE_LINK_UNRESOLVED', 'BLOCKER', path, `Evidence id ${str(id)} is not present in the evidence register.`);
  };
  if (!has(transition.id)) add('TRANSITION_ID_MISSING', 'BLOCKER', 'transition.id', 'Transition requires a stable id.');
  if (!has(transition.owner)) add('TRANSITION_OWNER_MISSING', 'BLOCKER', 'transition.owner', 'Accountable transition owner is missing.');
  if (!criteria.length) add('EXIT_CRITERIA_EMPTY', 'BLOCKER', 'transition.exitReadinessCriteria', 'No exit-readiness criteria are defined.');
  criteria.forEach((c, i) => {
    const p = `transition.exitReadinessCriteria[${i}]`;
    if (!has(c?.description)) add('EXIT_CRITERION_UNDEFINED', 'BLOCKER', p, 'Criterion description is missing.');
    if (!has(c?.owner)) add('EXIT_CRITERION_OWNER_MISSING', 'BLOCKER', p, 'Criterion owner is missing.');
    if (c?.status !== 'met') add('EXIT_CRITERION_NOT_MET', 'BLOCKER', p, 'Exit-readiness criterion is not marked met.');
    linked(c?.evidenceId, p + '.evidenceId');
    if (c?.signoff !== true) add('EXIT_CRITERION_UNSIGNED', 'BLOCKER', p, 'Required accountable signoff is absent.');
  });
  if (!milestones.length) add('REPLACEMENT_PLAN_EMPTY', 'BLOCKER', 'transition.replacementMilestones', 'Replacement supplier mobilization milestones are absent.');
  milestones.forEach((m, i) => {
    const p = `transition.replacementMilestones[${i}]`;
    for (const f of ['name', 'owner', 'dueDate']) if (!has(m?.[f])) add('MOBILIZATION_FIELD_MISSING', 'BLOCKER', p + '.' + f, `Milestone ${f} is missing.`);
    if (isPast(m?.dueDate, now) && m?.status !== 'complete') add('MOBILIZATION_OVERDUE', 'BLOCKER', p, 'Milestone is overdue and incomplete.');
    if (m?.status !== 'complete') add('MOBILIZATION_INCOMPLETE', 'REVIEW', p, 'Milestone is not complete.');
    linked(m?.evidenceId, p + '.evidenceId');
  });
  if (!has(cutover.owner)) add('CUTOVER_OWNER_MISSING', 'BLOCKER', 'transition.cutoverPlan.owner', 'Cutover owner is missing.');
  if (!has(cutover.windowStart) || !has(cutover.windowEnd) || (date(cutover.windowStart) !== null && date(cutover.windowEnd) !== null && date(cutover.windowEnd) < date(cutover.windowStart))) add('CUTOVER_WINDOW_INVALID', 'BLOCKER', 'transition.cutoverPlan', 'A valid cutover start and end window is required.');
  if (cutover.rollbackTested !== true) add('ROLLBACK_NOT_TESTED', 'BLOCKER', 'transition.cutoverPlan.rollbackTested', 'Rollback approach is not evidenced as tested.');
  if (!has(cutover.rollbackOwner)) add('ROLLBACK_OWNER_MISSING', 'BLOCKER', 'transition.cutoverPlan.rollbackOwner', 'Rollback owner is missing.');
  linked(cutover.evidenceId, 'transition.cutoverPlan.evidenceId');
  const transferTypes = new Set(['data','records','credentials','assets','access']);
  for (const type of transferTypes) {
    const items = transfers.filter(t => t?.type === type);
    if (!items.length) add('TRANSFER_CATEGORY_ABSENT', 'BLOCKER', 'transition.transfers', `No ${type} transfer/revocation record is present.`);
  }
  transfers.forEach((t, i) => {
    const p = `transition.transfers[${i}]`;
    if (!transferTypes.has(t?.type)) add('TRANSFER_TYPE_INVALID', 'REVIEW', p + '.type', 'Transfer type is outside the expected categories.');
    for (const f of ['owner','status','completedAt']) if (!has(t?.[f])) add('TRANSFER_FIELD_MISSING', 'BLOCKER', p + '.' + f, `Transfer ${f} is missing.`);
    if (!['complete','revoked','not_applicable'].includes(t?.status)) add('TRANSFER_INCOMPLETE', 'BLOCKER', p, 'Transfer or access-revocation item is not complete.');
    if (t?.type === 'access' && t?.status !== 'revoked' && t?.status !== 'not_applicable') add('LEGACY_ACCESS_NOT_REVOKED', 'BLOCKER', p, 'Legacy supplier access must be revoked or explicitly not applicable.');
    linked(t?.evidenceId, p + '.evidenceId');
  });
  if (!validations.length) add('ACCEPTANCE_VALIDATION_EMPTY', 'BLOCKER', 'transition.operationalValidations', 'Operational acceptance tests are absent.');
  validations.forEach((v, i) => {
    const p = `transition.operationalValidations[${i}]`;
    if (!has(v?.serviceOrControl) || !has(v?.owner)) add('ACCEPTANCE_FIELDS_MISSING', 'BLOCKER', p, 'Validation requires a service/control and owner.');
    if (v?.result !== 'pass') add('ACCEPTANCE_NOT_PASSED', 'BLOCKER', p, 'Operational validation has not passed.');
    linked(v?.evidenceId, p + '.evidenceId');
  });
  handoffs.forEach((h, i) => {
    const p = `transition.openItemHandoffs[${i}]`;
    for (const f of ['itemId','receivingOwner','dueDate','status']) if (!has(h?.[f])) add('HANDOFF_FIELD_MISSING', 'BLOCKER', p + '.' + f, `Open-item handoff ${f} is missing.`);
    if (h?.acceptedByReceiver !== true) add('HANDOFF_NOT_ACCEPTED', 'BLOCKER', p, 'Receiving owner has not accepted the handoff.');
    linked(h?.evidenceId, p + '.evidenceId');
  });
  if (!has(stabilization.owner)) add('STABILIZATION_OWNER_MISSING', 'BLOCKER', 'transition.stabilization.owner', 'Stabilization monitoring owner is missing.');
  if (!has(stabilization.startDate) || !has(stabilization.endDate) || (date(stabilization.startDate) !== null && date(stabilization.endDate) !== null && date(stabilization.endDate) < date(stabilization.startDate))) add('STABILIZATION_WINDOW_INVALID', 'BLOCKER', 'transition.stabilization', 'A valid stabilization monitoring window is required.');
  if (!has(stabilization.thresholds)) add('STABILIZATION_THRESHOLDS_MISSING', 'BLOCKER', 'transition.stabilization.thresholds', 'Stabilization thresholds are missing.');
  if (!has(stabilization.issueOwner)) add('STABILIZATION_ISSUE_OWNER_MISSING', 'BLOCKER', 'transition.stabilization.issueOwner', 'Stabilization issue owner is missing.');
  if (stabilization.exitApproved !== true) add('STABILIZATION_EXIT_NOT_APPROVED', 'BLOCKER', 'transition.stabilization.exitApproved', 'Stabilization exit approval is absent.');
  linked(stabilization.evidenceId, 'transition.stabilization.evidenceId');
  if (transition.residualRiskAccepted !== true) add('RESIDUAL_RISK_NOT_ACCEPTED', 'BLOCKER', 'transition.residualRiskAccepted', 'Residual risks have not been explicitly accepted or dispositioned.');
  return report(issues);
}

function report(issues) {
  const blockers = issues.filter(x => x.severity === 'BLOCKER').length;
  const reviews = issues.filter(x => x.severity === 'REVIEW').length;
  return {
    schemaVersion: 1, readOnly: true, mutated: false,
    status: blockers ? 'BLOCKED' : reviews ? 'REVIEW' : 'PASS',
    issues,
    summary: { issueCount: issues.length, blockerCount: blockers, reviewCount: reviews }
  };
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--input') out.input = argv[++i];
    else if (argv[i] === '--output') out.output = argv[++i];
    else if (argv[i] === '--self-test') out.selfTest = true;
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  return out;
}
if (import.meta.url === new URL(process.argv[1], 'file:').href) {
  try {
    const args = parseArgs(process.argv.slice(2));
    if (args.selfTest) {
      const result = evaluate({});
      if (result.status !== 'BLOCKED' || result.summary.blockerCount === 0) process.exitCode = 1;
      else process.stdout.write('PASS: invalid/minimal input is conservatively blocked.\n');
    } else if (!args.input) throw new Error('Usage: node phase322-*.mjs --input register.json [--output report.json]');
    else {
      const result = evaluate(JSON.parse(fs.readFileSync(args.input, 'utf8')));
      const json = JSON.stringify(result, null, 2) + '\n';
      if (args.output) fs.writeFileSync(args.output, json);
      else process.stdout.write(json);
      if (result.status === 'BLOCKED') process.exitCode = 2;
      else if (result.status === 'REVIEW') process.exitCode = 1;
    }
  } catch (error) {
    process.stderr.write(String(error?.message ?? error) + '\n');
    process.exitCode = 2;
  }
}
