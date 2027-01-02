#!/usr/bin/env node
/**
 * Phase 297 — supplier incident-response exercise and corrective-action effectiveness audit.
 * Read-only local evidence review; no network access or source mutation.
 */
import fs from "node:fs";

const arr = v => Array.isArray(v) ? v : [];
const s = v => typeof v === "string" ? v.trim() : "";
const validDate = v => Number.isFinite(Date.parse(v));

export function evaluate(input) {
  const issues = [];
  const add = (code,severity,path,message) => issues.push({code,severity,path,message});
  const suppliers = arr(input?.suppliers);
  const exercises = arr(input?.exercises);
  const actions = arr(input?.correctiveActions);
  const supplierIds = new Set(suppliers.map(x=>s(x?.id)).filter(Boolean));
  if (!suppliers.length) add("SUPPLIER_REGISTER_EMPTY","REVIEW","suppliers","No supplier register supplied.");
  if (!exercises.length) add("EXERCISE_REGISTER_EMPTY","REVIEW","exercises","No supplier incident-response exercise evidence supplied.");
  if (!actions.length) add("CORRECTIVE_ACTION_REGISTER_EMPTY","REVIEW","correctiveActions","No corrective-action evidence supplied.");

  for (const [i,e] of exercises.entries()) {
    const p=`exercises[${i}]`;
    if (!s(e?.id)) add("EXERCISE_ID_MISSING","BLOCKED",`${p}.id`,"Exercise requires a stable identifier.");
    if (!supplierIds.has(s(e?.supplierId))) add("EXERCISE_SUPPLIER_UNRESOLVED","BLOCKED",`${p}.supplierId`,"Exercise must link to a registered supplier.");
    for (const key of ["scenario","scope","objectives","participants","facilitator"]) {
      if (!s(e?.[key])) add("EXERCISE_DESIGN_GAP","REVIEW",`${p}.${key}`,`Record exercise ${key}.`);
    }
    if (!validDate(e?.heldAt)) add("EXERCISE_DATE_MISSING","REVIEW",`${p}.heldAt`,"Record a valid exercise date.");
    if (!s(e?.outcome)) add("EXERCISE_OUTCOME_MISSING","REVIEW",`${p}.outcome`,"Record outcome and overall assessment.");
    if (!arr(e?.observations).length) add("EXERCISE_OBSERVATIONS_MISSING","REVIEW",`${p}.observations`,"Record observations, including strengths and gaps.");
    if (!arr(e?.evidence).some(v=>s(v?.uri)||s(v?.reference))) add("EXERCISE_EVIDENCE_MISSING","REVIEW",`${p}.evidence`,"Attach traceable exercise records, minutes, attendance, or outputs.");
    const measures=arr(e?.measures);
    if (!measures.length) add("EXERCISE_MEASURES_MISSING","REVIEW",`${p}.measures`,"Record measurable objectives such as detection, notification, containment, and recovery performance.");
    for (const [j,m] of measures.entries()) {
      if (!s(m?.name) || m?.target === undefined || m?.actual === undefined)
        add("EXERCISE_MEASURE_INCOMPLETE","REVIEW",`${p}.measures[${j}]`,"Each measure needs a name, target, and observed result.");
    }
  }

  const actionIds = new Set();
  for (const [i,a] of actions.entries()) {
    const p=`correctiveActions[${i}]`;
    const id=s(a?.id);
    if (!id) add("ACTION_ID_MISSING","BLOCKED",`${p}.id`,"Corrective action requires a stable identifier.");
    else if (actionIds.has(id)) add("ACTION_ID_DUPLICATE","BLOCKED",`${p}.id`,"Corrective action identifiers must be unique.");
    actionIds.add(id);
    if (!supplierIds.has(s(a?.supplierId))) add("ACTION_SUPPLIER_UNRESOLVED","BLOCKED",`${p}.supplierId`,"Corrective action must link to a registered supplier.");
    for (const key of ["sourceExerciseId","finding","rootCause","owner","dueAt","remediationPlan"]) {
      if (!s(a?.[key])) add("ACTION_CONTROL_GAP","REVIEW",`${p}.${key}`,`Record corrective-action ${key}.`);
    }
    if (s(a?.dueAt) && !validDate(a.dueAt)) add("ACTION_DUE_DATE_INVALID","BLOCKED",`${p}.dueAt`,"Due date must be a valid timestamp.");
    if (a?.status === "closed") {
      if (!validDate(a.closedAt)) add("ACTION_CLOSURE_DATE_MISSING","BLOCKED",`${p}.closedAt`,"Closed action requires a valid closure date.");
      if (!s(a.closureEvidence)) add("ACTION_CLOSURE_EVIDENCE_MISSING","REVIEW",`${p}.closureEvidence`,"Record evidence supporting closure.");
    }
    if (a?.status === "verified") {
      if (!s(a.verificationMethod) || !s(a.verifiedBy) || !validDate(a.verifiedAt))
        add("EFFECTIVENESS_VERIFICATION_INCOMPLETE","BLOCKED",`${p}.verification`,"Verified action requires method, independent/authorized verifier, and timestamp.");
      if (a.effectiveness !== "effective" && a.effectiveness !== "ineffective")
        add("EFFECTIVENESS_RESULT_UNRECORDED","BLOCKED",`${p}.effectiveness`,"Record an explicit effective/ineffective result.");
      if (a.effectiveness === "ineffective" && !s(a.reopenedAs))
        add("INEFFECTIVE_ACTION_NOT_REOPENED","REVIEW",`${p}.reopenedAs`,"Ineffective action should link to a reopened or replacement action.");
    }
  }

  const knownExerciseIds = new Set(exercises.map(e=>s(e?.id)).filter(Boolean));
  for (const [i,a] of actions.entries()) {
    if (s(a?.sourceExerciseId) && !knownExerciseIds.has(s(a.sourceExerciseId)))
      add("ACTION_SOURCE_EXERCISE_UNRESOLVED","REVIEW",`correctiveActions[${i}].sourceExerciseId`,"Source exercise reference does not resolve.");
  }

  const blocked=issues.some(x=>x.severity==="BLOCKED");
  const review=issues.some(x=>x.severity==="REVIEW");
  return {schemaVersion:1,phase:297,readOnly:true,mutated:false,status:blocked?"BLOCKED":review?"REVIEW":"PASS",
    summary:{suppliers:suppliers.length,exercises:exercises.length,correctiveActions:actions.length,issueCount:issues.length,
      blockedCount:issues.filter(x=>x.severity==="BLOCKED").length,reviewCount:issues.filter(x=>x.severity==="REVIEW").length},issues};
}

