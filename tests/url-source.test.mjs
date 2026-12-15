import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import vm from 'node:vm';
import {createStore} from '../server/store.mjs';
import {createRemoteStore} from '../server/remote-store.mjs';
import {createApp} from '../server/app.mjs';
import {createPublisherSDK} from '../server/publisher-sdk.mjs';
import {createAudienceService} from '../server/audience-service.mjs';
import {requestSource} from '../server/sources.mjs';
const png=readFileSync(new URL('../examples/reach-local-300x250.png',import.meta.url));
const rules=[{key:'meta_food_a',name:'Food A',days:7},{key:'meta_travel_b',name:'Travel B',days:7}];
test('URL source matching accepts exactly one registered public label',()=>{
 const settings={urlSourceEnabled:true,sourceRules:rules};
 for(const query of ['', 'reach_source=unknown','reach_source=meta_food_a&reach_source=meta_travel_b','reach_source=meta_food_a&reach_source=meta_food_a','reach_source=email%40example.com'])assert.deepEqual(requestSource(new URLSearchParams(query),settings),[]);
 assert.deepEqual(requestSource(new URLSearchParams('reach_source=meta_food_a&utm_source=ignored'),settings),['meta_food_a']);
 assert.deepEqual(requestSource(new URLSearchParams('reach_source=meta_food_a'),{...settings,urlSourceEnabled:false}),[]);
});
for(const remote of [false,true])test(`${remote?'libSQL':'SQLite'}: URL-only mode works with collection off and creates no audience memberships`,async t=>{
 const dir=mkdtempSync(join(tmpdir(),'reach-url-'));const s=remote?await createRemoteStore({url:'file:'+join(dir,'db.sqlite')}):createStore(':memory:');t.after(()=>{s.close();rmSync(dir,{recursive:true});});
 const p=await s.addPublisher({name:'Publisher',origin:'https://publisher.example',region:'World',category:'News'}),a=createAudienceService(s),sdk=createPublisherSDK(s,a);
 const config=await sdk.save(p.id,{...await sdk.config(p.id),collectionEnabled:false,sourceCollectionEnabled:false,urlSourceEnabled:true,sourceRules:rules});
 const slot=await s.addPlacement({publisherId:p.id,name:'Slot',width:300,height:250}),cr=await s.addCreative({name:'Creative',mime:'image/png',data:png.toString('base64')});
 const base={name:'General',brand:'Brand',creativeId:cr.id,placementId:slot.id,destination:'https://example.com',budget:1000,cpm:1000,status:'Active'};
 const fallback=await s.addCampaign(base),food=await s.addCampaign({...base,name:'Food source',sourceTarget:'meta_food_a',adCategory:'restaurant',country:'TH'});
 const select=async(query,extra={})=>(await s.decide(slot.id,p.origin,{sources:requestSource(new URLSearchParams(query),config),...extra})).decision.id;
 assert.equal(await select('reach_source=meta_food_a',{country:'TH',context:'travel'}),food.id);
 assert.equal(await select('reach_source=meta_food_a',{country:'MM'}),fallback.id);
 assert.equal(await select('',{country:'TH'}),fallback.id);
 assert.equal(await select('reach_source=unknown',{country:'TH'}),fallback.id);
 await assert.rejects(()=>sdk.audience(p.id,p.origin,{action:'grant',version:config.noticeVersion,adult:true,consent:true}),/paused/);
 for(const table of ['audience_profiles','audience_sources','audience_events'])assert.equal((await s.one('SELECT COUNT(*) AS n FROM '+table)).n,0);
});
test('HTTP URL source is publisher-scoped, rejects invalid/duplicate labels and has no cookie or profile side effects',async t=>{
 const app=createApp({port:5294,baseUrl:'http://localhost:5294',dbPath:':memory:'});await new Promise(r=>app.server.listen(5294,'127.0.0.1',r));t.after(()=>app.close());
 const s=app.store,p=s.addPublisher({name:'Publisher',origin:'https://publisher.example',region:'World',category:'News'}),sdk=createPublisherSDK(s,createAudienceService(s));
 const old=await sdk.save(p.id,{...await sdk.config(p.id),collectionEnabled:true,sourceCollectionEnabled:true,sourceRules:rules});
 let state=await sdk.audience(p.id,p.origin,{action:'grant',version:old.noticeVersion,adult:true,consent:true});const receipt=state.receipt;
 state=await sdk.audience(p.id,p.origin,{action:'source',receipt,sourceKey:'meta_food_a'});const oldToken=state.audienceToken;
 await sdk.save(p.id,{...old,collectionEnabled:false,sourceCollectionEnabled:false,urlSourceEnabled:true});
 const slot=s.addPlacement({publisherId:p.id,name:'Slot',width:300,height:250}),cr=s.addCreative({name:'Ad',mime:'image/png',data:png.toString('base64')});
 const base={name:'General fallback',brand:'Brand',creativeId:cr.id,placementId:slot.id,destination:'https://example.com',status:'Active',budget:1000,cpm:1000};s.addCampaign(base);s.addCampaign({...base,name:'Source A',sourceTarget:'meta_food_a'});s.addCampaign({...base,name:'Source B',sourceTarget:'meta_travel_b'});
 const get=async(query,origin=p.origin)=>{const r=await fetch('http://localhost:5294/serve/'+slot.id+query,{headers:{Referer:origin+'/'}});assert.equal(r.headers.get('set-cookie'),null);return {status:r.status,text:await r.text()};};
 assert.match((await get('?reach_source=meta_food_a')).text,/Source A/);
 assert.match((await get('?reach_source=meta_travel_b')).text,/Source B/);
 for(const query of ['', '?reach_source=unknown','?reach_source=meta_food_a&reach_source=meta_travel_b','?audience='+encodeURIComponent(oldToken)])assert.match((await get(query)).text,/General fallback/);
 assert.equal((await get('?reach_source=meta_food_a','https://other.example')).status,403);
 await sdk.save(p.id,{...old,collectionEnabled:false,sourceCollectionEnabled:false,urlSourceEnabled:false});assert.match((await get('?reach_source=meta_food_a')).text,/General fallback/);
 await sdk.audience(p.id,p.origin,{action:'withdraw',receipt});
 for(const table of ['audience_profiles','audience_sources','audience_events'])assert.equal(s.one('SELECT COUNT(*) AS n FROM '+table).n,0);
});
test('browser SDK routes the current query without any cookie/localStorage writes or audience requests, including query-only navigation',async()=>{
 const pid='pub_'+'a'.repeat(32),id='pl_'+'b'.repeat(32);let url=new URL('https://publisher.example/?reach_source=meta_food_a');const calls=[],writes=[];
 class Element {
  constructor(tag){this.tagName=tag;this.attrs={};this.children=[];this.style={};this.isConnected=true;}
  appendChild(e){this.children.push(e);e.isConnected=true;return e;}
  setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}
  remove(){this.isConnected=false;}attachShadow(){return new Element('shadow');}
  addEventListener(){}querySelector(){return null;}
 }
 const body=new Element('body'),slot=new Element('div');slot.setAttribute('data-reach-placement',id);
 const document={body,readyState:'complete',currentScript:{src:'https://ads.example/publisher-sdk.js',dataset:{publisher:pid}},querySelector:()=>null,querySelectorAll:()=>[slot],createElement:t=>new Element(t),createTextNode:t=>({textContent:t}),addEventListener(){},visibilityState:'visible'};
 Object.defineProperty(document,'cookie',{get:()=>'',set:v=>writes.push(['cookie',v])});
 const location={};for(const k of ['pathname','search','origin'])Object.defineProperty(location,k,{get:()=>url[k]});
 const config={publisherId:pid,publisherName:'Publisher',origin:url.origin,revision:1,adsEnabled:true,collectionEnabled:false,sourceCollectionEnabled:false,urlSourceEnabled:true,sourceRules:rules,categories:[],rules:[],placements:[{id,enabled:true,width:300,height:250}]};
 const context={crypto:{getRandomValues:a=>globalThis.crypto.getRandomValues(a)},console,document,location,URL,URLSearchParams,Map,Set,Uint8Array,AbortSignal,queueMicrotask,setInterval(){},CustomEvent:class{},MutationObserver:class{observe(){}},localStorage:{getItem:()=>null,setItem:(...v)=>writes.push(v),removeItem:(...v)=>writes.push(v)},history:{pushState(_a,_b,value){url=new URL(value,url);},replaceState(_a,_b,value){url=new URL(value,url);}},fetch:async(path,options)=>{calls.push({path,options});return {ok:true,json:async()=>config};},addEventListener(){},dispatchEvent(){}};
 context.window=context;vm.runInNewContext(readFileSync(new URL('../public/publisher-sdk.js',import.meta.url),'utf8'),context);
 await context.ReachPublisher.refresh();const frame=()=>slot.children.filter(e=>e.isConnected).at(-1);
 assert.equal(new URL(frame().src).searchParams.get('reach_source'),'meta_food_a');const same=frame();await context.ReachPublisher.refresh();assert.equal(frame(),same,'ordinary polling retains the ad frame');config.deliveryRevision='campaign-edited';await context.ReachPublisher.refresh();assert.notEqual(frame(),same,'delivery revision updates the existing page');
 context.history.replaceState(null,'','/?reach_source=meta_travel_b');await context.ReachPublisher.refresh();assert.equal(new URL(frame().src).searchParams.get('reach_source'),'meta_travel_b');
 context.history.pushState(null,'','/');await context.ReachPublisher.refresh();assert.equal(new URL(frame().src).searchParams.has('reach_source'),false);
 assert.equal(new URL(frame().src).searchParams.has('audience'),false);assert.deepEqual(writes,[]);assert.ok(calls.every(c=>c.path.endsWith('/config')&&c.options.credentials==='omit'));
});
