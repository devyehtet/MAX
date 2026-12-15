import {randomUUID} from 'node:crypto';
import {check} from './validation.mjs';
import {AUDIENCE_NOTICE} from './audience-model.mjs';
const HEX=/^[a-f0-9]{64}$/;
const DAYS=30*86400000;
const destinations=['meta','google'];
// Associations are supplied by publishers, never inferred from IP or device fingerprints.
export function createIdentityService(s){
 async function cleanup(){await s.run('DELETE FROM identity_links WHERE expires_at<=?',s.clock());await s.run('DELETE FROM audience_exposures WHERE created_at<=?',s.clock()-DAYS);}
 async function active(pid){return s.all(`SELECT a.* FROM audience_profiles a JOIN publishers p ON p.id=a.publisher_id LEFT JOIN publisher_sdk k ON k.publisher_id=p.id WHERE a.publisher_id=? AND p.enabled=1 AND a.expires_at>? AND (k.publisher_id IS NULL OR (json_extract(k.settings,'$.collectionEnabled')=1 AND a.notice=?||'-sdk-'||k.notice_revision))`,pid,s.clock(),AUDIENCE_NOTICE);}
 async function profile(pid,hash){return (await active(pid)).find(p=>p.profile_hash===hash);}
 async function link(input){
  check(input&&HEX.test(input.profileHash),'Choose an active MAX profile.');const p=await profile(input.publisherId,input.profileHash);check(p,'Profile is expired, withdrawn, or collection is paused.',409);
  check(['email_sha256','phone_sha256'].includes(input.type)&&HEX.test(input.value),'Use a normalized SHA-256 email or phone hash. Raw contact data is not accepted.');
  check(input.associationConfirmed===true,'Confirm this identifier belongs to the selected profile.');
  for(const k of ['metaPermission','googlePermission','advertiserFirstParty'])check(typeof input[k]==='boolean','Specify identity permissions.');
  check(typeof input.advertiser==='string'&&input.advertiser.trim().length>=2&&input.advertiser.length<=160,'Enter the advertiser that collected this data.');
  check(typeof input.evidence==='string'&&input.evidence.trim().length>=8&&input.evidence.length<=500,'Enter a permission and association evidence reference.');
  const days=Number(input.days??30);check(Number.isInteger(days)&&days>=1&&days<=30,'Use a retention period from 1 to 30 days.');
  await s.run(`INSERT INTO identity_links(publisher_id,profile_hash,kind,value,advertiser,evidence,meta_permission,google_permission,advertiser_first_party,created_at,expires_at) SELECT publisher_id,profile_hash,?,?,?,?,?,?,?,?,MIN(expires_at,?) FROM audience_profiles WHERE publisher_id=? AND profile_hash=? AND expires_at>? ON CONFLICT(publisher_id,profile_hash,kind) DO UPDATE SET value=excluded.value,advertiser=excluded.advertiser,evidence=excluded.evidence,meta_permission=excluded.meta_permission,google_permission=excluded.google_permission,advertiser_first_party=excluded.advertiser_first_party,created_at=excluded.created_at,expires_at=excluded.expires_at`,input.type,input.value,input.advertiser.trim(),input.evidence.trim(),Number(input.metaPermission),Number(input.googlePermission),Number(input.advertiserFirstParty),s.clock(),s.clock()+days*86400000,input.publisherId,input.profileHash,s.clock());
  check(await profile(input.publisherId,input.profileHash),'Profile is no longer active.',409);return{saved:true};
 }
 async function unlink(input){check(HEX.test(input.profileHash),'Choose a profile.');await s.run('DELETE FROM identity_links WHERE publisher_id=? AND profile_hash=?',input.publisherId,input.profileHash);return{deleted:true};}
 async function saveDestination(input){check(destinations.includes(input.destination),'Choose Meta or Google.');check(await s.one('SELECT id FROM publishers WHERE id=?',input.publisherId),'Publisher not found.',404);check(typeof input.enabled==='boolean','Choose a destination state.');check(typeof input.accountId==='string'&&/^[0-9-]{3,40}$/.test(input.accountId),'Enter a numeric ad account ID.');check(typeof input.advertiser==='string'&&input.advertiser.trim().length>=2&&input.advertiser.length<=160,'Enter the advertiser name.');check(typeof input.evidence==='string'&&input.evidence.trim().length>=8&&input.evidence.length<=500,'Record your destination eligibility evidence.');check(input.termsAccepted===true,'Confirm destination terms and account eligibility.');await s.run(`INSERT INTO audience_destinations VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(publisher_id,destination) DO UPDATE SET account_id=excluded.account_id,advertiser=excluded.advertiser,evidence=excluded.evidence,enabled=excluded.enabled,updated_at=excluded.updated_at`,input.publisherId,input.destination,input.accountId,input.advertiser.trim(),input.evidence.trim(),Number(input.enabled),s.clock(),1);return{saved:true};}
 async function bind(token,pid,hash){const row=await s.one('SELECT settings FROM publisher_sdk WHERE publisher_id=?',pid);if(!row||!JSON.parse(row.settings).exposureCollectionEnabled)return;if(!HEX.test(hash||'')||!await profile(pid,hash))return;await s.run('INSERT OR IGNORE INTO audience_exposures SELECT ?,?,publisher_id,profile_hash FROM audience_profiles WHERE publisher_id=? AND profile_hash=? AND expires_at>?',token,s.clock(),pid,hash,s.clock());}
 function eligibility(links,destination,config){
  const reasons=[];if(!links.length)reasons.push('No documented email/phone identity link');
  const permitted=links.filter(l=>Boolean(destination==='meta'?l.meta_permission:l.google_permission));
  if(links.length&&!permitted.length)reasons.push('No recorded '+(destination==='meta'?'Meta':'Google')+' sharing permission');
  const allowed=permitted.filter(l=>destination!=='google'||l.advertiser_first_party);
  if(destination==='google'&&permitted.length&&!allowed.length)reasons.push('Google requires advertiser first-party data');
  if(!config?.enabled)reasons.push('Destination account is not enabled');
  const matched=allowed.filter(l=>l.advertiser===config?.advertiser);
  if(allowed.length&&config&&!matched.length)reasons.push('Identity advertiser differs from destination advertiser');
  return{ready:reasons.length===0,reasons,links:matched};
 }
 async function summary(pid,{kind='all',campaignId=''}={}){
  await cleanup();check(await s.one('SELECT id FROM publishers WHERE id=?',pid),'Publisher not found.',404);check(['all','exposed'].includes(kind),'Choose All profiles or Ad viewers.');
  const profiles=await active(pid),configs=await s.all('SELECT * FROM audience_destinations WHERE publisher_id=?',pid),links=await s.all('SELECT * FROM identity_links WHERE publisher_id=? AND expires_at>?',pid,s.clock());
  const exposures=await s.all(`SELECT e.profile_hash,COUNT(*) AS views FROM audience_exposures e JOIN decisions d ON d.token=e.decision_token WHERE e.publisher_id=? AND e.created_at>? AND d.impression_at IS NOT NULL AND (?='' OR d.campaign_id=?) GROUP BY e.profile_hash`,pid,s.clock()-DAYS,campaignId,campaignId);
  const byExposure=new Map(exposures.map(e=>[e.profile_hash,Number(e.views)]));
  const rows=profiles.filter(p=>kind==='all'||byExposure.has(p.profile_hash)).map(p=>{const owned=links.filter(l=>l.profile_hash===p.profile_hash);return{profileHash:p.profile_hash,expiresAt:p.expires_at,views:byExposure.get(p.profile_hash)||0,identities:owned.map(l=>({type:l.kind,advertiser:l.advertiser,expiresAt:l.expires_at})),...Object.fromEntries(destinations.map(d=>{const e=eligibility(owned,d,configs.find(c=>c.destination===d));return[d,{ready:e.ready,reasons:e.reasons}];}))};});
  return{publisherId:pid,kind,campaignId,retentionDays:30,total:rows.length,reachOnly:rows.filter(r=>!r.meta.ready&&!r.google.ready).length,metaReady:rows.filter(r=>r.meta.ready).length,googleReady:rows.filter(r=>r.google.ready).length,adViewers:rows.filter(r=>r.views>0).length,profiles:rows,destinations:configs.map(c=>({destination:c.destination,accountId:c.account_id,advertiser:c.advertiser,evidence:c.evidence,enabled:Boolean(c.enabled)})),delivery:'not-connected',verification:'operator-recorded; platform eligibility and match not verified'};
 }
 async function exportAudience(input){
  check(destinations.includes(input.destination),'Choose a destination.');const result=await summary(input.publisherId,input),config=await s.one('SELECT * FROM audience_destinations WHERE publisher_id=? AND destination=?',input.publisherId,input.destination);
  const ready=result.profiles.filter(p=>p[input.destination].ready);check(ready.length>0,'No export-ready profiles. Resolve identity and permission blockers first.',409);
  const all=await s.all('SELECT * FROM identity_links WHERE publisher_id=? AND expires_at>?',input.publisherId,s.clock()),records=new Set();for(const p of ready){const e=eligibility(all.filter(l=>l.profile_hash===p.profileHash),input.destination,config);for(const l of e.links)records.add(l.kind+','+l.value);}
  check(records.size>0,'No eligible identities remain.',409);const id='exp_'+randomUUID();await s.run('INSERT INTO audience_export_audit VALUES(?,?,?,?,?,?,?)',id,input.publisherId,input.destination,ready.length,records.size,s.clock(),'prepared-not-sent');
  return{exportId:id,status:'prepared-not-sent',profileCount:ready.length,identifierCount:records.size,accountId:config.account_id,records:[...records].map(v=>{const[type,value]=v.split(',');return{type,value};}),notice:'Prepared identity data only. No API connection, platform match, acceptance, or campaign delivery is claimed.'};
 }
 return{link,unlink,saveDestination,summary,exportAudience,bind};
}
