#!/usr/bin/env node
/**
 * Phase 357 — Supplier dependency mapping, concentration risk, and exit strategy.
 * Read-only register metadata audit. It does not verify contracts or operational capability.
 */
import fs from "node:fs";

const arr = (v) => Array.isArray(v) ? v : [];
const str = (v) => typeof v === "string" ? v.trim() : "";
const date = (v) => { const n = Date.parse(v); return Number.isFinite(n) ? n : NaN; };

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = Date.parse(nowValue);
  if (!Number.isFinite(now)) throw new Error("nowValue must be a valid date");
  const suppliers = arr(input?.suppliers);
  const dependencies = arr(input?.dependencies);
  const alternatives = arr(input?.alternatives);
  const exits = arr(input?.exitPlans);
  const issues = [];
  const add = (severity, code, recordId, message) => issues.push({ severity, code, recordId: str(recordId) || null, message });
  const supplierIds = new Set(suppliers.map(x => str(x.id)).filter(Boolean));
  const depIds = new Set();
  const depBySupplier = new Map();

  for (const s of suppliers) {
    const id = str(s.id);
    if (!id) add("BLOCKER", "SUPPLIER_ID_MISSING", null, "Supplier record has no stable id.");
    if (!str(s.name)) add("REVIEW", "SUPPLIER_NAME_MISSING", id, "Supplier name is missing.");
    if (!str(s.owner)) add("REVIEW", "SUPPLIER_OWNER_MISSING", id, "Accountable dependency owner is missing.");
    if (!str(s.serviceCriticality)) add("REVIEW", "CRITICALITY_UNCLASSIFIED", id, "Supplier service criticality is not classified.");
    if (s.active !== false && !str(s.region)) add("REVIEW", "REGION_MISSING", id, "Active supplier has no declared operating region.");
    if (s.active !== false && !str(s.technologyOrService)) add("REVIEW", "SERVICE_SCOPE_MISSING", id, "Active supplier has no declared technology/service scope.");
  }

  for (const d of dependencies) {
    const id = str(d.id), supplierId = str(d.supplierId);
    if (!id || depIds.has(id)) add("BLOCKER", "DEPENDENCY_ID_INVALID", id, "Dependency id is missing or duplicated.");
    depIds.add(id);
    if (!supplierIds.has(supplierId)) add("BLOCKER", "DEPENDENCY_SUPPLIER_UNRESOLVED", id, "Dependency references no supplier in the supplier register.");
    if (!str(d.consumerSystem)) add("REVIEW", "DEPENDENCY_CONSUMER_MISSING", id, "Consuming system/process is not identified.");
    if (!str(d.dependencyType)) add("REVIEW", "DEPENDENCY_TYPE_MISSING", id, "Dependency type is not classified.");
    if (!str(d.criticality)) add("REVIEW", "DEPENDENCY_CRITICALITY_MISSING", id, "Dependency criticality is not assessed.");
    if (supplierId) depBySupplier.set(supplierId, (depBySupplier.get(supplierId) || 0) + 1);
    if (d.singlePointOfFailure === true && !str(d.mitigation)) add("BLOCKER", "SPOF_WITHOUT_MITIGATION", id, "Single point of failure has no recorded mitigation.");
  }

  for (const a of alternatives) {
    const id = str(a.id);
    if (!str(a.dependencyId) || !depIds.has(str(a.dependencyId))) add("BLOCKER", "ALTERNATIVE_DEPENDENCY_UNRESOLVED", id, "Alternative supplier is not linked to a known dependency.");
    if (!str(a.supplierId) || !supplierIds.has(str(a.supplierId))) add("REVIEW", "ALTERNATIVE_SUPPLIER_UNRESOLVED", id, "Alternative supplier is not present in the supplier register.");
    if (a.qualified !== true) add("REVIEW", "ALTERNATIVE_NOT_QUALIFIED", id, "Alternative supplier is not recorded as qualified.");
    if (!str(a.validationEvidence)) add("REVIEW", "ALTERNATIVE_EVIDENCE_MISSING", id, "Qualification or validation evidence reference is missing.");
    if (a.tested !== true) add("REVIEW", "ALTERNATIVE_NOT_TESTED", id, "Substitutability has not been recorded as tested.");
  }

  for (const s of suppliers) {
    const id = str(s.id);
    const count = depBySupplier.get(id) || 0;
    if (count > 1 && s.concentrationAssessment !== "completed") add("REVIEW", "SUPPLIER_CONCENTRATION_UNASSESSED", id, "Supplier supports multiple dependencies but concentration assessment is not completed.");
    if (s.geographicConcentration === true && !str(s.geographicMitigation)) add("REVIEW", "GEOGRAPHIC_CONCENTRATION_UNMITIGATED", id, "Geographic concentration is declared without a mitigation.");
    if (s.technologyConcentration === true && !str(s.technologyMitigation)) add("REVIEW", "TECHNOLOGY_CONCENTRATION_UNMITIGATED", id, "Technology concentration is declared without a mitigation.");
  }

  for (const e of exits) {
    const id = str(e.id);
    if (!str(e.supplierId) || !supplierIds.has(str(e.supplierId))) add("BLOCKER", "EXIT_SUPPLIER_UNRESOLVED", id, "Exit plan references no known supplier.");
    if (!str(e.owner)) add("REVIEW", "EXIT_OWNER_MISSING", id, "Exit plan has no accountable owner.");
    if (!str(e.trigger)) add("REVIEW", "EXIT_TRIGGER_MISSING", id, "Exit trigger or decision threshold is missing.");
    if (!str(e.transitionPlan)) add("BLOCKER", "TRANSITION_PLAN_MISSING", id, "Exit plan has no documented transition approach.");
    if (!str(e.dataPortabilityPlan)) add("REVIEW", "DATA_PORTABILITY_MISSING", id, "Data portability/return/deletion approach is not recorded.");
    if (!str(e.terminationRequirements)) add("REVIEW", "TERMINATION_REQUIREMENTS_MISSING", id, "Contractual and technical termination requirements are not recorded.");
    if (e.lastTestedAt && (!Number.isFinite(date(e.lastTestedAt)) || date(e.lastTestedAt) > now)) add("REVIEW", "EXIT_TEST_DATE_INVALID", id, "Exit-plan test date is invalid or in the future.");
    if (e.ready === true && (!str(e.validationEvidence) || !e.lastTestedAt)) add("BLOCKER", "EXIT_READINESS_UNSUPPORTED", id, "Exit plan is marked ready without both validation evidence and a test date.");
  }

  const blockers = issues.filter(x => x.severity === "BLOCKER").length;
  const status = blockers ? "BLOCKED" : issues.length ? "REVIEW" : "PASS";
  return {
    schemaVersion: 1, phase: 357,
    audit: "supplier-dependency-mapping-concentration-risk-exit-strategy",
    readOnly: true, mutated: false, evaluatedAt: new Date(now).toISOString(), status, issues,
    summary: { suppliers: suppliers.length, dependencies: dependencies.length, alternatives: alternatives.length, exitPlans: exits.length, blockerCount: blockers, reviewCount: issues.length - blockers }
  };
}

