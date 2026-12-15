import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../server/store.mjs';
import {createRemoteStore} from '../server/remote-store.mjs';
import {resolvePublisher} from '../server/publisher-auto.mjs';
import {createPublisherSDK} from '../server/publisher-sdk.mjs';
import {isPipelineCompanyOrigin,publisherOriginAllowed,PIPELINE_APP_ORIGIN} from '../server/pipeline-tenants.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('Pipeline company scope is HTTPS single-label tenant domains only',()=>{
 for(const x of ['https://brndwrx.pipeline.business','https://new-company.pipeline.business',PIPELINE_APP_ORIGIN])assert.ok(isPipelineCompanyOrigin(x));
 for(const x of ['https://pipeline.business','https://www.pipeline.business','http://new.pipeline.business','https://new.pipeline.business:444','https://new.pipeline.business.evil.com','https://a.b.pipeline.business','https://new.pipeline.business/path','null'])assert.equal(isPipelineCompanyOrigin(x),false,x);
 assert.equal(publisherOriginAllowed('https://sidestreetguides.com','https://new.pipeline.business'),false);
});
for(const remote of [false,true])test(`${remote?'remote':'local'} new company reuses App inventory without registration or new campaigns`,async t=>{
 const dir=mkdtempSync(join(tmpdir(),'max-tenant-'));
 const s=remote?await createRemoteStore({url:'file:'+join(dir,'data.sqlite')}):createStore(':memory:');t.after(()=>{s.close();rmSync(dir,{recursive:true,force:true});});
 const app=await s.addPublisher({name:'Pipeline App',origin:PIPELINE_APP_ORIGIN,region:'Other',category:'Business'});
 await s.addPublisher({name:'Old tenant record',origin:'https://brndwrx.pipeline.business',region:'Other',category:'Business'});
 const slot=await s.addPlacement({publisherId:app.id,name:'Dashboard leaderboard header',width:728,height:90});
 const sdk=createPublisherSDK(s,{});
 for(const origin of ['https://new-company.pipeline.business','https://brndwrx.pipeline.business']){
  const resolved=await resolvePublisher(s,origin);assert.equal(resolved.publisherId,app.id);assert.equal(resolved.origin,origin);assert.equal(resolved.slots['dashboard-header'].placementId,slot.id);
  const config=await sdk.authorizeOrigin(app.id,origin);assert.equal(config.origin,origin);assert.equal(config.collectionEnabled,false);assert.equal(config.networkEnabled,false);
  const result=await s.decide(slot.id,origin,{});assert.equal(result.placement.origin,origin);assert.equal(result.decision,null);
 }
 assert.equal((await s.one('SELECT COUNT(*) AS n FROM publishers')).n,2);
 assert.equal((await s.one('SELECT COUNT(*) AS n FROM campaigns')).n,0);
 await assert.rejects(async()=>s.decide(slot.id,'https://evil.com',{}),/not authorized/);
 await s.run('UPDATE publishers SET enabled=0 WHERE id=?',app.id);
 await assert.rejects(()=>resolvePublisher(s,'https://new-company.pipeline.business'),/not registered or enabled/);
});
