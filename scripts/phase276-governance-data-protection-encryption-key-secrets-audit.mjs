#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const present = v => typeof v === "string" && v.trim().length > 0;
const validDate = v => Number.isFinite(Date.parse(v));
function add(issues, code, severity, message, ref) { issues.push({ code, severity, message, ...(ref ? { ref } : {}) }); }

export function evaluate(input, at = new Date()) {
  const issues = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { schemaVersion: 1, readOnly: true, mutated: false, status: "BLOCKED", summary: { issues: 1 }, issues: [{ code: "REGISTER_INVALID", severity: "critical", message: "Input must be a JSON object." }] };
  }
  const dataStores = Array.isArray(input.dataStores) ? input.dataStores : [];
  const keys = Array.isArray(input.keys) ? input.keys : [];
  const secrets = Array.isArray(input.secrets) ? input.secrets : [];
  const certificates = Array.isArray(input.certificates) ? input.certificates : [];
  const backups = Array.isArray(input.backups) ? input.backups : [];
  const accessEvents = Array.isArray(input.keyAccessEvents) ? input.keyAccessEvents : [];
  const exceptions = Array.isArray(input.exceptions) ? input.exceptions : [];
  if (!dataStores.length) add(issues, "DATA_STORE_REGISTER_EMPTY", "critical", "No data-store or data-processing records were supplied.");

  const storeIds = new Set();
  for (const d of dataStores) {
    const id = d?.id;
    if (!present(id)) { add(issues, "DATA_STORE_ID_MISSING", "high", "Data-store record lacks a stable identifier."); continue; }
    if (storeIds.has(id)) add(issues, "DATA_STORE_ID_DUPLICATE", "high", "Data-store identifier is duplicated.", id);
    storeIds.add(id);
    if (!present(d.owner) || !present(d.dataClassification)) add(issues, "DATA_STORE_GOVERNANCE_INCOMPLETE", "high", "Data-store owner or classification is missing.", id);
    if (d.encryptionRequired === true && d.encryptionAtRest !== true) add(issues, "ENCRYPTION_AT_REST_MISSING", "critical", "Required at-rest encryption is not evidenced as enabled.", id);
    if (d.encryptionInTransitRequired === true && d.encryptionInTransit !== true) add(issues, "ENCRYPTION_IN_TRANSIT_MISSING", "critical", "Required in-transit encryption is not evidenced as enabled.", id);
    if (d.sensitive === true && !present(d.encryptionKeyId)) add(issues, "SENSITIVE_STORE_KEY_UNLINKED", "high", "Sensitive data store has no linked encryption key identifier.", id);
    if (d.crossBorder === true && !present(d.transferAssessmentRef)) add(issues, "CROSS_BORDER_ASSESSMENT_MISSING", "high", "Cross-border data store lacks transfer assessment evidence.", id);
    if (d.retentionRequired === true && !present(d.retentionPolicyRef)) add(issues, "RETENTION_POLICY_MISSING", "medium", "Data store lacks retention policy evidence.", id);
  }

  const keyIds = new Set();
  for (const k of keys) {
    const id = k?.id;
    if (!present(id)) { add(issues, "KEY_ID_MISSING", "high", "Cryptographic key lacks a stable identifier."); continue; }
    if (keyIds.has(id)) add(issues, "KEY_ID_DUPLICATE", "high", "Cryptographic key identifier is duplicated.", id);
    keyIds.add(id);
    if (!present(k.owner) || !present(k.purpose)) add(issues, "KEY_OWNERSHIP_PURPOSE_MISSING", "high", "Key owner or purpose is missing.", id);
    if (!present(k.algorithm) || !present(k.status)) add(issues, "KEY_CONFIGURATION_INCOMPLETE", "high", "Key algorithm or lifecycle status is missing.", id);
    if (k.status === "active" && !present(k.rotationCadenceDays)) add(issues, "KEY_ROTATION_POLICY_MISSING", "high", "Active key has no rotation cadence.", id);
    if (k.status === "active" && !validDate(k.lastRotatedAt)) add(issues, "KEY_ROTATION_DATE_MISSING", "high", "Active key has no valid last-rotation timestamp.", id);
    else if (k.status === "active" && validDate(k.lastRotatedAt) && Number.isFinite(Number(k.rotationCadenceDays)) && at.getTime() - Date.parse(k.lastRotatedAt) > Number(k.rotationCadenceDays) * 86400000) add(issues, "KEY_ROTATION_OVERDUE", "high", "Active key rotation is overdue.", id);
    if (k.status === "active" && k.accessReviewRequired === true && !validDate(k.accessReviewedAt)) add(issues, "KEY_ACCESS_REVIEW_MISSING", "high", "Key access review is missing.", id);
    if (k.status === "active" && k.backupRequired === true && k.recoveryTested !== true) add(issues, "KEY_RECOVERY_UNTESTED", "high", "Required key recovery has not been evidenced as tested.", id);
  }
  for (const d of dataStores) if (present(d?.encryptionKeyId) && !keyIds.has(d.encryptionKeyId)) add(issues, "DATA_STORE_KEY_UNKNOWN", "high", "Data store references an unknown encryption key.", d.id);

  const secretIds = new Set();
  for (const s of secrets) {
    const id = s?.id;
    if (!present(id)) { add(issues, "SECRET_ID_MISSING", "high", "Secret record lacks a stable identifier."); continue; }
    if (secretIds.has(id)) add(issues, "SECRET_ID_DUPLICATE", "high", "Secret identifier is duplicated.", id);
    secretIds.add(id);
    if (!present(s.owner) || !present(s.storageLocation)) add(issues, "SECRET_CUSTODY_INCOMPLETE", "high", "Secret owner or approved storage location is missing.", id);
    if (s.approvedVault === false) add(issues, "SECRET_OUTSIDE_APPROVED_VAULT", "critical", "Secret is recorded outside an approved vault.", id);
    if (s.exposed === true && s.status !== "rotated") add(issues, "EXPOSED_SECRET_NOT_ROTATED", "critical", "Exposed secret is not recorded as rotated.", id);
    if (s.status === "active" && !validDate(s.lastRotatedAt)) add(issues, "SECRET_ROTATION_DATE_MISSING", "high", "Active secret lacks last-rotation timestamp.", id);
    else if (s.status === "active" && validDate(s.lastRotatedAt) && Number.isFinite(Number(s.rotationCadenceDays)) && at.getTime() - Date.parse(s.lastRotatedAt) > Number(s.rotationCadenceDays) * 86400000) add(issues, "SECRET_ROTATION_OVERDUE", "high", "Active secret rotation is overdue.", id);
    if (s.status === "active" && !present(s.rotationCadenceDays)) add(issues, "SECRET_ROTATION_POLICY_MISSING", "medium", "Active secret has no declared rotation cadence.", id);
  }

  for (const c of certificates) {
    if (!present(c?.id)) add(issues, "CERTIFICATE_ID_MISSING", "high", "Certificate record lacks a stable identifier.");
    if (!validDate(c?.expiresAt)) add(issues, "CERTIFICATE_EXPIRY_MISSING", "high", "Certificate expiry is missing or invalid.", c?.id);
    else {
      const days = (Date.parse(c.expiresAt) - at.getTime()) / 86400000;
      if (days <= 0) add(issues, "CERTIFICATE_EXPIRED", "critical", "Certificate has expired.", c.id);
      else if (days <= Number(input.certificateWarningDays ?? 30)) add(issues, "CERTIFICATE_EXPIRING", "high", "Certificate is within the configured expiry warning window.", c.id);
    }
    if (!present(c.owner) || !present(c.renewalOwner)) add(issues, "CERTIFICATE_OWNERSHIP_MISSING", "high", "Certificate owner or renewal owner is missing.", c?.id);
  }

  for (const b of backups) {
    if (!present(b?.id) || !present(b?.dataStoreId)) add(issues, "BACKUP_RECORD_INCOMPLETE", "high", "Backup record lacks identifier or data-store link.", b?.id);
    if (!storeIds.has(b?.dataStoreId)) add(issues, "BACKUP_DATA_STORE_UNKNOWN", "high", "Backup references an unknown data store.", b?.id);
    if (b?.encryptionRequired === true && b?.encrypted !== true) add(issues, "BACKUP_ENCRYPTION_MISSING", "critical", "Required backup encryption is not evidenced.", b?.id);
    if (!validDate(b?.lastRestoreTestAt)) add(issues, "BACKUP_RESTORE_TEST_MISSING", "high", "Backup restore test date is missing or invalid.", b?.id);
    else if (at.getTime() - Date.parse(b.lastRestoreTestAt) > Number(b.restoreTestCadenceDays ?? 365) * 86400000) add(issues, "BACKUP_RESTORE_TEST_OVERDUE", "high", "Backup restore test is outside its cadence.", b?.id);
    if (b?.sensitive === true && !present(b?.keyId)) add(issues, "BACKUP_KEY_LINK_MISSING", "high", "Sensitive backup has no linked encryption key.", b?.id);
    else if (present(b?.keyId) && !keyIds.has(b.keyId)) add(issues, "BACKUP_KEY_UNKNOWN", "high", "Backup references an unknown encryption key.", b?.id);
  }

  for (const e of accessEvents) {
    if (!present(e?.keyId) || !keyIds.has(e.keyId)) add(issues, "KEY_ACCESS_UNKNOWN_KEY", "high", "Key access event references an unknown key.", e?.id);
    if (!present(e?.actor) || !validDate(e?.occurredAt)) add(issues, "KEY_ACCESS_AUDIT_INCOMPLETE", "high", "Key access event lacks actor or timestamp.", e?.id);
    if (e?.privileged === true && !present(e?.approvalRef)) add(issues, "KEY_PRIVILEGED_ACCESS_UNAPPROVED", "high", "Privileged key access lacks approval evidence.", e?.id);
  }

  for (const e of exceptions) {
    if (!present(e?.scope) || !present(e?.owner) || !present(e?.approver) || !present(e?.rationale)) add(issues, "DATA_PROTECTION_EXCEPTION_INCOMPLETE", "high", "Exception lacks scope, owner, approver, or rationale.", e?.id);
    if (!validDate(e?.expiresAt)) add(issues, "DATA_PROTECTION_EXCEPTION_EXPIRY_MISSING", "high", "Exception expiry is missing or invalid.", e?.id);
    else if (Date.parse(e.expiresAt) <= at.getTime()) add(issues, "DATA_PROTECTION_EXCEPTION_EXPIRED", "high", "Data-protection exception has expired.", e?.id);
  }

  const critical = issues.filter(x => x.severity === "critical").length;
  const high = issues.filter(x => x.severity === "high").length;
  return { schemaVersion: 1, readOnly: true, mutated: false, status: critical || high ? "BLOCKED" : "PASS", evaluatedAt: at.toISOString(), summary: { dataStores: dataStores.length, keys: keys.length, secrets: secrets.length, certificates: certificates.length, backups: backups.length, keyAccessEvents: accessEvents.length, exceptions: exceptions.length, issues: issues.length, critical, high }, issues };
}

