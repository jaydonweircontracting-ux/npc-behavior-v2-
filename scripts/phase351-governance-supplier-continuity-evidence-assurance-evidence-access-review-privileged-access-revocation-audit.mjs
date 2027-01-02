#!/usr/bin/env node
/**
 * Phase 351 — Supplier continuity evidence access review and privileged access audit.
 * Read-only metadata checks; does not query identity providers or revoke permissions.
 */
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const d=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const a=v=>Array.isArray(v)?v:[];
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
  const now=d(nowValue);if(now===null)throw new Error("nowValue must be a valid date");
  const issues=[],access=a(input?.accessGrants),reviews=a(input?.accessReviews),changes=a(input?.accessChanges);
  const grantIds=new Set(),reviewIds=new Set(),changeIds=new Set(),grants=new Map();
  const add=(severity,code,path,message)=>issues.push({severity,code,path,message});
  access.forEach((g,i)=>{
    const p=`accessGrants[${i}]`,id=s(g?.id);
    if(!id)add("BLOCKER","GRANT_ID_MISSING",p,"Access grant requires a stable identifier.");
    else if(grantIds.has(id))add("BLOCKER","GRANT_ID_DUPLICATE",p,`Duplicate grant id: ${id}.`);
    else{grantIds.add(id);grants.set(id,g);}
    if(!s(g?.principalId))add("BLOCKER","PRINCIPAL_MISSING",p,"Identify the user or service principal.");
    if(!s(g?.resourceId))add("BLOCKER","RESOURCE_MISSING",p,"Identify the evidence repository or protected resource.");
    if(!s(g?.role))add("REVIEW","ROLE_MISSING",p,"Record the granted role.");
    if(!s(g?.grantedBy))add("REVIEW","GRANTOR_MISSING",p,"Identify who approved or provisioned access.");
    if(!g?.grantedAt||d(g.grantedAt)===null)add("REVIEW","GRANT_DATE_INVALID",p,"Record a valid grant timestamp.");
    if(g?.privileged===true){
      if(!s(g?.businessJustification))add("BLOCKER","PRIVILEGED_JUSTIFICATION_MISSING",p,"Privileged access requires a documented business justification.");
      if(!s(g?.approvalRef))add("BLOCKER","PRIVILEGED_APPROVAL_MISSING",p,"Privileged access requires an approval reference.");
      if(!g?.expiresAt||d(g.expiresAt)===null)add("BLOCKER","PRIVILEGED_EXPIRY_MISSING",p,"Privileged access requires a valid expiry.");
      else if(d(g.expiresAt)<now&&g?.revoked!==true)add("BLOCKER","PRIVILEGED_ACCESS_EXPIRED",p,"Privileged access is past expiry but is not marked revoked.");
      if(g?.mfaRequired===false)add("BLOCKER","PRIVILEGED_MFA_DISABLED",p,"Privileged access is explicitly marked as not requiring MFA.");
    }
    if(g?.active===true&&g?.lastUsedAt&&d(g.lastUsedAt)===null)add("REVIEW","LAST_USED_DATE_INVALID",p,"lastUsedAt is not a valid date.");
    if(g?.active===true&&g?.lastUsedAt&&d(g.lastUsedAt)<now-90*86400000)add("REVIEW","STALE_ACCESS",p,"Active grant has no recorded use within the last 90 days.");
    if(g?.revoked===true&&!s(g?.revokedAt))add("BLOCKER","REVOCATION_TIMESTAMP_MISSING",p,"Revoked grant lacks a revocation timestamp.");
  });
  reviews.forEach((r,i)=>{
    const p=`accessReviews[${i}]`,id=s(r?.id);
    if(!id)add("BLOCKER","REVIEW_ID_MISSING",p,"Access review requires a stable identifier.");
    else if(reviewIds.has(id))add("BLOCKER","REVIEW_ID_DUPLICATE",p,`Duplicate review id: ${id}.`);
    else reviewIds.add(id);
    if(!s(r?.reviewer))add("REVIEW","REVIEWER_MISSING",p,"Identify the reviewer.");
    if(!s(r?.reviewedAt)||d(r.reviewedAt)===null)add("BLOCKER","REVIEW_DATE_INVALID",p,"Record a valid review date.");
    if(!s(r?.scope))add("REVIEW","REVIEW_SCOPE_MISSING",p,"Define the users, roles and resources in scope.");
    if(!s(r?.outcome))add("REVIEW","REVIEW_OUTCOME_MISSING",p,"Record the recertification or removal decision.");
    if(r?.reviewerIsGrantOwner===true)add("BLOCKER","REVIEW_NOT_INDEPENDENT",p,"Reviewer is marked as the grant owner; independent review is required.");
    const ids=a(r?.grantIds);
    if(!ids.length)add("REVIEW","REVIEW_GRANTS_UNSPECIFIED",p,"Link the grants covered by this review.");
    ids.forEach(gid=>{if(!grants.has(s(gid)))add("BLOCKER","REVIEW_GRANT_UNRESOLVED",p,`Review references unknown grant: ${s(gid)}.`);});
    if(r?.outcome==="revoke"&&!s(r?.changeRef))add("BLOCKER","REVIEW_REVOCATION_UNLINKED",p,"Review calls for revocation but has no linked access-change record.");
  });
  changes.forEach((c,i)=>{
    const p=`accessChanges[${i}]`,id=s(c?.id);
    if(!id)add("BLOCKER","CHANGE_ID_MISSING",p,"Access change requires a stable identifier.");
    else if(changeIds.has(id))add("BLOCKER","CHANGE_ID_DUPLICATE",p,`Duplicate change id: ${id}.`);
    else changeIds.add(id);
    const gid=s(c?.grantId),g=grants.get(gid);
    if(!g)add("BLOCKER","CHANGE_GRANT_UNRESOLVED",p,"Access change references no grant in this input.");
    if(!s(c?.action))add("REVIEW","CHANGE_ACTION_MISSING",p,"Record whether access was granted, changed, suspended or revoked.");
    if(!s(c?.requestedBy))add("REVIEW","CHANGE_REQUESTOR_MISSING",p,"Identify who requested the change.");
    if(!s(c?.approvedBy))add("REVIEW","CHANGE_APPROVER_MISSING",p,"Identify who approved the change.");
    if(!s(c?.completedAt)||d(c.completedAt)===null)add("BLOCKER","CHANGE_COMPLETION_DATE_MISSING",p,"Record a valid completion timestamp.");
    if(!s(c?.evidenceRef))add("BLOCKER","CHANGE_EVIDENCE_MISSING",p,"Link execution evidence or the authoritative identity-system event.");
    if(c?.action==="revoke"&&g?.revoked!==true)add("BLOCKER","REVOCATION_NOT_REFLECTED",p,"Revocation event exists but grant remains marked active/not revoked.");
  });
  reviews.forEach((r,i)=>a(r?.grantIds).forEach(gid=>{
    const g=grants.get(s(gid));
    if(r?.outcome==="revoke"&&g?.revoked!==true&&!s(r?.changeRef))
      add("BLOCKER","REVOKE_DECISION_NOT_ACTIONED",`accessReviews[${i}]`,"Review decision to revoke has neither a linked change nor a revoked grant.");
  }));
  const blockers=issues.filter(x=>x.severity==="BLOCKER").length,reviewItems=issues.filter(x=>x.severity==="REVIEW").length;
  return {schemaVersion:1,phase:351,audit:"supplier-continuity-evidence-access-review-privileged-access-revocation",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":reviewItems?"REVIEW":"PASS",summary:{accessGrants:access.length,accessReviews:reviews.length,accessChanges:changes.length,blockers,reviewItems},issues};
}
function selfTest(){
  const clean=evaluate({accessGrants:[],accessReviews:[],accessChanges:[]});
  if(clean.status!=="PASS"||clean.mutated!==false)throw new Error("empty-register self-test failed");
  const bad=evaluate({accessGrants:[{id:"g1",principalId:"p1",resourceId:"r1",role:"admin",privileged:true,active:true,expiresAt:"2020-01-01",revoked:false,mfaRequired:false}]});
  if(bad.status!=="BLOCKED"||!bad.issues.some(x=>x.code==="PRIVILEGED_ACCESS_EXPIRED"))throw new Error("privileged-expiry self-test failed");
  return {passed:2};
}
function main(argv){
  if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
  const i=argv.indexOf("--input");if(i<0||!argv[i+1])throw new Error("Usage: node phase351...mjs --input <register.json> [--output <report.json>] [--self-test]");
  const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");
  if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);
  if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));
