#!/usr/bin/env node
/**
 * Phase 354 — Security incident response, containment, recovery and lessons learned.
 * Read-only metadata audit. Does not access incident systems or execute response actions.
 */
import fs from "node:fs";
const s=v=>typeof v==="string"?v.trim():"";
const dt=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null;};
const arr=v=>Array.isArray(v)?v:[];
export function evaluate(input,nowValue="2027-01-02T00:00:00.000Z"){
 const now=dt(nowValue);if(now===null)throw new Error("nowValue must be a valid date");
 const issues=[],incidents=arr(input?.incidents),playbooks=arr(input?.playbooks),recoveries=arr(input?.recoveries),actions=arr(input?.correctiveActions);
 const ids={incident:new Set(),playbook:new Set(),recovery:new Set(),action:new Set()};
 const unique=(obj,set,path,code)=>{const id=s(obj?.id);if(!id)issues.push({severity:"BLOCKER",code:code+"_ID_MISSING",path,message:"Record requires a stable identifier."});else if(set.has(id))issues.push({severity:"BLOCKER",code:code+"_ID_DUPLICATE",path,message:"Identifier is duplicated: "+id+"."});else set.add(id);return id;};
 const add=(severity,code,path,message)=>issues.push({severity,code,path,message});
 const playbookIds=new Set();
 playbooks.forEach((p,i)=>{const path=`playbooks[${i}]`,id=unique(p,ids.playbook,path,"PLAYBOOK");if(id)playbookIds.add(id);
  if(!s(p?.incidentType)||!s(p?.owner))add("REVIEW","PLAYBOOK_SCOPE_OR_OWNER_MISSING",path,"Document incident type and accountable playbook owner.");
  if(!s(p?.severityCriteria))add("REVIEW","CLASSIFICATION_CRITERIA_MISSING",path,"Document incident severity and classification criteria.");
  if(!s(p?.escalationPath))add("REVIEW","ESCALATION_PATH_MISSING",path,"Document escalation contacts and decision authority.");
  if(!s(p?.communicationPlan))add("REVIEW","COMMUNICATION_PLAN_MISSING",path,"Document internal and supplier notification procedures.");
  if(p?.tested!==true)add("REVIEW","PLAYBOOK_NOT_TESTED",path,"Record a tabletop or operational exercise.");
  if(p?.tested===true&&!s(p?.lastTestedAt))add("REVIEW","PLAYBOOK_TEST_DATE_MISSING",path,"Record the latest playbook exercise date.");
 });
 const incidentIds=new Set();
 incidents.forEach((x,i)=>{const path=`incidents[${i}]`,id=unique(x,ids.incident,path,"INCIDENT");if(id)incidentIds.add(id);
  if(!s(x?.title)||!s(x?.category))add("REVIEW","INCIDENT_CLASSIFICATION_INCOMPLETE",path,"Record incident title and category.");
  if(!s(x?.severity))add("REVIEW","INCIDENT_SEVERITY_MISSING",path,"Assign a severity using documented criteria.");
  if(!s(x?.detectedAt)||dt(x.detectedAt)===null)add("BLOCKER","INCIDENT_DETECTION_TIME_INVALID",path,"Record a valid detection timestamp.");
  if(!s(x?.incidentLead))add("BLOCKER","INCIDENT_LEAD_MISSING",path,"Assign an incident lead.");
  if(!s(x?.playbookId)||!playbookIds.has(s(x.playbookId)))add("REVIEW","INCIDENT_PLAYBOOK_UNLINKED",path,"Link the applicable response playbook.");
  if(!s(x?.status))add("REVIEW","INCIDENT_STATUS_MISSING",path,"Record the current incident status.");
  if(["open","investigating","contained","recovering"].includes(s(x?.status).toLowerCase())){
   if(!s(x?.containmentDecisionRef))add("BLOCKER","CONTAINMENT_DECISION_MISSING",path,"Active incident lacks a documented containment decision.");
   if(!s(x?.communicationsRef))add("REVIEW","INCIDENT_COMMUNICATIONS_MISSING",path,"Link internal and affected-supplier communication records.");
  }
  if(["closed","resolved"].includes(s(x?.status).toLowerCase())){
   for(const [field,code,label] of [["rootCauseRef","ROOT_CAUSE_EVIDENCE_MISSING","root-cause analysis"],["recoveryApprovalRef","RECOVERY_APPROVAL_MISSING","recovery approval"],["restorationEvidenceRef","RESTORATION_EVIDENCE_MISSING","service restoration evidence"],["postIncidentReviewRef","POST_INCIDENT_REVIEW_MISSING","post-incident review"]])if(!s(x?.[field]))add("BLOCKER",code,path,"Closed incident lacks "+label+" reference.");
   if(!s(x?.closedAt)||dt(x.closedAt)===null)add("BLOCKER","INCIDENT_CLOSURE_TIME_INVALID",path,"Closed incident requires a valid closure timestamp.");
  }
  if(x?.notificationRequired===true&&!s(x?.notificationEvidenceRef))add("BLOCKER","REQUIRED_NOTIFICATION_UNPROVEN",path,"Required notification has no evidence reference.");
  if(x?.supplierImpact===true&&!s(x?.supplierImpactAssessmentRef))add("REVIEW","SUPPLIER_IMPACT_ASSESSMENT_MISSING",path,"Record supplier impact and continuity implications.");
 });
 recoveries.forEach((r,i)=>{const path=`recoveries[${i}]`;unique(r,ids.recovery,path,"RECOVERY");
  if(!s(r?.incidentId)||!incidentIds.has(s(r.incidentId)))add("BLOCKER","RECOVERY_INCIDENT_UNRESOLVED",path,"Recovery record references an unknown incident.");
  if(!s(r?.service)||!s(r?.owner))add("REVIEW","RECOVERY_SCOPE_OR_OWNER_MISSING",path,"Identify service restored and accountable recovery owner.");
  if(!s(r?.authorizedBy)||!s(r?.authorizationRef))add("BLOCKER","RECOVERY_AUTHORIZATION_MISSING",path,"Recovery requires an identifiable authorizer and approval evidence.");
  if(!s(r?.validationRef))add("BLOCKER","RECOVERY_VALIDATION_MISSING",path,"Link validation evidence for restored service.");
  if(!s(r?.restoredAt)||dt(r.restoredAt)===null)add("REVIEW","RESTORATION_TIME_MISSING",path,"Record a valid restoration timestamp.");
  if(r?.dataIntegrityVerified!==true)add("BLOCKER","DATA_INTEGRITY_NOT_VERIFIED",path,"Recovery record does not confirm data-integrity verification.");
 });
 actions.forEach((a,i)=>{const path=`correctiveActions[${i}]`;unique(a,ids.action,path,"ACTION");
  if(!s(a?.incidentId)||!incidentIds.has(s(a.incidentId)))add("REVIEW","ACTION_INCIDENT_UNRESOLVED",path,"Corrective action does not link to a known incident.");
  if(!s(a?.finding)||!s(a?.owner))add("REVIEW","ACTION_FINDING_OR_OWNER_MISSING",path,"Record the lesson/finding and accountable owner.");
  if(!s(a?.dueAt)||dt(a.dueAt)===null)add("REVIEW","ACTION_DUE_DATE_MISSING",path,"Record a valid corrective-action due date.");
  else if(!["closed","verified"].includes(s(a?.status).toLowerCase())&&dt(a.dueAt)<now)add("BLOCKER","CORRECTIVE_ACTION_OVERDUE",path,"Open corrective action is past due.");
  if(["closed","verified"].includes(s(a?.status).toLowerCase())&&!s(a?.effectivenessEvidenceRef))add("BLOCKER","ACTION_EFFECTIVENESS_UNPROVEN",path,"Closed action lacks effectiveness-verification evidence.");
  if(!s(a?.status))add("REVIEW","ACTION_STATUS_MISSING",path,"Record corrective-action status.");
 });
 const blockers=issues.filter(x=>x.severity==="BLOCKER").length,reviews=issues.filter(x=>x.severity==="REVIEW").length;
 return {schemaVersion:1,phase:354,audit:"supplier-continuity-security-incident-response-containment-recovery-lessons-learned",readOnly:true,mutated:false,evaluatedAt:new Date(now).toISOString(),status:blockers?"BLOCKED":reviews?"REVIEW":"PASS",summary:{playbooks:playbooks.length,incidents:incidents.length,recoveries:recoveries.length,correctiveActions:actions.length,blockers,reviewItems:reviews},issues};
}
function selfTest(){
 const empty=evaluate({});if(empty.status!=="PASS"||empty.mutated!==false)throw new Error("empty-register test failed");
 const sample=evaluate({playbooks:[{id:"pb",incidentType:"security",owner:"team"}],incidents:[{id:"i",title:"x",category:"security",severity:"high",detectedAt:"2027-01-01T00:00:00Z",incidentLead:"lead",playbookId:"pb",status:"closed",closedAt:"2027-01-01T01:00:00Z"}]});
 if(sample.status!=="BLOCKED"||!sample.issues.some(x=>x.code==="RECOVERY_APPROVAL_MISSING"))throw new Error("closed-incident evidence test failed");
 return {passed:2};
}
function main(argv){
 if(argv.includes("--self-test")){process.stdout.write(JSON.stringify(selfTest(),null,2)+"\n");return;}
 const i=argv.indexOf("--input");if(i<0||!argv[i+1])throw new Error("Usage: node phase354...mjs --input <register.json> [--output <report.json>] [--self-test]");
 const report=evaluate(JSON.parse(fs.readFileSync(argv[i+1],"utf8"))),out=JSON.stringify(report,null,2)+"\n",o=argv.indexOf("--output");
 if(o>=0&&argv[o+1])fs.writeFileSync(argv[o+1],out);else process.stdout.write(out);
 if(report.status==="BLOCKED")process.exitCode=2;else if(report.status==="REVIEW")process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main(process.argv.slice(2));