function selfTest() {
  const r=evaluate({suppliers:[{id:"s1"}],exercises:[{id:"e1",supplierId:"s1",scenario:"ransomware",scope:"critical service",objectives:"test escalation",participants:"team",facilitator:"independent",heldAt:"2026-01-01T00:00:00Z",outcome:"pass",observations:["one gap"],evidence:[{reference:"exercise-1"}],measures:[{name:"notify",target:4,actual:2}]}],
    correctiveActions:[{id:"a1",supplierId:"s1",sourceExerciseId:"e1",finding:"alert gap",rootCause:"routing",owner:"owner",dueAt:"2026-02-01T00:00:00Z",remediationPlan:"fix routing",status:"verified",verificationMethod:"retest",verifiedBy:"reviewer",verifiedAt:"2026-01-20T00:00:00Z",effectiveness:"effective"}]});
  if(r.status!=="PASS"||r.issues.length) throw new Error("Phase 297 self-test failed");
  return {status:"PASS",checks:1};
}
function main(argv) {
  if(argv.includes("--self-test")) { process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n"); return; }
  const get=f=>{const i=argv.indexOf(f);return i>=0?argv[i+1]:null;};
  const inputPath=get("--input"),outputPath=get("--output");
  if(!inputPath) throw new Error("Usage: node phase297-...mjs --input <register.json> [--output <report.json>] | --self-test");
  const report=evaluate(JSON.parse(fs.readFileSync(inputPath,"utf8")));
  const out=JSON.stringify(report,null,2)+"\n";
  if(outputPath) fs.writeFileSync(outputPath,out); else process.stdout.write(out);
  if(report.status==="BLOCKED") process.exitCode=2; else if(report.status==="REVIEW") process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href) main(process.argv.slice(2));