function selfTest() {
  const fixture = {
    dataStores: [{ id: "store-a", owner: "data-team", dataClassification: "internal", encryptionRequired: true, encryptionAtRest: true, encryptionInTransitRequired: true, encryptionInTransit: true, sensitive: true, encryptionKeyId: "key-a" }],
    keys: [{ id: "key-a", owner: "security", purpose: "store-a encryption", algorithm: "AES-256", status: "active", rotationCadenceDays: 365, lastRotatedAt: "2026-12-01T00:00:00Z" }],
    secrets: [{ id: "secret-a", owner: "platform", storageLocation: "vault/team-a", approvedVault: true, status: "active", rotationCadenceDays: 90, lastRotatedAt: "2026-12-15T00:00:00Z" }],
    certificates: [{ id: "cert-a", owner: "platform", renewalOwner: "platform", expiresAt: "2027-06-01T00:00:00Z" }],
    backups: [{ id: "backup-a", dataStoreId: "store-a", encryptionRequired: true, encrypted: true, lastRestoreTestAt: "2026-12-01T00:00:00Z", restoreTestCadenceDays: 365, sensitive: true, keyId: "key-a" }]
  };
  const good = evaluate(fixture, new Date("2027-01-01T00:00:00Z"));
  if (good.status !== "PASS" || good.summary.issues !== 0) throw new Error("valid fixture failed");
  const bad = evaluate({ dataStores: [{ id: "store-b", owner: "ops", dataClassification: "restricted", encryptionRequired: true, encryptionAtRest: false }], keys: [], secrets: [{ id: "secret-b", owner: "ops", storageLocation: "plaintext file", approvedVault: false, exposed: true, status: "active" }] }, new Date("2027-01-01T00:00:00Z"));
  if (bad.status !== "BLOCKED" || !bad.issues.some(x => x.code === "ENCRYPTION_AT_REST_MISSING") || !bad.issues.some(x => x.code === "EXPOSED_SECRET_NOT_ROTATED")) throw new Error("negative fixture failed");
  return { validFixture: good.status, negativeFixture: bad.status };
}
function confined(arg) {
  const resolved = path.resolve(ROOT, arg);
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) throw new Error("Path must remain inside repository root.");
  return resolved;
}
if (process.argv.includes("--self-test")) process.stdout.write(JSON.stringify({ selfTest: "PASS", ...selfTest() }, null, 2) + "\n");
else {
  const i = process.argv.indexOf("--input");
  if (i < 0 || !process.argv[i + 1]) { process.stderr.write("Usage: node scripts/phase276-governance-data-protection-encryption-key-secrets-audit.mjs --input <register.json> [--output <report.json>]\n"); process.exitCode = 2; }
  else try {
    const report = evaluate(JSON.parse(fs.readFileSync(confined(process.argv[i + 1]), "utf8")));
    const o = process.argv.indexOf("--output");
    if (o >= 0 && process.argv[o + 1]) fs.writeFileSync(confined(process.argv[o + 1]), JSON.stringify(report, null, 2) + "\n");
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (report.status !== "PASS") process.exitCode = 1;
  } catch (error) { process.stderr.write(String(error?.stack || error) + "\n"); process.exitCode = 2; }
}
