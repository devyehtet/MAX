import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request as httpRequest} from 'node:http';
import {createStore} from '../server/store.mjs';
import {createRemoteStore} from '../server/remote-store.mjs';
import {createApp} from '../server/app.mjs';
import {publisherSalesReport,publisherSalesCSV,salesPeriod} from '../server/publisher-sales.mjs';

const image=readFileSync(new URL('../examples/reach-local-300x250.png',import.meta.url)).toString('base64');
for(const remote of [false,true])test(`${remote?'libSQL':'SQLite'} publisher sales use actual inventory and each event date`,async t=>{
 let now=Date.parse('2026-12-13T23:59:59+06:30');
 const dir=mkdtempSync(join(tmpdir(),'max-publisher-sales-'));
 const s=remote?await createRemoteStore({url:'file:'+join(dir,'data.sqlite'),clock:()=>now}):createStore(':memory:',{clock:()=>now});
 t.after(()=>{s.close();rmSync(dir,{recursive:true,force:true});});
 const a=await s.addCreative({name:'Banner',mime:'image/png',data:image});
 const pubs=[],slots=[];
 for(let i=0;i<3;i++){const p=await s.addPublisher({name:i===2?'=Zero':'Publisher '+i,origin:`https://p${i}.example`,region:'Other',category:'Other'});pubs.push(p);slots.push(await s.addPlacement({publisherId:p.id,name:'Header',width:300,height:250}));}
 const footer=await s.addPlacement({publisherId:pubs[1].id,name:'Footer',width:300,height:250});
 const base={name:'Network',brand:'Client',creativeId:a.id,placementId:slots[0].id,destination:'https://advertiser.example',status:'Active',currency:'USD',budget:100,buyingType:'CPM',rate:2.5,inventory:{scope:'network',include:[pubs[0].id,pubs[1].id],exclude:[]}};
 const c=await s.addCampaign(base);
 const d=(await s.decide(slots[1].id,pubs[1].origin)).decision;
 await s.record(d.token);await s.record(d.token);await s.record(d.token,true);await s.record(d.token,true);
 const d2=(await s.decide(footer.id,pubs[1].origin)).decision;await s.record(d2.token);
 // A network campaign's configured anchor is publisher 0. Delivery and charges belong to publisher 1.
 let r=await publisherSalesReport(s,new URLSearchParams({range:'all'}));
 const p1=r.publishers.find(p=>p.id===pubs[1].id&&p.currency==='USD');
 assert.equal(p1.sales,.005);assert.equal(p1.impressions,2);assert.equal(p1.clicks,1);assert.equal(p1.ctr,50);assert.equal(p1.campaigns,1);assert.equal(p1.placements,2);
 assert.equal(r.publishers.find(p=>p.id===pubs[0].id).sales,0);
 assert.equal(r.publishers.find(p=>p.id===pubs[2].id).served,0);
 assert.equal(r.placements.find(p=>p.id===footer.id).sales,.0025);
 assert.equal(r.totals.USD.sales,.005);
 assert.match(publisherSalesCSV(r),/"'=Zero"/);
 await s.updateCampaign(c.id,{status:'Paused'});
 const cpa=await s.addCampaign({...base,name:'CPA',buyingType:'CPA',rate:3});
 const cd=(await s.decide(slots[1].id,pubs[1].origin)).decision;await s.record(cd.token,true);
 const secret=(await s.conversionSetup(cpa.id)).secret;
 now+=2000; // midnight passed in MMT, still the same UTC day
 const action={clickId:cd.token,eventId:'order-1',event:'purchase',value:10,currency:'USD'};
 await s.recordConversion(action,secret);await s.recordConversion(action,secret);
 r=await publisherSalesReport(s,new URLSearchParams({range:'custom',start:'2026-12-14',end:'2026-12-14',publisherId:pubs[1].id}));
 assert.equal(r.publishers.length,1);assert.equal(r.totals.USD.sales,3);assert.equal(r.totals.USD.impressions,0);assert.equal(r.totals.USD.clicks,0);assert.equal(r.totals.USD.conversions,1);
 r=await publisherSalesReport(s,new URLSearchParams({range:'custom',start:'2026-12-13',end:'2026-12-13'}));
 assert.equal(r.totals.USD.sales,.005);assert.equal(r.totals.USD.conversions,0);
 r=await publisherSalesReport(s,new URLSearchParams({range:'all',q:'p1.example'}));assert.equal(r.publishers.length,1);assert.equal(r.publishers[0].id,pubs[1].id);
 // Currency snapshots remain separate even when current demo campaigns use USD.
 await s.run("UPDATE decisions SET currency='MMK',charged_milli=5000 WHERE token=?",d.token);
 r=await publisherSalesReport(s,new URLSearchParams({range:'all'}));assert.equal(r.totals.MMK.sales,5);assert.equal(r.totals.USD.sales,3.0025);
 await s.updateCampaign(cpa.id,{status:'Paused'});
 for(const type of ['CPC','CPL']){
  const cam=await s.addCampaign({...base,name:type,buyingType:type,rate:2});
  const delivered=(await s.decide(footer.id,pubs[1].origin)).decision;
  await s.record(delivered.token,true);await s.record(delivered.token,true);
  if(type==='CPL'){const key=(await s.conversionSetup(cam.id)).secret,event={clickId:delivered.token,eventId:'lead-1',event:'lead',value:0,currency:'USD'};await s.recordConversion(event,key);await s.recordConversion(event,key);}
  await s.updateCampaign(cam.id,{status:'Paused'});
 }
 r=await publisherSalesReport(s,new URLSearchParams({range:'all',publisherId:pubs[1].id}));
 assert.equal(r.totals.USD.sales,7.0025);
 assert.equal(r.totals.USD.leads,1);
 await assert.rejects(()=>publisherSalesReport(s,new URLSearchParams({publisherId:'missing'})),/Publisher not found/);
});
test('MMT periods validate calendar dates and inclusive end boundaries',()=>{
 const now=Date.parse('2026-12-14T12:00:00Z');
 const p=salesPeriod(new URLSearchParams({range:'7d'}),now);assert.equal(p.startDate,'2026-12-08');assert.equal(p.endDate,'2026-12-14');
 assert.equal(new Date(p.start).toISOString(),'2026-12-07T17:30:00.000Z');
 for(const q of ['range=invalid','range=custom&start=2026-02-30&end=2026-03-01','range=custom&start=2026-12-15&end=2026-12-14','range=custom'])assert.throws(()=>salesPeriod(new URLSearchParams(q),now));
});
test('publisher sales JSON and CSV require an admin session and validate filters',async t=>{
 const app=createApp({dbPath:':memory:',baseUrl:'http://localhost:5199'});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));t.after(()=>app.close());
 const base='http://127.0.0.1:'+app.server.address().port;
 const fetch=(url,{body,...options}={})=>new Promise((resolve,reject)=>{const request=httpRequest(url,{...options,agent:false},res=>{let text='';res.on('data',c=>text+=c);res.on('end',()=>resolve({status:res.statusCode,headers:new Headers(res.headers),text:async()=>text}));});request.on('error',reject);request.end(body);});
 for(const path of ['/api/publisher-sales','/api/publisher-sales.csv'])assert.equal((await fetch(base+path,{headers:{Host:'localhost:5199'}})).status,401);
 const login=await fetch(base+'/api/session',{method:'POST',headers:{Host:'localhost:5199',Origin:'http://localhost:5199','Content-Type':'application/json'},body:'{}'});
 const headers={Host:'localhost:5199',Cookie:login.headers.get('set-cookie').split(';')[0]};
 assert.equal((await fetch(base+'/api/publisher-sales?range=all',{headers})).status,200);
 const csv=await fetch(base+'/api/publisher-sales.csv?range=all',{headers});assert.equal(csv.status,200);assert.match(csv.headers.get('content-disposition'),/max-publisher-sales/);assert.match(await csv.text(),/Recorded sales/);
 assert.equal((await fetch(base+'/api/publisher-sales?range=custom&start=bad&end=bad',{headers})).status,400);
 assert.equal((await fetch(base+'/api/publisher-sales.csv?currency=EUR',{headers})).status,400);
});
