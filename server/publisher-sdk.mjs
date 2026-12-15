import {publisherOriginAllowed,scopedPublisherConfig} from './pipeline-tenants.mjs';
import {deliveryRevision} from './delivery.mjs';
import{createHmac,randomBytes,timingSafeEqual}from'node:crypto';
import{check,webUrl}from'./validation.mjs';
import{AUDIENCE_NOTICE,FEATURES}from'./audience-model.mjs';
import {sourceRules} from './sources.mjs';
const TTL=30*86400000;
const defaults={allowOverlay:false,adsEnabled:true,collectionEnabled:false,trainingEnabled:false,exposureCollectionEnabled:false,networkEnabled:false,noticeText:'',privacyUrl:'',sourceCollectionEnabled:false,urlSourceEnabled:false,sourceRules:[],categories:FEATURES,rules:[]};
export function createPublisherSDK(s,audiences){
 async function config(pid){const p=await s.one('SELECT id,name,origin,enabled FROM publishers WHERE id=?',pid);check(p,'Publisher not found.',404);const row=await s.one('SELECT * FROM publisher_sdk WHERE publisher_id=?',pid);const settings=row?JSON.parse(row.settings):defaults;const placements=await s.all('SELECT id,name,width,height,enabled FROM placements WHERE publisher_id=?',pid);return{publisherId:p.id,publisherName:p.name,origin:p.origin,publisherEnabled:Boolean(p.enabled),...defaults,...settings,adsEnabled:Boolean(p.enabled&&settings.adsEnabled),collectionEnabled:Boolean(p.enabled&&settings.collectionEnabled),trainingEnabled:Boolean(p.enabled&&settings.collectionEnabled&&settings.trainingEnabled),revision:row?.revision||1,noticeVersion:AUDIENCE_NOTICE+'-sdk-'+(row?.notice_revision||1),sdkVersion:'1.6.0',pollIntervalMs:5000,deliveryRevision:await deliveryRevision(s,pid,placements),retentionDays:settings.networkEnabled?90:30,eventLimit:200,placements};}
 async function save(pid,input){await config(pid);const old=await s.one('SELECT * FROM publisher_sdk WHERE publisher_id=?',pid),previous=old?JSON.parse(old.settings):defaults;
  for(const k of['adsEnabled','collectionEnabled','trainingEnabled'])check(typeof input[k]==='boolean',k+' must be a boolean.');
  check(typeof input.noticeText==='string'&&input.noticeText.length<=1200,'Notice text must be at most 1200 characters.');
  const p=await s.one('SELECT origin FROM publishers WHERE id=?',pid);const privacyUrl=input.privacyUrl?webUrl(input.privacyUrl).href:'';check(!privacyUrl||new URL(privacyUrl).origin===p.origin,'Privacy URL must belong to this publisher.');
  check(Array.isArray(input.categories)&&input.categories.length<=5&&input.categories.every(x=>FEATURES.includes(x)),'Choose supported categories.');const categories=[...new Set(input.categories)];
  check(Array.isArray(input.rules)&&input.rules.length<=250,'Use up to 250 category rules.');const rules=input.rules.map(r=>{check(r&&typeof r.path==='string'&&r.path.length<=200&&/^\/(?:[A-Za-z0-9_./%-]*)(?:\*)?$/.test(r.path)&&!r.path.includes('..')&&categories.includes(r.category),'Use a path such as /food/* and an enabled category.');return{path:r.path,category:r.category};});
  check(input.sourceCollectionEnabled===undefined||typeof input.sourceCollectionEnabled==='boolean','Source collection must be a boolean.');
  check(input.urlSourceEnabled===undefined||typeof input.urlSourceEnabled==='boolean','URL source matching must be a boolean.');
  check(input.exposureCollectionEnabled===undefined||typeof input.exposureCollectionEnabled==='boolean','Ad-view collection must be a boolean.');
  check(input.networkEnabled===undefined||typeof input.networkEnabled==='boolean','Network matching must be a boolean.');
  check(input.allowOverlay===undefined||typeof input.allowOverlay==='boolean','Overlay control must be a boolean.');
  const next={allowOverlay:input.allowOverlay??previous.allowOverlay??false,networkEnabled:input.networkEnabled??previous.networkEnabled??false,exposureCollectionEnabled:input.exposureCollectionEnabled??previous.exposureCollectionEnabled??false,urlSourceEnabled:input.urlSourceEnabled??previous.urlSourceEnabled??false,sourceCollectionEnabled:input.sourceCollectionEnabled??previous.sourceCollectionEnabled??false,sourceRules:sourceRules(input.sourceRules??previous.sourceRules??[]),adsEnabled:input.adsEnabled,collectionEnabled:input.collectionEnabled,trainingEnabled:input.trainingEnabled,noticeText:input.noticeText.trim(),privacyUrl,categories,rules};
  // Category/rule additions and changes to the notice or training purpose require fresh agreement.
  const noticeChanged=next.networkEnabled!==(previous.networkEnabled??false)||next.exposureCollectionEnabled!==(previous.exposureCollectionEnabled??false)||next.urlSourceEnabled!==(previous.urlSourceEnabled??false)||next.sourceCollectionEnabled!==(previous.sourceCollectionEnabled??false)||JSON.stringify(next.sourceRules)!==JSON.stringify(previous.sourceRules??[])||next.noticeText!==previous.noticeText||next.privacyUrl!==previous.privacyUrl||next.trainingEnabled!==previous.trainingEnabled||JSON.stringify(next.categories)!==JSON.stringify(previous.categories)||JSON.stringify(next.rules)!==JSON.stringify(previous.rules);
  // Atomic increments keep concurrent dashboard changes from reusing a consent version.
  await s.run('INSERT INTO publisher_sdk(publisher_id,settings,revision,notice_revision,updated_at) VALUES(?,?,2,?,?) ON CONFLICT(publisher_id) DO UPDATE SET settings=excluded.settings,revision=publisher_sdk.revision+1,notice_revision=publisher_sdk.notice_revision+?,updated_at=excluded.updated_at',pid,JSON.stringify(next),1+Number(noticeChanged),s.clock(),Number(noticeChanged));
  return config(pid);
 }
 async function authorizeOrigin(pid,origin){const c=await config(pid);check(publisherOriginAllowed(c.origin,origin),'This SDK is not registered for this website origin.',403);return scopedPublisherConfig(c,origin);}
 const mac=(value,key)=>createHmac('sha256',key).update('reach-publisher-sdk:'+value).digest();
 function receipt(p,profileId,c,networkConsent=false){const body=Buffer.from(JSON.stringify({v:1,publisherId:p.id,profileId,notice:c.noticeVersion,adult:true,networkConsent,exp:s.clock()+(networkConsent?90*86400000:TTL)})).toString('base64url');return body+'.'+mac(body,p.audience_key).toString('base64url');}
 function verify(token,p){try{check(typeof token==='string'&&token.length<=1500,'Invalid consent receipt.');const[body,sig,...rest]=token.split('.'),actual=Buffer.from(sig,'base64url'),expected=mac(body,p.audience_key);check(!rest.length&&actual.length===expected.length&&timingSafeEqual(actual,expected),'Invalid consent receipt.');const v=JSON.parse(Buffer.from(body,'base64url').toString());check(v.v===1&&v.publisherId===p.id&&v.adult===true&&/^[a-f0-9]{32}$/.test(v.profileId)&&Number.isFinite(v.exp)&&v.exp>s.clock()&&v.exp<=s.clock()+90*86400000,'Invalid consent receipt.');return v;}catch{check(false,'Consent receipt is invalid or expired. Clear the stored choice and agree again.',401);}}
 async function audience(pid,origin,input){const c=await authorizeOrigin(pid,origin);check(input&&JSON.stringify(input).length<=3000,'Invalid SDK request.');const p=await s.audienceKey(pid);
  const call=async value=>{const time=String(s.clock()),nonce=randomBytes(16).toString('hex');return audiences.handle(value,{'x-reach-publisher':pid,'x-reach-time':time,'x-reach-nonce':nonce,'x-reach-signature':createHmac('sha256',p.audience_key).update(time+'.'+nonce+'.'+JSON.stringify(value)).digest('base64url')});};
  let token=input.receipt||'',v;
  if(input.action==='grant'){
   check(c.collectionEnabled,'Audience collection is paused by this publisher.',403);check(input.version===c.noticeVersion&&input.adult===true&&input.consent===true,'Read the current notice and explicitly agree.');check(!input.training||c.trainingEnabled,'Optional training is disabled.',403);
   check(!input.networkConsent||c.networkEnabled,'MAX network matching is disabled.',403);
   check(!token,'Withdraw the previous profile before granting a new choice.');const id=randomBytes(16).toString('hex');const state=await call({action:'grant',profileId:id,sdkNotice:c.noticeVersion,version:AUDIENCE_NOTICE,adult:true,consent:true,networkConsent:input.networkConsent===true,training:input.training===true,gender:input.gender??'all',ageGroup:input.ageGroup??'all'});token=receipt(p,id,c,input.networkConsent===true);return wrap(state,token,c,p);
  }
  check(['read','event','source','withdraw'].includes(input.action),'Unsupported SDK action.');v=verify(token,p);
  if(input.action==='withdraw')return{...await call({action:'withdraw',profileId:v.profileId}),receipt:'',noticeVersion:c.noticeVersion};
  if(v.notice!==c.noticeVersion)return{consented:false,requiresConsent:true,receipt:token,audienceToken:'',interests:[],prediction:{gender:'unknown',ageGroup:'unknown'},status:'notice-changed',noticeVersion:c.noticeVersion};
  if(!c.collectionEnabled)return{consented:false,paused:true,receipt:token,audienceToken:'',interests:[],prediction:{gender:'unknown',ageGroup:'unknown'},status:'publisher-paused',noticeVersion:c.noticeVersion};
  if(input.action==='event')check(c.categories.includes(input.category),'This category is not enabled by the publisher.');
  return wrap(await call({action:input.action,profileId:v.profileId,...(input.action==='event'?{category:input.category,eventId:input.eventId}:input.action==='source'?{sourceKey:input.sourceKey}:{})}),token,c,p);
 }
 function wrap(state,receipt,c,p){let audienceToken='';if(state.audienceToken){const body=JSON.parse(Buffer.from(state.audienceToken.split('.')[0],'base64url').toString());Object.assign(body,{sdk:true,sdkNotice:c.noticeVersion});const encoded=Buffer.from(JSON.stringify(body)).toString('base64url');audienceToken=encoded+'.'+createHmac('sha256',p.audience_key).update(encoded).digest('base64url');}const networkConsented=Boolean(state.consented&&c.networkEnabled&&JSON.parse(Buffer.from(receipt.split('.')[0],'base64url').toString()).networkConsent===true);return{...state,audienceToken,networkConsented,networkPermit:networkConsented?receipt:'',receipt:state.consented?receipt:'',noticeVersion:c.noticeVersion};}
 return{config,save,authorizeOrigin,audience};
}
