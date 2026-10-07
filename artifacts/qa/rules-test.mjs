import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { liveAccess } from '../tbilisi-acres/live-access.mjs';
import { pictureFixture } from '../../tests/helpers/picture-check-fixture.ts';
import { writeFileSync } from 'node:fs';
const output=[],print=console.log;
console.log=(...args)=>{const line=args.join(' ');output.push(line);print(line);writeFileSync('artifacts/qa/stage-2e-check-2.txt',output.join('\n')+'\n');};

// Capture exact production REST writes in an isolated mock, then submit only
// simulated requests to Rules :test. No live draft, ledger or rules release is
// written. The real owner OAuth token is never printed or put in artifacts.
const h = await pictureFixture();
let commits;
try {
  const cuts = (await h.store.snapshot(h.id)).cuts;
  const r = await h.review(cuts.map((c,i)=>({cut_id:c.id,verdict:['recut','ok','doubtful','remove'][i],reason:'სურათი გადასამოწმებელია',...(i===0?{box:{x:.3,y:.25,width:.4,height:.4}}:{})})));
  assert.equal(r.failed,false);
  const done = await h.finish(r.cuts.at(-1));
  const flags = done.stored.draft.drawingConfirmations.filter(f=>[cuts[1].url,done.cuts.at(-1).url].includes(f.image));
  const confirmed = await h.store.confirmPictures(h.id,done.stored.updateTime,flags,[]);
  await h.store.removePicture(h.id,confirmed.updateTime,cuts[2].url);
  await h.store.cleanupCuts(h.id,h.assets);
  commits = [...h.net.commits];
} finally { h.net.restore(); }
const failed = await pictureFixture(1);
try {
  const start=failed.net.commits.length;
  const refused=await failed.review([], {tokens:200000}); assert.equal(refused.failed,true); assert.equal(failed.calls,0);
  await failed.review([], {manual:true,fail:true});
  commits.push(...failed.net.commits.slice(start));
} finally { failed.net.restore(); }
const access = await liveAccess(), project=access.base.match(/projects\/([^/]+)/)[1];
const source={files:[{name:'firestore.rules',content:await readFile('firestore.rules','utf8')}]};
const invoke=async payload=>{
  const response=await fetch(`https://firebaserules.googleapis.com/v1/projects/${project}:test`,{method:'POST',headers:access.headers,body:JSON.stringify(payload)});
  const body=await response.json(); if(!response.ok) throw new Error(`Rules API ${response.status}: ${body.error?.message ?? 'refused'}`); return body;
};
const compiled=await invoke({source});
console.log('Rules API compile:',JSON.stringify(compiled));
assert.ok(!(compiled.issues??[]).some(x=>x.severity==='ERROR'));
const decode=v=>{
  if('timestampValue' in v) return v.timestampValue;
  if('integerValue' in v) return Number(v.integerValue);
  if('doubleValue' in v) return v.doubleValue;
  if('stringValue' in v) return v.stringValue;
  if('booleanValue' in v) return v.booleanValue;
  if('nullValue' in v) return null;
  if('arrayValue' in v) return (v.arrayValue.values??[]).map(decode);
  if('mapValue' in v) return fields(v.mapValue.fields??{});
  throw new Error('Unsupported payload value');
};
const fields=v=>Object.fromEntries(Object.entries(v).map(([k,x])=>[k,decode(x)]));
const cases=[], labels=[];
for(const [ci,commit] of commits.entries()) for(const [wi,w] of commit.writes.entries()) {
  if(!w.update) continue;
  const path=w.update.name.split('/documents/')[1],old=commit.before.get(path),data=fields(w.update.fields);
  for(const transform of w.updateTransforms??[]) {assert.equal(transform.setToServerValue,'REQUEST_TIME');data[transform.fieldPath]=commit.requestTime;}
  for(const [uid,expectation] of [['broker','ALLOW'],['other-broker','DENY']]) {
    const request={path:`/databases/(default)/documents/${path}`,method:old?'update':'create',auth:{uid,token:{admin:true}},time:commit.requestTime,resource:{data}};
    const functionMocks=[{function:'exists',args:[{anyValue:{}}],result:{value:!!old}}];
    cases.push({expectation,request,...(old?{resource:{data:fields(old.fields)}}:{}),functionMocks});
    labels.push(`${ci+1}.${wi+1} ${path.split('/')[0]} ${old?'update':'create'} ${uid} ${expectation}`);
  }
  if(path.startsWith('projectDrafts/')) {
    const stale=structuredClone(cases.at(-2)); stale.expectation='DENY';stale.request.resource.data.updatedAt='2020-01-01T00:00:00Z';
    cases.push(stale);labels.push(`${ci+1}.${wi+1} projectDrafts stale updatedAt DENY`);
  }
}
for(let offset=0;offset<cases.length;offset+=20) {
  const result=await invoke({source,testSuite:{testCases:cases.slice(offset,offset+20)}});
  await writeFile('artifacts/qa/rules-test-last-result.json',JSON.stringify(result,null,2));
  for(const [i,r] of (result.testResults??[]).entries()) {console.log(`${labels[offset+i]}: ${r.state}`); if(r.state!=='SUCCESS') console.log(JSON.stringify(r));assert.equal(r.state,'SUCCESS');}
  assert.equal(result.testResults?.length,Math.min(20,cases.length-offset));
}
console.log(`Rules simulations passed: ${cases.length}; exact captured REST payloads; owner ALLOW, other broker DENY; no live writes or deployment.`);
