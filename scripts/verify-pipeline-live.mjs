// Live protocol verification using only this script's temporary, explicitly opted-in test profiles.
// This emulates allowed/blocked cookie transport; it is not a real-browser third-party storage test.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
const setup=JSON.parse(await readFile(new URL('../evidence/pipeline-sidestreet-retarget/setup.json',import.meta.url),'utf8'));
const base='https://reach-local-ads.vercel.app',records=[],profiles=[];
const ua='Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36';
async function request(path,{origin=base,body,cookie,referer}={}){const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,'User-Agent':ua,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{}),...(referer?{Referer:referer}:{})},body:body===undefined?undefined:JSON.stringify(body),redirect:'manual',signal:AbortSignal.timeout(25000)});return r;}
async function json(path,options){const r=await request(path,options),j=await r.json();if(!r.ok)throw new Error(path+': '+r.status+' '+j.error);return{j,r};}
async function grant(p,networkConsent=true){const {j:c}=await json('/sdk/v1/publishers/'+p.id+'/config',{origin:p.origin});assert.equal(c.networkEnabled,true);const {j}=await json('/sdk/v1/publishers/'+p.id+'/audience',{origin:p.origin,body:{action:'grant',version:c.noticeVersion,adult:true,consent:true,networkConsent,training:false}});assert.equal(j.consented,true);profiles.push({p,receipt:j.receipt});return j;}
async function network(p,state,cookie,blocked=false){const first=await json('/network/bootstrap',{body:{publisherId:p.id,receipt:state.receipt},cookie});const set=first.r.headers.get('set-cookie');assert.match(set,/HttpOnly/);assert.match(set,/SameSite=None/);assert.match(set,/Secure/);const stored=set.split(';')[0];const confirmed=await json('/network/confirm',{body:{publisherId:p.id,receipt:state.receipt,challenge:first.j.challenge},cookie:blocked?'':stored});return{...confirmed.j,cookie:stored};}
async function ad(token,audience){const r=await request('/serve/'+setup.placement.id+(token||audience?'?'+new URLSearchParams({...(token?{reach_match:token}:{}),...(audience?{audience}:{})}):''),{referer:setup.publisher.origin+'/'});assert.equal(r.status,200);const html=await r.text();return{target:html.includes(setup.campaign.name),creative:html.match(/\/media\/(cr_[a-f0-9]{32})/)?.[1],impression:html.match(/\/impression\/([a-zA-Z0-9_-]+)/)?.[1],click:html.match(/\/click\/([a-zA-Z0-9_-]+)/)?.[1]};}
const check=(name,data)=>{records.push({name,...data});console.log(JSON.stringify({name,...data}));};
let failure;
try{
 const general=await ad();assert.equal(general.target,false);check('No consent/no match: fallback',{passed:true,creative:general.creative});
 const client=await grant(setup.client),publisher=await grant(setup.publisher);
 const visit=await network(setup.client,client),matched=await network(setup.publisher,publisher,visit.cookie);assert.equal(visit.status,'browser-cookie-confirmed');assert.equal(matched.status,'browser-cookie-confirmed');
 const targeted=await ad(matched.matchToken,publisher.audienceToken);assert.equal(targeted.target,true);assert.equal(targeted.creative,setup.creative.id);check('Consented Pipeline visit -> Sidestreet ad',{passed:true,creative:targeted.creative});
 if(targeted.impression){const r=await request('/impression/'+targeted.impression);assert.equal(r.status,200);check('Retarget impression endpoint',{passed:true});}
 const click=await request('/click/'+targeted.click);assert.equal(click.status,302);assert.equal(click.headers.get('location'),'https://pipeline.business/');check('Retarget click destination',{passed:true,destination:click.headers.get('location')});
 const wrong=await ad(visit.matchToken,publisher.audienceToken);assert.equal(wrong.target,false);check('Client-scoped token cannot target publisher',{passed:true});
 const forged=await ad('f'.repeat(64),publisher.audienceToken);assert.equal(forged.target,false);check('Forged token falls back',{passed:true});
 const blocked=await network(setup.publisher,publisher,visit.cookie,true);assert.equal(blocked.status,'storage-blocked');assert.equal(blocked.matchToken,'');const blockedAd=await ad(blocked.matchToken,publisher.audienceToken);assert.equal(blockedAd.target,false);check('Cookie not returned: blocked and fallback',{passed:true});
 await json('/sdk/v1/publishers/'+setup.client.id+'/audience',{origin:setup.client.origin,body:{action:'withdraw',receipt:client.receipt}});const after=await ad(matched.matchToken,publisher.audienceToken);assert.equal(after.target,false);check('Source withdrawal immediately removes retarget eligibility',{passed:true});
}catch(e){failure=e;check('Verification failure',{passed:false,message:e.message});}
finally{for(const {p,receipt}of profiles){try{await json('/sdk/v1/publishers/'+p.id+'/audience',{origin:p.origin,body:{action:'withdraw',receipt}});}catch(e){records.push({name:'Test profile cleanup',passed:false,publisher:p.origin,message:e.message});}}await writeFile(new URL('../evidence/pipeline-sidestreet-retarget/live-protocol.json',import.meta.url),JSON.stringify({at:new Date().toISOString(),client:setup.client.origin,publisher:setup.publisher.origin,campaignId:setup.campaign.id,method:'Live HTTPS protocol emulation, not a real-browser test',browserVerified:false,records},null,2));}
if(failure)throw failure;