function selfTest() {
  const clean = evaluate({
    suppliers: [{id:"s1",name:"Primary",owner:"Ops",serviceCriticality:"high",region:"CA",technologyOrService:"hosting",active:true,concentrationAssessment:"completed"}],
    dependencies: [{id:"d1",supplierId:"s1",consumerSystem:"game-host",dependencyType:"infrastructure",criticality:"high",singlePointOfFailure:false}],
    alternatives: [{id:"a1",dependencyId:"d1",supplierId:"s1",qualified:true,validationEvidence:"EV-1",tested:true}],
    exitPlans: [{id:"e1",supplierId:"s1",owner:"Ops",trigger:"service failure",transitionPlan:"migrate",dataPortabilityPlan:"export",terminationRequirements:"notice",ready:true,validationEvidence:"EV-2",lastTestedAt:"2026-01-01"}]
  });
  if (clean.status !== "PASS") throw new Error("clean fixture should PASS");
  const bad = evaluate({suppliers:[{id:"s1"}],dependencies:[{id:"d1",supplierId:"missing",singlePointOfFailure:true}],exitPlans:[{id:"e1",supplierId:"missing",ready:true}]});
  if (bad.status !== "BLOCKED") throw new Error("deficient fixture should be BLOCKED");
}
if (process.argv.includes("--self-test")) selfTest();
else if (process.argv.includes("--input")) {
  const i = process.argv.indexOf("--input");
  const input = JSON.parse(fs.readFileSync(process.argv[i+1], "utf8"));
  const report = evaluate(input);
  const oi = process.argv.indexOf("--output");
  if (oi >= 0) fs.writeFileSync(process.argv[oi+1], JSON.stringify(report, null, 2) + "\n");
  else process.log ? console.log(JSON.stringify(report, null, 2)) : console.log(JSON.stringify(report, null, 2));
} else {
  console.error("Usage: node phase357-...mjs --input register.json [--output report.json] | --self-test");
  process.exitCode = 2;
}
