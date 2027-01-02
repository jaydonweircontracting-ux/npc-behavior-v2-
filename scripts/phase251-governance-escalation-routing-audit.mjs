#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ISO = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$/;
const stamp = v => typeof v === "string" && ISO.test(v) && Number.isFinite(Date.parse(v)) ? Date.parse(v) : NaN;
const textValue = v => typeof v === "string" ? v.trim() : "";
const list = v => Array.isArray(v) ? v : [];

export function evaluate(register) {
  const findings = [];
  const add = (code, severity, at, message) => findings.push({ code, severity, path: at, message });
  const data = register && typeof register === "object" && !Array.isArray(register) ? register : {};
  if (data.schemaVersion !== 1) add("SCHEMA_VERSION_UNSUPPORTED", "BLOCKER", "schemaVersion", "Expected schemaVersion 1.");
  for (const key of ["policies", "routes", "deliveries", "acknowledgements"]) {
    if (!Array.isArray(data[key])) add("REGISTER_SECTION_MISSING", "BLOCKER", key, `Expected ${key} array.`);
  }
  const policies = list(data.policies), routes = list(data.routes), deliveries = list(data.deliveries), acks = list(data.acknowledgements);
  const uniqueMap = (items, section) => {
    const map = new Map();
    items.forEach((item, i) => {
      const id = textValue(item?.id);
      if (!id) add("ID_MISSING", "BLOCKER", `${section}[${i}].id`, "Stable id is required.");
      else if (map.has(id)) add("ID_DUPLICATE", "BLOCKER", `${section}[${i}].id`, `Duplicate id ${id}.`);
      else map.set(id, item);
    });
    return map;
  };
  const policyMap = uniqueMap(policies, "policies");
  const routeMap = uniqueMap(routes, "routes");
  const deliveryMap = uniqueMap(deliveries, "deliveries");
  uniqueMap(acks, "acknowledgements");
  policies.forEach((p, i) => {
    const at = `policies[${i}]`;
    if (!textValue(p?.alertClass) || !textValue(p?.severity)) add("POLICY_CLASS_OR_SEVERITY_MISSING", "BLOCKER", at, "Policy requires alertClass and severity.");
    if (!Array.isArray(p?.escalationSteps) || p.escalationSteps.length === 0) add("ESCALATION_STEPS_MISSING", "BLOCKER", `${at}.escalationSteps`, "At least one escalation step is required.");
    let prior = -1;
    list(p?.escalationSteps).forEach((step, j) => {
      const delay = step?.afterMinutes;
      if (!Number.isFinite(delay) || delay < 0 || delay <= prior) add("ESCALATION_DELAY_INVALID", "BLOCKER", `${at}.escalationSteps[${j}].afterMinutes`, "Escalation delays must be non-negative and strictly increasing.");
      prior = Number.isFinite(delay) ? delay : prior;
      if (!textValue(step?.routeId)) add("ESCALATION_ROUTE_MISSING", "BLOCKER", `${at}.escalationSteps[${j}].routeId`, "Each escalation step requires a route id.");
      else if (!routeMap.has(textValue(step.routeId))) add("ESCALATION_ROUTE_ORPHAN", "BLOCKER", `${at}.escalationSteps[${j}].routeId`, "Escalation step references an unknown route.");
    });
    if (!textValue(p?.owner) || !textValue(p?.reviewedBy)) add("POLICY_OWNERSHIP_MISSING", "BLOCKER", at, "Policy owner and reviewer are required.");
    if (textValue(p?.owner) && textValue(p?.owner) === textValue(p?.reviewedBy)) add("POLICY_REVIEW_SOD_VIOLATION", "BLOCKER", at, "Policy owner and reviewer must be distinct.");
    if (!textValue(p?.version) || !textValue(p?.effectiveAt)) add("POLICY_VERSION_OR_EFFECTIVE_DATE_MISSING", "BLOCKER", at, "Policy version and effectiveAt are required.");
    if (p?.enabled !== true) add("POLICY_NOT_ENABLED", "WARNING", at, "Policy is not marked enabled.");
  });
  routes.forEach((r, i) => {
    const at = `routes[${i}]`;
    if (!textValue(r?.channel) || !textValue(r?.destination)) add("ROUTE_DESTINATION_MISSING", "BLOCKER", at, "Route requires channel and destination.");
    if (!textValue(r?.primaryOwner)) add("ROUTE_OWNER_MISSING", "BLOCKER", at, "Route requires a primary owner.");
    if (r?.enabled !== true) add("ROUTE_DISABLED", "BLOCKER", at, "A referenced escalation route must be enabled.");
    if (r?.testStatus !== "passed") add("ROUTE_DELIVERY_TEST_NOT_PASSED", "WARNING", at, "Record a passed route delivery test.");
  });
  deliveries.forEach((d, i) => {
    const at = `deliveries[${i}]`;
    const routeId = textValue(d?.routeId);
    if (!routeMap.has(routeId)) add("DELIVERY_ROUTE_ORPHAN", "BLOCKER", `${at}.routeId`, "Delivery references an unknown route.");
    if (!textValue(d?.alertId) || !textValue(d?.eventId)) add("DELIVERY_ALERT_OR_EVENT_MISSING", "BLOCKER", at, "Delivery requires alertId and eventId.");
    if (!Number.isFinite(stamp(d?.attemptedAt))) add("DELIVERY_TIMESTAMP_INVALID", "BLOCKER", `${at}.attemptedAt`, "attemptedAt must be UTC ISO-8601.");
    if (!["accepted", "delivered", "failed", "unknown"].includes(textValue(d?.status))) add("DELIVERY_STATUS_INVALID", "BLOCKER", `${at}.status`, "Delivery status must be accepted, delivered, failed, or unknown.");
    if (["failed", "unknown"].includes(textValue(d?.status)) && !textValue(d?.failureReason)) add("DELIVERY_FAILURE_REASON_MISSING", "WARNING", at, "Failed or unknown delivery should include a failure reason.");
    if (d?.status === "delivered" && !textValue(d?.providerReceipt)) add("DELIVERY_RECEIPT_MISSING", "WARNING", at, "Delivered status should include a provider receipt or evidence reference.");
  });
  const ackByDelivery = new Map();
  acks.forEach((a, i) => {
    const at = `acknowledgements[${i}]`, deliveryId = textValue(a?.deliveryId);
    if (!deliveryMap.has(deliveryId)) add("ACK_DELIVERY_ORPHAN", "BLOCKER", `${at}.deliveryId`, "Acknowledgement references an unknown delivery.");
    if (ackByDelivery.has(deliveryId)) add("ACK_DUPLICATE_FOR_DELIVERY", "WARNING", at, "Multiple acknowledgement records reference the same delivery.");
    else ackByDelivery.set(deliveryId, a);
    if (!Number.isFinite(stamp(a?.acknowledgedAt))) add("ACK_TIMESTAMP_INVALID", "BLOCKER", `${at}.acknowledgedAt`, "acknowledgedAt must be UTC ISO-8601.");
    if (!textValue(a?.actor) || !textValue(a?.evidenceReference)) add("ACK_ACTOR_OR_EVIDENCE_MISSING", "BLOCKER", at, "Acknowledgement requires actor and evidence reference.");
  });
  deliveries.forEach((d, i) => {
    if (d?.requiresAcknowledgement !== true) return;
    const ack = ackByDelivery.get(textValue(d.id));
    if (!ack) { add("REQUIRED_ACK_MISSING", "BLOCKER", `deliveries[${i}]`, "Delivery requires acknowledgement but none is recorded."); return; }
    const sent = stamp(d.attemptedAt), acknowledged = stamp(ack.acknowledgedAt);
    if (Number.isFinite(sent) && Number.isFinite(acknowledged) && acknowledged < sent) add("ACK_PRECEDES_DELIVERY", "BLOCKER", `acknowledgements[${ack.id}]`, "Acknowledgement timestamp precedes delivery attempt.");
    const sla = d.acknowledgementSlaMinutes;
    if (Number.isFinite(sla) && sla >= 0 && Number.isFinite(sent) && Number.isFinite(acknowledged) && acknowledged - sent > sla * 60000)
      add("ACK_SLA_BREACHED", "BLOCKER", `acknowledgements[${ack.id}]`, "Acknowledgement exceeded the delivery-specific SLA.");
    if (!Number.isFinite(sla) || sla < 0) add("ACK_SLA_UNDEFINED", "WARNING", `deliveries[${i}].acknowledgementSlaMinutes`, "Define a non-negative acknowledgement SLA.");
  });
  const blockers = findings.filter(f => f.severity === "BLOCKER").length;
  const warnings = findings.filter(f => f.severity === "WARNING").length;
  return { schemaVersion: 1, audit: "GOVERNANCE_ESCALATION_ROUTING_DELIVERY_ACKNOWLEDGEMENT_AUDIT", status: blockers ? "BLOCKED" : "PASS", summary: { policyCount: policies.length, routeCount: routes.length, deliveryCount: deliveries.length, acknowledgementCount: acks.length, blockerCount: blockers, warningCount: warnings }, findings, mutated: false, missingCount: 0 };
}
function insideRoot(value) {
  const p = path.resolve(ROOT, value);
  if (p !== ROOT && !p.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root.");
  return p;
}
function selfTest() {
  const fixture = { schemaVersion: 1, policies: [{ id: "p1", alertClass: "service", severity: "high", escalationSteps: [{ afterMinutes: 0, routeId: "r1" }], owner: "ops", reviewedBy: "security", version: "1", effectiveAt: "2027-01-01T00:00:00Z", enabled: true }], routes: [{ id: "r1", channel: "pager", destination: "oncall", primaryOwner: "ops", enabled: true, testStatus: "passed" }], deliveries: [{ id: "d1", routeId: "r1", alertId: "a1", eventId: "e1", attemptedAt: "2027-01-01T01:00:00Z", status: "delivered", providerReceipt: "rcpt", requiresAcknowledgement: true, acknowledgementSlaMinutes: 10 }], acknowledgements: [{ id: "ack1", deliveryId: "d1", acknowledgedAt: "2027-01-01T01:05:00Z", actor: "oncall", evidenceReference: "EV-1" }] };
  if (evaluate(fixture).status !== "PASS") throw new Error("Valid fixture should PASS.");
  const bad = structuredClone(fixture); bad.acknowledgements = [];
  if (evaluate(bad).status !== "BLOCKED") throw new Error("Missing required acknowledgement should BLOCK.");
  process.stdout.write(JSON.stringify({ status: "PASS", cases: 2 }) + "\n");
}
if (process.argv.includes("--self-test")) selfTest();
else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), inputIndex = args.indexOf("--input"), outputIndex = args.indexOf("--output");
  if (inputIndex < 0 || !args[inputIndex + 1]) { process.stderr.write("Usage: node scripts/phase251-governance-escalation-routing-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exit(2); }
  try {
    const result = evaluate(JSON.parse(fs.readFileSync(insideRoot(args[inputIndex + 1]), "utf8")));
    const out = JSON.stringify(result, null, 2) + "\n";
    if (outputIndex >= 0 && args[outputIndex + 1]) fs.writeFileSync(insideRoot(args[outputIndex + 1]), out);
    else process.stdout.write(out);
    if (result.status !== "PASS") process.exitCode = 1;
  } catch (e) { process.stderr.write(String(e.message || e) + "\n"); process.exit(2); }
}
