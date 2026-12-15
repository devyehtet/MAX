import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRemoteStore} from '../server/remote-store.mjs';

test('explicit Pipeline setup is repeatable, scopes one campaign to Sidestreet and never enables training',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'reach-pipeline-setup-')),url='file:'+join(dir,'db.sqlite');t.after(()=>rmSync(dir,{recursive:true}));let s=await createRemoteStore({url});
 const source=await s.addPublisher({name:'Pipeline',origin:'https://pipeline.business',region:'World',category:'Business'}),dest=await s.addPublisher({name:'Sidestreet',origin:'https://sidestreetguides.com',region:'World',category:'Travel'});await s.run('INSERT INTO placements(id,publisher_id,name,width,height,created_at) VALUES(?,?,?,?,?,?)','pl_7a287e6c9359468c97256f9147dde3de',dest.id,'Homepage',300,250,Date.now());await s.close();
 const run=()=>execFileSync(process.execPath,['scripts/pipeline-network-setup.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,REACH_PIPELINE_SETUP:'apply',TURSO_DATABASE_URL:url,TURSO_AUTH_TOKEN:'fixture-only'},encoding:'utf8'});
 run();s=await createRemoteStore({url});let rows=await s.all('SELECT settings,notice_revision FROM publisher_sdk');const revisions=rows.map(r=>Number(r.notice_revision));assert.ok(rows.every(r=>JSON.parse(r.settings).networkEnabled&&JSON.parse(r.settings).collectionEnabled&&!JSON.parse(r.settings).trainingEnabled));assert.equal((await s.all('SELECT id FROM retarget_pools')).length,4);assert.equal((await s.all('SELECT id FROM campaigns')).length,1);const binding=await s.one('SELECT p.days,d.publisher_id FROM campaign_audiences b JOIN retarget_pools p ON p.id=b.pool_id JOIN retarget_pool_destinations d ON d.pool_id=p.id');assert.equal(Number(binding.days),7);assert.equal(binding.publisher_id,dest.id);assert.equal((await s.all('SELECT * FROM audience_profiles')).length,0);await s.close();
 run();s=await createRemoteStore({url});assert.equal((await s.all('SELECT id FROM campaigns')).length,1);assert.equal((await s.all('SELECT id FROM creatives')).length,1);assert.equal((await s.all('SELECT id FROM retarget_pools')).length,4);assert.deepEqual((await s.all('SELECT notice_revision FROM publisher_sdk')).map(r=>Number(r.notice_revision)),revisions);await s.close();
});
