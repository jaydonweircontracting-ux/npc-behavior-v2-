#!/usr/bin/env node
/**
 * Phase 323 — Supplier continuity lessons learned and control improvement audit.
 * Read-only register assessment; does not alter controls or records.
 */
import fs from 'node:fs';

const arr = v => Array.isArray(v) ? v : [];
const text = v => typeof v === 'string' ? v.trim() : '';
const present = v => text(v).length > 0;

export function evaluate(input) {
  const issues = [];
  const add = (code, severity, path, message) => issues.push({ code, severity, path, message });
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    add('INPUT_INVALID', 'BLOCKER', '$', 'Input must be a JSON object.');
    return summarize(issues);
  }
  const reviews = arr(input.reviews);
  const actions = arr(input.improvementActions);
  const controls = arr(input.controlChanges);
  const incidents = arr(input.incidents);
  const evidence = arr(input.evidence);
  const evidenceMap = new Map();
  evidence.forEach((e, i) => {
    const p = `evidence[${i}]`;
    if (!present(e?.id)) add('EVIDENCE_ID_MISSING', 'BLOCKER', p, 'Evidence id is required.');
    else if (evidenceMap.has(text(e.id))) add('EVIDENCE_ID_DUPLICATE', 'BLOCKER', p, 'Evidence ids must be unique.');
    else evidenceMap.set(text(e.id), e);
    if (!present(e?.uri) && !present(e?.reference)) add('EVIDENCE_REFERENCE_MISSING', 'REVIEW', p, 'Evidence needs a retrievable reference.');
  });
  const link = (id, p) => {
    if (!present(id)) add('EVIDENCE_LINK_MISSING', 'BLOCKER', p, 'Evidence link is required.');
    else if (!evidenceMap.has(text(id))) add('EVIDENCE_LINK_UNRESOLVED', 'BLOCKER', p, 'Evidence id does not resolve.');
    else if (evidenceMap.get(text(id))?.verified !== true) add('EVIDENCE_NOT_VERIFIED', 'REVIEW', p, 'Linked evidence is not marked verified.');
  };
  if (!reviews.length) add('LESSONS_REVIEW_EMPTY', 'BLOCKER', 'reviews', 'At least one post-transition or post-incident review is required.');
  reviews.forEach((r, i) => {
    const p = `reviews[${i}]`;
    for (const f of ['id','date','facilitator','scope','participants']) {
      const v = r?.[f];
      if (f === 'participants' ? !Array.isArray(v) || !v.length : !present(v)) add('REVIEW_FIELD_MISSING', 'BLOCKER', p + '.' + f, `Review ${f} is missing.`);
    }
    if (!present(r?.findings) || !Array.isArray(r.findings) || !r.findings.length) add('REVIEW_FINDINGS_EMPTY', 'BLOCKER', p + '.findings', 'Review must record findings.');
    if (!present(r?.rootCauseMethod)) add('ROOT_CAUSE_METHOD_MISSING', 'REVIEW', p + '.rootCauseMethod', 'Root-cause analysis method is not recorded.');
    if (r?.managementAccepted !== true) add('REVIEW_NOT_ACCEPTED', 'BLOCKER', p, 'Management acceptance of review outcomes is missing.');
    link(r?.evidenceId, p + '.evidenceId');
  });
  if (!actions.length) add('IMPROVEMENT_ACTIONS_EMPTY', 'BLOCKER', 'improvementActions', 'No improvement actions are recorded.');
  actions.forEach((a, i) => {
    const p = `improvementActions[${i}]`;
    for (const f of ['id','findingId','description','owner','dueDate','status']) if (!present(a?.[f])) add('ACTION_FIELD_MISSING', 'BLOCKER', p + '.' + f, `Action ${f} is missing.`);
    if (!['open','in_progress','implemented','validated','closed','deferred','rejected'].includes(a?.status)) add('ACTION_STATUS_INVALID', 'BLOCKER', p + '.status', 'Action status is not recognized.');
    if (['deferred','rejected'].includes(a?.status) && (!present(a?.dispositionReason) || !present(a?.approver))) add('ACTION_DISPOSITION_INCOMPLETE', 'BLOCKER', p, 'Deferred/rejected action requires reason and approver.');
    if (['implemented','validated','closed'].includes(a?.status) && !present(a?.implementationEvidenceId)) add('ACTION_IMPLEMENTATION_EVIDENCE_MISSING', 'BLOCKER', p + '.implementationEvidenceId', 'Implemented action requires implementation evidence.');
    if (['validated','closed'].includes(a?.status) && (!present(a?.validationMethod) || a?.independentValidation !== true)) add('ACTION_VALIDATION_INSUFFICIENT', 'BLOCKER', p, 'Validation method and independent validation are required.');
    if (a?.status === 'closed' && a?.closureApproved !== true) add('ACTION_CLOSURE_UNAPPROVED', 'BLOCKER', p, 'Closed action lacks closure approval.');
    link(a?.evidenceId, p + '.evidenceId');
    if (present(a?.implementationEvidenceId)) link(a.implementationEvidenceId, p + '.implementationEvidenceId');
  });
  controls.forEach((c, i) => {
    const p = `controlChanges[${i}]`;
    for (const f of ['id','controlId','changeDescription','owner','approvalReference','effectiveDate']) if (!present(c?.[f])) add('CONTROL_CHANGE_FIELD_MISSING', 'BLOCKER', p + '.' + f, `Control change ${f} is missing.`);
    if (c?.riskAssessmentComplete !== true) add('CONTROL_CHANGE_RISK_ASSESSMENT_MISSING', 'BLOCKER', p, 'Control change risk assessment is not complete.');
    if (c?.testingPassed !== true) add('CONTROL_CHANGE_TEST_NOT_PASSED', 'BLOCKER', p, 'Changed control has not passed its stated test.');
    if (c?.documentationUpdated !== true) add('CONTROL_DOCUMENTATION_NOT_UPDATED', 'BLOCKER', p, 'Control documentation update is not confirmed.');
    if (c?.trainingImpactAssessed !== true) add('TRAINING_IMPACT_NOT_ASSESSED', 'REVIEW', p, 'Training/role impact assessment is missing.');
    link(c?.evidenceId, p + '.evidenceId');
  });
  incidents.forEach((inc, i) => {
    const p = `incidents[${i}]`;
    if (!present(inc?.id) || !present(inc?.severity) || !present(inc?.outcome)) add('INCIDENT_REVIEW_LINK_INCOMPLETE', 'REVIEW', p, 'Incident linkage requires id, severity and outcome.');
    if (inc?.reviewed !== true) add('INCIDENT_NOT_REVIEWED', 'BLOCKER', p, 'Incident has not been included in a documented review.');
    if (!present(inc?.reviewId) || !reviews.some(r => r?.id === inc.reviewId)) add('INCIDENT_REVIEW_UNRESOLVED', 'BLOCKER', p + '.reviewId', 'Incident does not link to a recorded review.');
  });
  const actionIds = new Set();
  actions.forEach((a, i) => {
    if (present(a?.id)) {
      if (actionIds.has(text(a.id))) add('ACTION_ID_DUPLICATE', 'BLOCKER', `improvementActions[${i}].id`, 'Improvement action ids must be unique.');
      actionIds.add(text(a.id));
    }
  });
  const reviewIds = new Set();
  reviews.forEach((r, i) => {
    if (present(r?.id)) {
      if (reviewIds.has(text(r.id))) add('REVIEW_ID_DUPLICATE', 'BLOCKER', `reviews[${i}].id`, 'Review ids must be unique.');
      reviewIds.add(text(r.id));
    }
  });
  const findingIds = new Set(reviews.flatMap(r => arr(r?.findings).map(f => typeof f === 'string' ? f : f?.id)).filter(present).map(text));
  actions.forEach((a, i) => {
    if (present(a?.findingId) && !findingIds.has(text(a.findingId))) add('ACTION_FINDING_UNRESOLVED', 'BLOCKER', `improvementActions[${i}].findingId`, 'Action does not map to a recorded review finding.');
  });
  return summarize(issues);
}

