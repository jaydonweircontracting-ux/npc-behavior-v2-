#!/usr/bin/env node
/**
 * Phase 333 — Subcontractor and fourth-party dependency mapping,
 * concentration risk, and downstream assurance audit.
 *
 * Deterministic, read-only register assessment. No network or file writes
 * occur unless the CLI output option is explicitly supplied.
 */
import fs from "node:fs";

const asArray = value => Array.isArray(value) ? value : [];
const nonBlank = value => typeof value === "string" && value.trim().length > 0;
const parseDate = value => {
  if (!nonBlank(value)) return null;
  const n = Date.parse(value);
  return Number.isFinite(n) ? n : null;
};

export function evaluate(input, nowValue = "2027-01-02T00:00:00.000Z") {
  const now = Date.parse(nowValue);
  if (!Number.isFinite(now)) throw new TypeError("nowValue must be a valid date");
  const cfg = input?.policy ?? {};
  const concentrationThreshold = Number.isFinite(cfg.concentrationThresholdPct)
    ? cfg.concentrationThresholdPct : 25;
  const assuranceMaxAgeDays = Number.isFinite(cfg.assuranceMaxAgeDays)
    ? cfg.assuranceMaxAgeDays : 365;
  const dependencies = asArray(input?.dependencies);
  const issues = [];
  const add = (severity, code, dependencyId, message) =>
    issues.push({ severity, code, dependencyId: dependencyId ?? null, message });

  if (!Array.isArray(input?.dependencies)) {
    add("BLOCKER", "DEPENDENCY_REGISTER_MISSING", null, "dependencies must be an array.");
  }

  const ids = new Set();
  const byId = new Map();
  for (const [index, dep] of dependencies.entries()) {
    if (!dep || typeof dep !== "object" || Array.isArray(dep)) {
      add("BLOCKER", "INVALID_DEPENDENCY_RECORD", null, `dependencies[${index}] must be an object.`);
      continue;
    }
    if (!nonBlank(dep.dependencyId)) {
      add("BLOCKER", "DEPENDENCY_ID_MISSING", null, `dependencies[${index}] has no dependencyId.`);
    } else if (ids.has(dep.dependencyId)) {
      add("BLOCKER", "DUPLICATE_DEPENDENCY_ID", dep.dependencyId, "dependencyId is not unique.");
    } else {
      ids.add(dep.dependencyId);
      byId.set(dep.dependencyId, dep);
    }
  }

  const serviceOwners = new Map();
  for (const dep of dependencies) {
    if (!dep || typeof dep !== "object") continue;
    const id = nonBlank(dep.dependencyId) ? dep.dependencyId : null;
    const tier = Number(dep.tier);
    if (!Number.isInteger(tier) || tier < 2) {
      add("REVIEW", "DOWNSTREAM_TIER_UNCLEAR", id, "Record should identify a subcontractor/fourth-party tier (tier 2 or deeper).");
    }
    if (!nonBlank(dep.parentDependencyId)) {
      add("REVIEW", "PARENT_LINK_MISSING", id, "No parent supplier/dependency link is recorded; chain traceability is incomplete.");
    } else if (!byId.has(dep.parentDependencyId)) {
      add("BLOCKER", "PARENT_DEPENDENCY_UNRESOLVED", id, `Parent dependency '${dep.parentDependencyId}' is not present in this register.`);
    }
    if (!nonBlank(dep.supplierId)) {
      add("BLOCKER", "SUPPLIER_LINK_MISSING", id, "Supplier identifier is missing.");
    }
    const services = asArray(dep.criticalServices).filter(nonBlank);
    if (services.length === 0) {
      add("REVIEW", "CRITICAL_SERVICE_MAPPING_MISSING", id, "No downstream service/function mapping is recorded.");
    }
    for (const service of services) {
      const owners = serviceOwners.get(service) ?? [];
      owners.push(dep);
      serviceOwners.set(service, owners);
    }
    if (dep.flowDownRequired === true && !nonBlank(dep.flowDownEvidenceId)) {
      add("BLOCKER", "FLOW_DOWN_EVIDENCE_MISSING", id, "Flow-down obligation is required but no contract/evidence reference is recorded.");
    }
    if (dep.flowDownRequired !== true && dep.flowDownRequired !== false) {
      add("REVIEW", "FLOW_DOWN_REQUIREMENT_UNSET", id, "Flow-down requirement must be explicitly true or false.");
    }
    const share = dep.concentrationSharePct;
    if (share !== undefined && (!Number.isFinite(share) || share < 0 || share > 100)) {
      add("BLOCKER", "INVALID_CONCENTRATION_SHARE", id, "concentrationSharePct must be between 0 and 100.");
    } else if (Number.isFinite(share) && share >= concentrationThreshold) {
      add("REVIEW", "CONCENTRATION_THRESHOLD_REACHED", id, `Recorded concentration share ${share}% meets/exceeds the ${concentrationThreshold}% review threshold.`);
    }
    if (!nonBlank(dep.concentrationGroup)) {
      add("REVIEW", "CONCENTRATION_GROUP_MISSING", id, "No concentration group is recorded; common-cause exposure may be hidden.");
    }
    if (!nonBlank(dep.assuranceStatus)) {
      add("REVIEW", "ASSURANCE_STATUS_MISSING", id, "Downstream assurance status is not recorded.");
    }
    const reviewedAt = parseDate(dep.assuranceReviewedAt);
    if (!reviewedAt) {
      add("REVIEW", "ASSURANCE_REVIEW_DATE_MISSING", id, "A valid assuranceReviewedAt date is required.");
    } else if (reviewedAt > now) {
      add("REVIEW", "ASSURANCE_REVIEW_DATE_FUTURE", id, "Assurance review date is later than the evaluation date.");
    } else if (now - reviewedAt > assuranceMaxAgeDays * 86400000) {
      add("REVIEW", "ASSURANCE_EVIDENCE_STALE", id, `Assurance evidence is older than ${assuranceMaxAgeDays} days.`);
    }
    if (!nonBlank(dep.owner)) {
      add("REVIEW", "ACCOUNTABLE_OWNER_MISSING", id, "No accountable dependency owner is recorded.");
    }
    if (dep.exposureStatus === "unresolved" && !nonBlank(dep.remediationId)) {
      add("BLOCKER", "UNRESOLVED_EXPOSURE_WITHOUT_REMEDIATION", id, "Unresolved exposure has no linked remediation record.");
    }
  }

  for (const [service, records] of serviceOwners) {
    const distinct = new Set(records.map(r => r.dependencyId).filter(nonBlank));
    if (distinct.size === 1 && records.some(r => r.singleSourceCritical === true)) {
      add("REVIEW", "SINGLE_DOWNSTREAM_SOURCE", [...distinct][0], `Critical service '${service}' has only one mapped downstream dependency.`);
    }
  }

  const severityRank = { BLOCKER: 2, REVIEW: 1, HIGH: 1 };
  const status = issues.some(i => severityRank[i.severity] === 2) ? "BLOCKED"
    : issues.length ? "REVIEW" : "PASS";
  return {
    schemaVersion: 1,
    phase: 333,
    audit: "subcontractor-fourth-party-dependency-mapping-concentration-risk-downstream-assurance",
    readOnly: true,
    mutated: false,
    evaluatedAt: new Date(now).toISOString(),
    status,
    issues,
    summary: {
      dependencies: dependencies.length,
      mappedCriticalServices: serviceOwners.size,
      blockers: issues.filter(i => i.severity === "BLOCKER").length,
      reviewItems: issues.filter(i => i.severity !== "BLOCKER").length,
      concentrationThresholdPct: concentrationThreshold,
      assuranceMaxAgeDays
    }
  };
}

