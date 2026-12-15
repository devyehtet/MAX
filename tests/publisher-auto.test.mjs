import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request as httpRequest} from 'node:http';
import vm from 'node:vm';
import {createStore} from '../server/store.mjs';
import {createRemoteStore} from '../server/remote-store.mjs';
import {createApp} from '../server/app.mjs';
import {resolvePublisher,sharedSlotNames} from '../server/publisher-auto.mjs';

for(const remote of [false,true])test(`${remote?'libSQL':'SQLite'} shared SDK resolves exact enabled tenant origins and unambiguous slot names`,async t=>{
 const dir=mkdtempSync(join(tmpdir(),'max-auto-'));
 const s=remote?await createRemoteStore({url:'file:'+join(dir,'data.sqlite')}):createStore(':memory:');t.after(()=>{s.close();rmSync(dir,{recursive:true,force:true});});
 const a=await s.addPublisher({name:'Pipeline App',origin:'https://app.example.com',region:'Other',category:'Business'}),b=await s.addPublisher({name:'BRNDWRX',origin:'https://brndwrx.example.com',region:'Other',category:'Business'});
 const slots={};for(const p of [a,b])slots[p.id]=await s.addPlacement({publisherId:p.id,name:sharedSlotNames['dashboard-header'],width:728,height:90});
 const ca=await resolvePublisher(s,a.origin),cb=await resolvePublisher(s,b.origin);
 assert.equal(ca.publisherId,a.id);assert.equal(cb.publisherId,b.id);assert.equal(ca.slots['dashboard-header'].placementId,slots[a.id].id);assert.notEqual(ca.slots['dashboard-header'].placementId,cb.slots['dashboard-header'].placementId);
 assert.deepEqual(Object.keys(cb).sort(),['origin','publisherId','slots']);
 for(const origin of [undefined,'null','https://pipeline.business','https://brndwrx.pipeline.business.evil.example'])await assert.rejects(()=>resolvePublisher(s,origin),/Origin|origin/);
 await s.run('UPDATE publishers SET enabled=0 WHERE id=?',b.id);await assert.rejects(()=>resolvePublisher(s,b.origin),/not registered or enabled/);
 await s.addPlacement({publisherId:a.id,name:sharedSlotNames['dashboard-header'],width:728,height:90});await assert.rejects(()=>resolvePublisher(s,a.origin),/Duplicate shared placement/);
});
test('shared resolver HTTP CORS remains exact and discloses no signing keys or credentials',async t=>{
 const app=createApp({dbPath:':memory:',baseUrl:'http://localhost:5199'});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));t.after(()=>app.close());
 const p=app.store.addPublisher({name:'BRNDWRX',origin:'https://brndwrx.example.com',region:'Other',category:'Business'});
 const request=origin=>new Promise((resolve,reject)=>{const r=httpRequest({host:'127.0.0.1',port:app.server.address().port,path:'/sdk/v1/resolve',headers:{Host:'localhost:5199',...(origin?{Origin:origin}:{})}},res=>{let text='';res.on('data',c=>text+=c);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,text}));});r.on('error',reject);r.end();});
 const good=await request(p.origin);assert.equal(good.status,200);assert.equal(good.headers['access-control-allow-origin'],p.origin);assert.equal(good.headers['access-control-allow-credentials'],undefined);assert.equal(good.headers['cache-control'],'no-store');assert.equal(JSON.parse(good.text).publisherId,p.id);assert.ok(!good.text.includes('signingKey'));
 for(const origin of [undefined,'null','https://other.pipeline.business']){const r=await request(origin);assert.equal(r.status,403);assert.equal(r.headers['access-control-allow-origin'],undefined);}
});
function browser({origin='https://brndwrx.pipeline.business',ok=true,wrongExisting=false}={}){
 const pid='pub_'+'b'.repeat(32),slotId='pl_'+'c'.repeat(32),calls=[],added=[],observers=[];
 const slot=key=>({nodeType:1,attrs:{'data-reach-slot':key},style:{},getAttribute(k){return this.attrs[k];},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},matches(){return true;}});
 const slots=[slot('dashboard-header')],auto={src:'https://ads.example/publisher-auto.js'},scripts=[auto];let refreshes=0;
 if(wrongExisting)scripts.push({src:'https://ads.example/publisher-sdk.js',dataset:{publisher:'pub_'+'a'.repeat(32)}});
 const context={document:{currentScript:auto,readyState:'complete',scripts,querySelectorAll:()=>slots,createElement(){const listeners={};return{dataset:{},addEventListener:(k,fn)=>listeners[k]=fn,listeners};},body:{appendChild(s){scripts.push(s);added.push(s);context.ReachPublisher={publisherId:pid,refresh:async()=>{refreshes++;}};queueMicrotask(()=>s.listeners.load());}}},location:{origin},console:{error(){}},URL,Set,AbortSignal,queueMicrotask,MutationObserver:class{constructor(fn){observers.push(fn);}observe(){}},fetch:async(url,options)=>{calls.push({url,options});return{ok,json:async()=>({publisherId:pid,origin,slots:{'dashboard-header':{placementId:slotId,width:728,height:90}}})};},localStorage:{getItem(){throw Error('Loader must not collect audience data');}}};context.window=context;
 const source=readFileSync(new URL('../public/publisher-auto.js',import.meta.url),'utf8');vm.runInNewContext(source,context);
 return{context,source,slots,slot,slotId,pid,calls,added,observers,refreshes:()=>refreshes};
}
test('shared browser loader maps the same semantic tag to this tenant and starts one SDK, including SPA navigation',async()=>{
 const f=browser();assert.equal(await f.context.MAXPublisherAuto.ready,true);assert.equal(f.slots[0].attrs['data-reach-placement'],f.slotId);assert.equal(f.added.length,1);assert.equal(f.added[0].dataset.publisher,f.pid);assert.equal(f.calls[0].options.credentials,'omit');assert.equal(f.calls[0].options.cache,'no-store');
 vm.runInNewContext(f.source,f.context);assert.equal(f.calls.length,1);assert.equal(f.added.length,1);
 const next=f.slot('dashboard-header');f.slots.splice(0,1,next);f.observers[0]([{addedNodes:[next]}]);await new Promise(r=>setImmediate(r));assert.equal(next.attrs['data-reach-placement'],f.slotId);assert.equal(f.refreshes(),2);
});
test('shared browser loader fails closed on unregistered origins and conflicting fixed SDKs',async()=>{
 for(const options of [{ok:false},{wrongExisting:true}]){const f=browser(options);assert.equal(await f.context.MAXPublisherAuto.ready,false);assert.equal(f.added.length,0);assert.equal(f.context.MAXPublisherAuto.status,'error');}
});