function summarize(issues) {
  const blockers = issues.filter(x => x.severity === 'BLOCKER').length;
  const reviews = issues.filter(x => x.severity === 'REVIEW').length;
  return { schemaVersion: 1, readOnly: true, mutated: false, status: blockers ? 'BLOCKED' : reviews ? 'REVIEW' : 'PASS', issues, summary: { issueCount: issues.length, blockerCount: blockers, reviewCount: reviews } };
}
function argsOf(argv) {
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
    const args = argsOf(process.argv.slice(2));
    if (args.selfTest) {
      const result = evaluate({});
      if (result.status !== 'BLOCKED' || result.summary.blockerCount < 1) process.exitCode = 1;
      else process.stdout.write('PASS: empty register is conservatively blocked.\n');
    } else if (!args.input) throw new Error('Usage: node phase323-*.mjs --input lessons-register.json [--output report.json]');
    else {
      const result = evaluate(JSON.parse(fs.readFileSync(args.input, 'utf8')));
      const output = JSON.stringify(result, null, 2) + '\n';
      if (args.output) fs.writeFileSync(args.output, output);
      else process.stdout.write(output);
      if (result.status === 'BLOCKED') process.exitCode = 2;
      else if (result.status === 'REVIEW') process.exitCode = 1;
    }
  } catch (error) {
    process.stderr.write(String(error?.message ?? error) + '\n');
    process.exitCode = 2;
  }
}
