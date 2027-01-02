#!/usr/bin/env node
import fs from "node:fs";
const a=v=>Array.isArray(v)?v:[];
const s=v=>typeof v==="string"?v.trim():"";
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=Date.parse(nowValue),controls=a(input?.controls),issues=[];
 const add=(severity,code,path,message)=>issues.push({severity,code,path,message});
 const ids=new Set();
 controls.forEach((c,i)=>{
  const p=`controls[${i}]`,id=s(c?.id),owner=s(c?.owner),delegate=s(c?.delegate),reviewer=s(c?.reviewer),approver=s(c?.approver);
  if(!id)add("BLOCKER","CONTROL_ID_MISSING",p+".id","Stable control identifier required.");
  else if(ids.has(id))add("BLOCKER","CONTROL_ID_DUPLICATE",p+".id","Duplicate control identifier.");
  ids.add(id);
  if(!owner)add("BLOCKER","OWNER_MISSING",p+".owner","Accountable control owner is not assigned.");
  if(!s(c?.ownerRole))add("REVIEW","OWNER_ROLE_MISSING",p+".ownerRole","Owner role is not documented.");
  if(c?.delegated===true){
   if(!delegate)add("REVIEW","DELEGATE_MISSING",p+".delegate","Delegated control has no named delegate.");
   if(delegate&&owner&&delegate===owner)add("REVIEW","SELF_DELEGATION",p+".delegate","Delegate and owner are the same person.");
   if(!s(c?.delegationApprovedBy))add("REVIEW","DELEGATION_APPROVAL_MISSING",p+".delegationApprovedBy","Delegation approval reference missing.");
   const exp=c?.delegationExpiresAt?Date.parse(c.delegationExpiresAt):NaN;
   if(!c?.delegationExpiresAt||!Number.isFinite(exp))add("REVIEW","DELEGATION_EXPIRY_INVALID",p+".delegationExpiresAt","Delegation requires a parseable expiry.");
   else if(Number.isFinite(now)&&exp<now)add("BLOCKER","DELEGATION_EXPIRED",p+".delegationExpiresAt","Delegation is past expiry.");
  }
  const required=a(c?.requiredCompetencies).map(s).filter(Boolean),verified=a(c?.verifiedCompetencies).map(s).filter(Boolean);
  if(!required.length)add("REVIEW","COMPETENCIES_UNDEFINED",p+".requiredCompetencies","Required competency criteria are not defined.");
  required.filter(x=>!verified.includes(x)).forEach(x=>add("REVIEW","COMPETENCY_GAP",p+".verifiedCompetencies","No verified competency recorded for "+x+"."));
  if(required.length&&!s(c?.competencyEvidenceRef))add("REVIEW","COMPETENCY_EVIDENCE_MISSING",p+".competencyEvidenceRef","Competency evidence reference missing.");
  if(c?.criticality==="critical"&&(!reviewer||!approver))add("REVIEW","INDEPENDENT_REVIEW_ROLES_MISSING",p,"Critical control should identify reviewer and approver.");
  if(owner&&reviewer&&owner===reviewer)add("REVIEW","OWNER_REVIEWER_CONFLICT",p+".reviewer","Owner is also reviewer.");
  if(owner&&approver&&owner===approver)add("REVIEW","OWNER_APPROVER_CONFLICT",p+".approver","Owner is also approver.");
  if(reviewer&&approver&&reviewer===approver)add("REVIEW","REVIEWER_APPROVER_CONFLICT",p+".approver","Reviewer and approver are the same person.");
 });
 const assignments=a(input?.roleAssignments),roles=new Map();
 assignments.forEach((r,i)=>{const person=s(r?.person),role=s(r?.role).toLowerCase(),control=s(r?.controlId);if(!person||!role||!control){add("REVIEW","ROLE_ASSIGNMENT_INCOMPLETE",`roleAssignments[${i}]`,"Assignment requires person, role, and controlId.");return;}const key=control+"::"+person;if(!roles.has(key))roles.set(key,new Set());roles.get(key).add(role);});
 roles.forEach((set,key)=>{for(const pair of [["performer","approver"],["operator","reviewer"],["requester","approver"],["evidence-preparer","evidence-approver"]])if(set.has(pair[0])&&set.has(pair[1]))add("REVIEW","SOD_CONFLICT","roleAssignments","Person "+key.split("::")[1]+" holds incompatible roles "+pair.join("/")+" for control "+key.split("::")[0]+".");});
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length;
 return {schemaVersion:1,phase:346,audit:"control-ownership-delegation-competency-segregation-of-duties",readOnly:true,mutated:false,evaluatedAt:nowValue,status:blockers?"BLOCKED":issues.length?"REVIEW":"PASS",issues,summary:{controls:controls.length,delegatedControls:controls.filter(c=>c?.delegated===true).length,roleAssignments:assignments.length,blockers,reviewItems:issues.length-blockers}};
}
function selfTest(){const good={controls:[{id:"C1",owner:"A",ownerRole:"Risk owner",requiredCompetencies:["continuity"],verifiedCompetencies:["continuity"],competencyEvidenceRef:"CERT-1"}]};if(evaluate(good).status!=="PASS")throw Error("clean fixture");if(evaluate({controls:[{id:"C1"}]}).status!=="BLOCKED")throw Error("missing owner fixture");}
function main(){const args=process.argv.slice(2);if(args.includes("--self-test")){selfTest();console.log("Phase 346 self-test: PASS");return;}const i=args.indexOf("--input");if(i<0||!args[i+1])throw Error("Usage: --input register.json [--output report.json] [--self-test]");const report=evaluate(JSON.parse(fs.readFileSync(args[i+1],"utf8")));const json=JSON.stringify(report,null,2)+"\n";const o=args.indexOf("--output");if(o>=0&&args[o+1])fs.writeFileSync(args[o+1],json);else process.stdout.write(json);if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],"file:").href)main();
