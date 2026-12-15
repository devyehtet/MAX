import test from 'node:test';import assert from 'node:assert/strict';import{request as httpRequest}from'node:http';import{createApp}from'../server/app.mjs';
test('same-origin hosted ad config can use the exact MAX Referer; audience writes and foreign reads cannot',async t=>{
 const app=createApp({dbPath:':memory:',baseUrl:'http://localhost:5199'});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));t.after(()=>app.close());
 const p=app.store.addPublisher({name:'Family App',origin:'http://localhost:5199',region:'Other',category:'Business'}),path='/sdk/v1/publishers/'+p.id;
 const request=(kind,method='GET',headers={},body)=>new Promise((resolve,reject)=>{const req=httpRequest({host:'127.0.0.1',port:app.server.address().port,path:path+'/'+kind,method,headers:{Host:'localhost:5199',...headers}},res=>{let text='';res.on('data',c=>text+=c);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,text}));});req.on('error',reject);req.end(body);});
 const good=await request('config','GET',{Referer:'http://localhost:5199/family-vpn/hosted/max-mobile-ad.html?slot=home'});assert.equal(good.status,200);assert.equal(JSON.parse(good.text).publisherId,p.id);assert.equal(good.headers['access-control-allow-origin'],'http://localhost:5199');assert.equal(good.headers['cache-control'],'no-store');
 for(const headers of [{},{Referer:'http://localhost:5199.evil.test/'},{Referer:'https://foreign.example/'},{Referer:'http://localhost:5199/',Origin:'https://foreign.example'}])assert.equal((await request('config','GET',headers)).status,403);
 assert.equal((await request('audience','POST',{Referer:'http://localhost:5199/','Content-Type':'application/json'},'{"action":"grant"}')).status,403);
 assert.equal((await request('config','OPTIONS',{Referer:'http://localhost:5199/'})).status,403);
});
