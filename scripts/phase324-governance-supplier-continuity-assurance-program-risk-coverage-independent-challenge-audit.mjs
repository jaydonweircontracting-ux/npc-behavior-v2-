#!/usr/bin/env node
/**
 * Phase 324 — Supplier continuity assurance-program risk coverage and independent challenge.
 * Deterministic, read-only audit of a supplied assurance plan.
 */
import fs from 'node:fs';
const A=v=>Array.isArray(v)?v:[];
const S=v=>typeof v==='string'?v.trim():'';
const P=v=>S(v).length>0;
export function evaluate(input){
 const issues=[]; const add=(code,severity,path,message)=>issues.push({code,severity,path,message});
 if(!input||typeof input!=='object'||Array.isArray(input)){add('INPUT_INVALID','BLOCKER','$','Input must be a JSON object.');return result(issues);}
 const program=input.program&&typeof input.program==='object'?input.program:{};
 const risks=A(input.risks), controls=A(input.controls), plan=A(input.assurancePlan), reviews=A(input.independentReviews), evidence=A(input.evidence);
 const ev=new Map();
 evidence.forEach((e,i)=>{const p=`evidence[${i}]`;if(!P(e?.id))add('EVIDENCE_ID_MISSING','BLOCKER',p,'Evidence id is required.');else if(ev.has(S(e.id)))add('EVIDENCE_ID_DUPLICATE','BLOCKER',p,'Evidence ids must be unique.');else ev.set(S(e.id),e);if(!P(e?.uri)&&!P(e?.reference))add('EVIDENCE_REFERENCE_MISSING','REVIEW',p,'Evidence needs a retrievable reference.');});
 const link=(id,p)=>{if(!P(id))add('EVIDENCE_LINK_MISSING','BLOCKER',p,'Evidence link is required.');else if(!ev.has(S(id)))add('EVIDENCE_LINK_UNRESOLVED','BLOCKER',p,'Evidence id does not resolve.');else if(ev.get(S(id))?.verified!==true)add('EVIDENCE_UNVERIFIED','REVIEW',p,'Evidence is not marked verified.');};
 for(const f of ['name','owner','periodStart','periodEnd','riskAppetiteReference'])if(!P(program[f]))add('PROGRAM_FIELD_MISSING','BLOCKER','program.'+f,`Program ${f} is missing.`);
 if(!risks.length)add('RISK_REGISTER_EMPTY','BLOCKER','risks','Risk register is empty.');
 risks.forEach((r,i)=>{const p=`risks[${i}]`;for(const f of ['id','description','owner','rating','treatment'])if(!P(r?.[f]))add('RISK_FIELD_MISSING','BLOCKER',p+'.'+f,`Risk ${f} is missing.`);if(r?.reviewed!==true)add('RISK_NOT_REVIEWED','BLOCKER',p,'Risk has not been reviewed for the assurance period.');});
 if(!controls.length)add('CONTROL_INVENTORY_EMPTY','BLOCKER','controls','Control inventory is empty.');
 controls.forEach((c,i)=>{const p=`controls[${i}]`;for(const f of ['id','description','owner','riskId','frequency'])if(!P(c?.[f]))add('CONTROL_FIELD_MISSING','BLOCKER',p+'.'+f,`Control ${f} is missing.`);if(!risks.some(r=>r?.id===c?.riskId))add('CONTROL_RISK_UNMAPPED','BLOCKER',p+'.riskId','Control does not map to a known risk.');if(c?.designAssessmentComplete!==true)add('CONTROL_DESIGN_NOT_ASSESSED','REVIEW',p,'Control design assessment is incomplete.');});
 if(!plan.length)add('ASSURANCE_PLAN_EMPTY','BLOCKER','assurancePlan','No assurance activities are scheduled.');
 plan.forEach((a,i)=>{const p=`assurancePlan[${i}]`;for(const f of ['id','controlId','method','assessor','dueDate','scope'])if(!P(a?.[f]))add('ASSURANCE_ACTIVITY_FIELD_MISSING','BLOCKER',p+'.'+f,`Assurance activity ${f} is missing.`);if(!controls.some(c=>c?.id===a?.controlId))add('ASSURANCE_CONTROL_UNMAPPED','BLOCKER',p+'.controlId','Assurance activity does not map to a known control.');if(a?.independent!==true)add('ASSESSOR_INDEPENDENCE_UNCONFIRMED','BLOCKER',p,'Assessor independence is not confirmed.');if(a?.status!=='complete')add('ASSURANCE_ACTIVITY_INCOMPLETE','REVIEW',p,'Assurance activity is not complete.');link(a?.evidenceId,p+'.evidenceId');});
 if(!reviews.length)add('INDEPENDENT_REVIEW_EMPTY','BLOCKER','independentReviews','Independent challenge/review records are absent.');
 reviews.forEach((r,i)=>{const p=`independentReviews[${i}]`;for(const f of ['id','reviewer','date','scope','conclusion'])if(!P(r?.[f]))add('INDEPENDENT_REVIEW_FIELD_MISSING','BLOCKER',p+'.'+f,`Independent review ${f} is missing.`);if(r?.conflictDeclared!==true)add('REVIEW_CONFLICT_DECLARATION_MISSING','BLOCKER',p,'Reviewer conflict-of-interest declaration is absent.');if(r?.managementResponse!==true)add('MANAGEMENT_RESPONSE_MISSING','REVIEW',p,'Management response to independent challenge is not recorded.');link(r?.evidenceId,p+'.evidenceId');});
 const mapped=new Set(controls.map(c=>c?.riskId).filter(P));
 risks.forEach((r,i)=>{if(P(r?.id)&&!mapped.has(r.id))add('RISK_WITHOUT_CONTROL','BLOCKER',`risks[${i}]`,'Risk has no mapped control.');});
 const planned=new Set(plan.map(a=>a?.controlId).filter(P));
 controls.forEach((c,i)=>{if(P(c?.id)&&!planned.has(c.id))add('CONTROL_WITHOUT_ASSURANCE','BLOCKER',`controls[${i}]`,'Control has no scheduled assurance activity.');});
 return result(issues);
}
function result(issues){const b=issues.filter(x=>x.severity==='BLOCKER').length,r=issues.filter(x=>x.severity==='REVIEW').length;return{schemaVersion:1,readOnly:true,mutated:false,status:b?'BLOCKED':r?'REVIEW':'PASS',issues,summary:{issueCount:issues.length,blockerCount:b,reviewCount:r}};}
function parse(argv){const o={};for(let i=0;i<argv.length;i++){if(argv[i]==='--input')o.input=argv[++i];else if(argv[i]==='--output')o.output=argv[++i];else if(argv[i]==='--self-test')o.selfTest=true;else throw Error('Unknown argument: '+argv[i]);}return o;}
if(import.meta.url===new URL(process.argv[1],'file:').href){try{const a=parse(process.argv.slice(2));if(a.selfTest){const r=evaluate({});if(r.status!=='BLOCKED'||!r.summary.blockerCount)process.exitCode=1;else process.stdout.write('PASS: empty program is conservatively blocked.\\n');}else{if(!a.input)throw Error('Usage: node phase324-*.mjs --input assurance-plan.json [--output report.json]');const r=evaluate(JSON.parse(fs.readFileSync(a.input,'utf8'))),s=JSON.stringify(r,null,2)+'\\n';if(a.output)fs.writeFileSync(a.output,s);else process.stdout.write(s);if(r.status==='BLOCKED')process.exitCode=2;else if(r.status==='REVIEW')process.exitCode=1;}}catch(e){process.stderr.write(String(e?.message??e)+'\\n');process.exitCode=2;}}
