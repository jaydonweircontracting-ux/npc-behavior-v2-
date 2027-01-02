#!/usr/bin/env node
/**
 * Phase273 — Security exception monitoring and expiry enforcement evidence.
 * Read-only audit. Accepts JSON { exceptions: [], monitoringEvents: [] }.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function evaluate(input) {
  const blockers = [], warnings = [], checks = [];
  const add = (condition, code, message, severity = "BLOCK") => {
    checks.push({ code, passed: condition, severity });
    if (!condition) (severity === "BLOCK" ? blockers : warnings).push({ code, message });
  };
  const exceptions = Array.isArray(input?.exceptions) ? input.exceptions : [];
  const events = Array.isArray(input?.monitoringEvents) ? input.monitoringEvents : [];
  add(Array.isArray(input?.exceptions), "EXCEPTIONS_ARRAY", "exceptions must be an array");
  add(Array.isArray(input?.monitoringEvents), "EVENTS_ARRAY", "monitoringEvents must be an array");
  const ids = new Set();
  for (const e of exceptions) {
    const id = typeof e?.id === "string" ? e.id.trim() : "";
    add(Boolean(id), "EXCEPTION_ID", "exception id is required");
    if (id) { add(!ids.has(id), "EXCEPTION_ID_UNIQUE", `duplicate exception id: ${id}`); ids.add(id); }
    add(["approved","expired","revoked","rejected","pending"].includes(e?.status), "EXCEPTION_STATUS", `invalid status for ${id || "unknown"}`);
    if (e?.status === "approved") {
      add(Boolean(e?.expiresAt), "APPROVED_EXPIRY", `approved exception ${id} lacks expiresAt`);
      add(Boolean(e?.owner), "APPROVED_OWNER", `approved exception ${id} lacks owner`);
      add(Boolean(e?.reviewDueAt), "REVIEW_DUE", `approved exception ${id} lacks reviewDueAt`);
    }
  }
  const eventIds = new Set();
  for (const ev of events) {
    const eid = typeof ev?.id === "string" ? ev.id.trim() : "";
    add(Boolean(eid), "EVENT_ID", "monitoring event id is required");
    if (eid) { add(!eventIds.has(eid), "EVENT_ID_UNIQUE", `duplicate monitoring event id: ${eid}`); eventIds.add(eid); }
    const ex = exceptions.find(x => x?.id === ev?.exceptionId);
    add(Boolean(ex), "EVENT_EXCEPTION_LINK", `event ${eid || "unknown"} references missing exception`);
    add(Boolean(ev?.observedAt), "EVENT_TIMESTAMP", `event ${eid || "unknown"} lacks observedAt`);
    add(Boolean(ev?.reviewer), "EVENT_REVIEWER", `event ${eid || "unknown"} lacks reviewer`);
    add(Boolean(ev?.evidenceRef), "EVENT_EVIDENCE", `event ${eid || "unknown"} lacks evidenceRef`);
    add(["reviewed","expiry_notice","revoked","closed","exception"].includes(ev?.eventType), "EVENT_TYPE", `event ${eid || "unknown"} has invalid eventType`);
  }
  for (const e of exceptions.filter(x => x?.status === "approved")) {
    const related = events.filter(ev => ev?.exceptionId === e.id);
    add(related.length > 0, "MONITORING_COVERAGE", `approved exception ${e.id} has no monitoring events`);
    const latestReview = related.filter(ev => ev?.eventType === "reviewed" && ev?.observedAt).map(ev => Date.parse(ev.observedAt)).filter(Number.isFinite).sort((a,b)=>b-a)[0];
    const due = Date.parse(e.reviewDueAt);
    if (Number.isFinite(due)) add(Number.isFinite(latestReview) && latestReview >= due, "REVIEW_OVERDUE", `exception ${e.id} has no review on or after its reviewDueAt`);
    const expiry = Date.parse(e.expiresAt);
    if (Number.isFinite(expiry)) {
      const expiryEvents = related.filter(ev => ["expiry_notice","closed","revoked"].includes(ev?.eventType)).map(ev => Date.parse(ev.observedAt)).filter(Number.isFinite);
      add(Date.now() <= expiry || expiryEvents.some(t => t >= expiry), "EXPIRY_ENFORCEMENT", `exception ${e.id} is past expiry without a post-expiry notice or closure event`);
    }
  }
  return { phase: 273, status: blockers.length ? "BLOCKED" : warnings.length ? "WARN" : "PASS", checks, blockers, warnings, totals: { exceptions: exceptions.length, monitoringEvents: events.length, checks: checks.length } };
}

function selfTest() {
  const valid = { exceptions:[{id:"EX-1",status:"approved",owner:"security",expiresAt:"2099-01-01T00:00:00Z",reviewDueAt:"2000-01-01T00:00:00Z"}], monitoringEvents:[{id:"M-1",exceptionId:"EX-1",observedAt:"2026-12-01T00:00:00Z",reviewer:"independent",evidenceRef:"ticket-1",eventType:"reviewed"}] };
  const invalid = { exceptions:[{id:"EX-2",status:"approved",owner:"",expiresAt:"2020-01-01T00:00:00Z",reviewDueAt:"2020-01-01T00:00:00Z"}], monitoringEvents:[] };
  const a=evaluate(valid), b=evaluate(invalid);
  const pass=a.status==="PASS" && b.status==="BLOCKED" && b.blockers.length>=4;
  return { test:"phase273-self-test", passed:pass, validStatus:a.status, invalidStatus:b.status, negativeChecks:b.blockers.map(x=>x.code) };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (process.argv.includes("--self-test")) {
    const result=selfTest(); console.log(JSON.stringify(result,null,2)); if(!result.passed) process.exitCode=1;
  } else {
    const i=process.argv.indexOf("--input");
    if(i<0 || !process.argv[i+1]) { console.error("Usage: node phase273-governance-security-exception-monitoring.mjs --input <register.json> | --self-test"); process.exit(2); }
    const root=process.cwd(), file=path.resolve(root,process.argv[i+1]);
    if(file!==root && !file.startsWith(root+path.sep)) { console.error("Input must remain inside repository root"); process.exit(2); }
    try { const result=evaluate(JSON.parse(fs.readFileSync(file,"utf8"))); console.log(JSON.stringify(result,null,2)); if(result.status==="BLOCKED") process.exitCode=2; }
    catch(err) { console.error(err.message); process.exit(2); }
  }
}