function selfTest() {
  const clean = {
    policy: { concentrationThresholdPct: 30, assuranceMaxAgeDays: 365 },
    dependencies: [{
      dependencyId: "sub-1", supplierId: "sup-1", parentDependencyId: "prime-1",
      tier: 2, criticalServices: ["hosting"], concentrationGroup: "region-a",
      concentrationSharePct: 10, flowDownRequired: true, flowDownEvidenceId: "contract-clause-7",
      assuranceStatus: "verified", assuranceReviewedAt: "2026-01-01T00:00:00Z",
      owner: "vendor-risk", exposureStatus: "controlled"
    }]
  };
  const pass = evaluate(clean, "2027-01-02T00:00:00Z");
  if (pass.status !== "PASS") throw new Error("clean register should PASS");
  const blocked = evaluate({ dependencies: [{
    dependencyId: "sub-2", supplierId: "sup-2", parentDependencyId: "missing",
    tier: 3, criticalServices: [], flowDownRequired: true,
    exposureStatus: "unresolved"
  }] }, "2027-01-02T00:00:00Z");
  if (blocked.status !== "BLOCKED") throw new Error("broken dependency chain should BLOCK");
  return { pass: pass.status, blocked: blocked.status };
}

function main(argv) {
  if (argv.includes("--self-test")) {
    process.stdout.write(JSON.stringify({ selfTest: "PASS", cases: selfTest() }, null, 2) + "\n");
    return;
  }
  const inputIndex = argv.indexOf("--input");
  if (inputIndex < 0 || !argv[inputIndex + 1]) {
    process.stderr.write("Usage: node phase333-...mjs --input register.json [--output report.json] [--self-test]\n");
    process.exitCode = 2;
    return;
  }
  const input = JSON.parse(fs.readFileSync(argv[inputIndex + 1], "utf8"));
  const report = evaluate(input);
  const outputIndex = argv.indexOf("--output");
  const json = JSON.stringify(report, null, 2) + "\n";
  if (outputIndex >= 0 && argv[outputIndex + 1]) fs.writeFileSync(argv[outputIndex + 1], json);
  else process.stdout.write(json);
  if (report.status === "BLOCKED") process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) main(process.argv.slice(2));
