#!/usr/bin/env node
/**
 * Phase276 — Security exception register reconciliation audit.
 * Read-only. Reconciles exception register rows with approval, monitoring,
 * notification, closure and revocation evidence supplied in one JSON file.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ARRAYS = ["exceptions", "approvalRecords", "monitoringEvents", "notificationRecords", "closureRecords", "revocationRecords"];
export function evaluate(input) {
  const blockers = [], warnings = [], checks = [];
  const check = (ok, code, message, severity = "BLOCK") => {
    checks.push({ code, passed: !!ok, severity });
    if (!ok) (severity === "BLOCK" ? blockers : warnings).push({ code, message });
  };
  for (const key of ARRAYS) check(Array.isArray(input?.[key]), "ARRAY_" + key.toUpperCase(), key + " must be an array");
  const data = Object.fromEntries(ARRAYS.map(k => [k, Array.isArray(input?.[k]) ? input[k] : []]));
  const exceptions = data.exceptions, known = new Map(), duplicates = new Set();
  for (const e of exceptions) {
    const id = typeof e?.id === "string" ? e.id.trim() : "";
    check(!!id, "EXCEPTION_ID", "exception id is required");
    if (!id) continue;
    if (known.has(id)) { duplicates.add(id); check(false, "EXCEPTION_ID_UNIQUE", "duplicate exception id " + id); }
    else known.set(id, e);
    check(["pending", "approved", "rejected", "expired", "closed", "revoked"].includes(e?.status), "EXCEPTION_STATUS", "invalid status for " + id);
  }
  const specs = [
    ["approvalRecords", "approval", ["approvedBy", "approvedAt", "decision", "evidenceRef"]],
    ["monitoringEvents", "monitoring", ["eventType", "occurredAt", "evidenceRef"]],
    ["notificationRecords", "notification", ["recipientRole", "channel", "sentAt", "deliveryStatus"]],
    ["closureRecords", "closure", ["closedBy", "closedAt", "closureReason", "evidenceRef"]],
    ["revocationRecords", "revocation", ["revokedBy", "revokedAt", "revocationReason", "accessDisabledAt", "verificationEvidenceRef"]]
  ];
  const linked = {};
  for (const [key, kind, fields] of specs) {
    linked[kind] = new Map();
    const ids = new Set();
    for (const row of data[key]) {
      const rowId = typeof row?.id === "string" ? row.id.trim() : "";
      check(!!rowId, kind.toUpperCase() + "_ID", kind + " record id is required");
      if (rowId) { check(!ids.has(rowId), kind.toUpperCase() + "_ID_UNIQUE", "duplicate " + kind + " record id " + rowId); ids.add(rowId); }
      const exId = typeof row?.exceptionId === "string" ? row.exceptionId.trim() : "";
      check(!!exId && known.has(exId), kind.toUpperCase() + "_LINK", kind + " record " + (rowId || "(unnamed)") + " references missing exception " + (exId || "(blank)"));
      for (const field of fields) check(row?.[field] !== undefined && row?.[field] !== null && String(row[field]).trim() !== "", kind.toUpperCase() + "_" + field.toUpperCase(), kind + " record " + (rowId || "(unnamed)") + " lacks " + field);
      const stampField = kind === "approval" ? "approvedAt" : kind === "monitoring" ? "occurredAt" : kind === "notification" ? "sentAt" : kind === "closure" ? "closedAt" : "revokedAt";
      if (row?.[stampField] !== undefined) check(Number.isFinite(Date.parse(row[stampField])), kind.toUpperCase() + "_TIMESTAMP", kind + " record " + (rowId || "(unnamed)") + " has invalid " + stampField);
      if (known.has(exId)) {
        if (!linked[kind].has(exId)) linked[kind].set(exId, []);
        linked[kind].get(exId).push(row);
      }
    }
  }
  for (const e of exceptions) {
    const id = e?.id;
    if (!id || !known.has(id)) continue;
    const approvals = linked.approval.get(id) || [];
    const closures = linked.closure.get(id) || [];
    const revocations = linked.revocation.get(id) || [];
    if (e.status === "approved" || e.status === "expired" || e.status === "closed" || e.status === "revoked") {
      check(approvals.some(a => a.decision === "approved"), "APPROVAL_EVIDENCE", id + " status " + e.status + " lacks approved decision evidence");
    }
    if (e.status === "rejected") check(approvals.some(a => a.decision === "rejected"), "REJECTION_EVIDENCE", id + " is rejected but has no rejected decision evidence");
    if (e.status === "closed") check(closures.length > 0, "CLOSURE_EVIDENCE", id + " is closed but has no closure record");
    if (e.status === "revoked") check(revocations.length > 0, "REVOCATION_EVIDENCE", id + " is revoked but has no revocation record");
    if (e.status === "pending" && (closures.length || revocations.length)) check(false, "PENDING_FINAL_EVIDENCE", id + " is pending but has closure/revocation evidence", "WARN");
    if (e.status === "closed" && revocations.length) check(false, "CLOSED_AND_REVOKED", id + " has both closed status and revocation records; reconcile final disposition", "WARN");
    if (e.status === "revoked" && closures.length) check(false, "REVOKED_AND_CLOSED", id + " has both revoked status and closure records; reconcile final disposition", "WARN");
    const terminal = ["rejected", "expired", "closed", "revoked"].includes(e.status);
    if (terminal && !(linked.monitoring.get(id) || []).length) check(false, "TERMINAL_MONITORING_GAP", id + " has no monitoring history", "WARN");
    if (terminal && !(linked.notification.get(id) || []).length) check(false, "TERMINAL_NOTIFICATION_GAP", id + " has no notification history", "WARN");
    const approvedAt = e.approvedAt ? Date.parse(e.approvedAt) : NaN;
    for (const [kind, rows, field] of [["closure", closures, "closedAt"], ["revocation", revocations, "revokedAt"]]) {
      for (const row of rows) {
        const at = Date.parse(row[field]);
        if (Number.isFinite(approvedAt) && Number.isFinite(at)) check(at >= approvedAt, "CHRONOLOGY_" + kind.toUpperCase(), id + " " + kind + " predates register approval");
      }
    }
  }
  return { phase: 276, status: blockers.length ? "BLOCKED" : warnings.length ? "WARN" : "PASS",
    totals: { exceptions: exceptions.length, approvalRecords: data.approvalRecords.length, monitoringEvents: data.monitoringEvents.length, notificationRecords: data.notificationRecords.length, closureRecords: data.closureRecords.length, revocationRecords: data.revocationRecords.length, checks: checks.length },
    checks, blockers, warnings };
}
function selfTest() {
  const valid = { exceptions:[{id:"EX-1",status:"closed",approvedAt:"2026-01-01T00:00:00Z"}],
    approvalRecords:[{id:"AP-1",exceptionId:"EX-1",approvedBy:"owner",approvedAt:"2026-01-01T00:00:00Z",decision:"approved",evidenceRef:"approval-1"}],
    monitoringEvents:[{id:"MO-1",exceptionId:"EX-1",eventType:"review",occurredAt:"2026-06-01T00:00:00Z",evidenceRef:"monitor-1"}],
    notificationRecords:[{id:"NT-1",exceptionId:"EX-1",recipientRole:"owner",channel:"email",sentAt:"2026-06-01T00:00:00Z",deliveryStatus:"delivered"}],
    closureRecords:[{id:"CL-1",exceptionId:"EX-1",closedBy:"owner",closedAt:"2026-12-01T00:00:00Z",closureReason:"control implemented",evidenceRef:"close-1"}], revocationRecords:[] };
  const invalid = { exceptions:[{id:"EX-X",status:"revoked"}], approvalRecords:[], monitoringEvents:[], notificationRecords:[], closureRecords:[], revocationRecords:[] };
  const a=evaluate(valid), b=evaluate(invalid);
  return {test:"phase276-self-test",passed:a.status==="PASS" && b.status==="BLOCKED" && b.blockers.some(x=>x.code==="REVOCATION_EVIDENCE"),validStatus:a.status,invalidStatus:b.status,negativeChecks:b.blockers.map(x=>x.code)};
}
const isMain=process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(isMain){
  if(process.argv.includes("--self-test")){const r=selfTest();console.log(JSON.stringify(r,null,2));if(!r.passed)process.exitCode=1;}
  else {const i=process.argv.indexOf("--input");if(i<0||!process.argv[i+1]){console.error("Usage: node scripts/phase276-governance-security-register-reconciliation.mjs --input <register.json> | --self-test");process.exit(2);}
    const root=process.cwd(),file=path.resolve(root,process.argv[i+1]);if(file!==root&&!file.startsWith(root+path.sep)){console.error("Input must remain inside repository root");process.exit(2);}
    try{const r=evaluate(JSON.parse(fs.readFileSync(file,"utf8")));console.log(JSON.stringify(r,null,2));if(r.status==="BLOCKED")process.exitCode=2;}catch(err){console.error(err.message);process.exit(2);}}
}
