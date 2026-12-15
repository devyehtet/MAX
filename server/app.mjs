import {measurementReport} from './measurement.mjs';
import {publisherSalesReport,publisherSalesCSV} from './publisher-sales.mjs';
import {resolvePublisher} from './publisher-auto.mjs';
import {clickDestination,resolvedTrackers} from './billing.mjs';
import {createRichMediaService,formats} from './rich-media.mjs';
import {richCSP,richDecision,renderRichAd} from './rich-render.mjs';
import {createNetworkService} from './network-service.mjs';
import {createIdentityService} from './identity-service.mjs';
import {requestSource} from './sources.mjs';
import{createPublisherSDK}from'./publisher-sdk.mjs';
import{createAudienceService}from'./audience-service.mjs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { randomBytes, createHash, timingSafeEqual, scryptSync } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.mjs';
import { HttpError, check, origin } from './validation.mjs';
import { renderAd, emptyAd } from './render.mjs';
import {pageContext,detectCountry,detectDevice,verifyAudience,signAudience} from './segments.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const pixel=Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon'};
export function createApp(options={}) {
 const port=options.port??Number(process.env.PORT||5191);const production=options.production??process.env.NODE_ENV==='production';
 const base=origin(options.baseUrl||process.env.PUBLIC_ORIGIN||`http://localhost:${port}`);
 const password=options.adminPassword??process.env.ADMIN_PASSWORD??'';
 check(!production||password.length>=16,'Production requires ADMIN_PASSWORD of at least 16 characters.',500);
 check(!production||base.startsWith('https://'),'Production requires PUBLIC_ORIGIN with HTTPS.',500);
 const store=options.store||createStore(options.dbPath||process.env.DATABASE_PATH||resolve(root,'.data/reach.sqlite'),options);
 const rich=createRichMediaService(store);const network=createNetworkService(store);const identity=createIdentityService(store);const audiences=createAudienceService(store);const sdk=createPublisherSDK(store,audiences);
 if(!options.store)store.run('DELETE FROM sessions'); // Signing in again is required after a server restart.
 const allowed=new Set([base,...(!production?[`http://localhost:${port}`,`http://127.0.0.1:${port}`,'http://localhost:5190','http://127.0.0.1:5190']:[])]);
 const salt=randomBytes(32);const passwordHash=scryptSync(password,salt,32);const rates=new Map();
 function rate(key,max){const now=Date.now();let r=rates.get(key);if(!r||now-r.time>60000){r={time:now,count:0};rates.set(key,r);}check(++r.count<=max,'Too many requests. Try again in a minute.',429);if(rates.size>10000){for(const [k,v]of rates)if(now-v.time>60000)rates.delete(k);if(rates.size>10000)rates.delete(rates.keys().next().value);}}
 const hash=s=>createHash('sha256').update(s).digest('hex');
 async function admin(req){const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('reach_session='))?.slice(14);const session=token&&await store.one('SELECT expires_at FROM sessions WHERE token_hash=?',hash(token));check(session&&session.expires_at>store.clock(),'Sign in to manage your network.',401);}
 async function json(req){if(req.body!==undefined){const value=typeof req.body==='string'?JSON.parse(req.body):req.body;check(JSON.stringify(value).length<=3000000,'Request body is too large.',413);return value;}const chunks=[];let len=0;for await(const chunk of req){len+=chunk.length;check(len<=3000000,'Request body is too large.',413);chunks.push(chunk);}try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new HttpError(400,'Invalid JSON body.');}}
 const send=(res,status,body,type='application/json; charset=utf-8',headers={})=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...headers});res.end(typeof body==='object'&&!Buffer.isBuffer(body)?JSON.stringify(body):body);};
 const handler=async(req,res)=>{const url=new URL(req.url,'http://internal');const path=url.pathname;try{
  const hostOrigin=`${base.startsWith('https:')?'https':'http'}://${req.headers.host}`;check(allowed.has(hostOrigin),'Unrecognized host.',421);
  const method=req.method;
  if(path==='/network/bridge'&&method==='GET'){
   const p=await network.policy(url.searchParams.get('publisher'));check(p.networkEnabled,'Network matching is paused.',403);
   const config=JSON.stringify({publisherId:p.id,origin:p.origin}).replaceAll('<','\\u003c'),nonce=randomBytes(18).toString('base64');
   return send(res,200,`<!doctype html><html><head><meta charset="utf-8"><title>MAX network consent bridge</title></head><body><script nonce="${nonce}">window.REACH_NETWORK_BRIDGE=${config};</script><script src="/network-bridge.js"></script></body></html>`,'text/html; charset=utf-8',{'Content-Security-Policy':`default-src 'none'; script-src 'nonce-${nonce}' ${base}; connect-src ${base}; frame-ancestors ${p.origin}; base-uri 'none'; form-action 'none'`});
  }
  if(['/network/bootstrap','/network/confirm'].includes(path)&&method==='POST'){
   check(req.headers.origin===base,'Network requests must come from the MAX bridge.',403);check(req.headers['content-type']?.startsWith('application/json'),'Use application/json.',415);rate('network:'+req.socket.remoteAddress,180);const input=await json(req);check(JSON.stringify(input).length<=3000,'Invalid network request.');
   if(path==='/network/bootstrap'){const result=await network.bootstrap(input,req);return send(res,200,{challenge:result.challenge},undefined,{'Set-Cookie':`reach_network=${result.cookie}; Path=/network; HttpOnly; SameSite=${production?'None':'Lax'}; Max-Age=${result.maxAge}${production?'; Secure':''}`});}
   return send(res,200,await network.confirm(input,req,options.trustVercelGeo===true));
  }
  if(path==='/sdk/v1/resolve'){
   check(method==='GET','Method not allowed.',405);
   const config=await resolvePublisher(store,req.headers.origin);
   return send(res,200,config,undefined,{'Access-Control-Allow-Origin':config.origin,'Vary':'Origin'});
  }
  if(path.startsWith('/sdk/v1/publishers/')){
   const parts=path.split('/'),pid=parts[4],kind=parts[5];check(parts.length===6&&['config','audience'].includes(kind),'SDK route not found.',404);
   let requestOrigin=req.headers.origin;
   // Same-origin browser GETs omit Origin. Only the public config read may use
   // our exact HTTPS/localhost Referer; audience writes still require Origin.
   if(!requestOrigin&&method==='GET'&&kind==='config'){
    try{if(new URL(req.headers.referer).origin===base)requestOrigin=base;}catch{}
   }
   const scopedConfig=await sdk.authorizeOrigin(pid,requestOrigin);res.setHeader('Access-Control-Allow-Origin',requestOrigin);res.setHeader('Vary','Origin');
   if(method==='OPTIONS')return send(res,204,'','text/plain',{'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'300'});
   if(kind==='config'&&method==='GET')return send(res,200,scopedConfig);
   if(kind==='audience'&&method==='POST'){rate('sdk:'+pid+':'+req.socket.remoteAddress,180);check(req.headers['content-type']?.startsWith('application/json'),'Use application/json.',415);return send(res,200,await sdk.audience(pid,requestOrigin,await json(req)));}
   throw new HttpError(405,'Method not allowed.');
  }
  if(path==='/audience/profile' &&method==='POST'){rate('audience:'+req.socket.remoteAddress,180);return send(res,200,await audiences.handle(await json(req),req.headers));}
  if(path.startsWith('/api/')){
   res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'");
   if(!['GET','HEAD'].includes(method)){check(allowed.has(req.headers.origin),'This management request must come from the dashboard.',403);check(req.headers['content-type']?.startsWith('application/json'),'Use application/json.',415);}
   if(path==='/api/session'&&method==='GET'){let authenticated=true;try{await admin(req);}catch{authenticated=false;}return send(res,200,{authenticated,localMode:!production&&!password,baseUrl:base});}
   if(path==='/api/session'&&method==='POST'){
    rate('login:'+req.socket.remoteAddress,8);const input=await json(req);const local=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress);check(password?timingSafeEqual(passwordHash,scryptSync(String(input.password||'').slice(0,1024),salt,32)):!production&&local,'Incorrect password.',401);
    const token=randomBytes(32).toString('base64url');await store.run('DELETE FROM sessions WHERE expires_at<=?',store.clock());await store.run('INSERT INTO sessions VALUES(?,?)',hash(token),store.clock()+8*3600000);
    return send(res,200,{ok:true},undefined,{'Set-Cookie':`reach_session=${token}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=28800${base.startsWith('https:')?'; Secure':''}`});
   }
   await admin(req);
   if(path==='/api/session'&&method==='DELETE'){const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('reach_session='))?.slice(14);if(token)await store.run('DELETE FROM sessions WHERE token_hash=?',hash(token));return send(res,200,{ok:true},undefined,{'Set-Cookie':'reach_session=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0'});}
   if(path==='/api/pools'&&method==='GET')return send(res,200,await network.summary());
   if(path==='/api/pools'&&method==='POST')return send(res,201,await network.createPool(await json(req)));
   if(path==='/api/pools/campaign'&&method==='PUT')return send(res,200,await network.bindCampaign(await json(req)));
   if(/^\/api\/pools\/pool_[a-f0-9]{32}$/.test(path)&&method==='PATCH')return send(res,200,await network.setEnabled(path.split('/')[3],(await json(req)).enabled));
   if(path==='/api/identity/summary'&&method==='GET')return send(res,200,await identity.summary(url.searchParams.get('publisherId'),{kind:url.searchParams.get('kind')||'all',campaignId:url.searchParams.get('campaignId')||''}));
   if(path==='/api/identity/link'&&method==='POST')return send(res,200,await identity.link(await json(req)));
   if(path==='/api/identity/link'&&method==='DELETE')return send(res,200,await identity.unlink(await json(req)));
   if(path==='/api/identity/destination'&&method==='PUT')return send(res,200,await identity.saveDestination(await json(req)));
   if(path==='/api/identity/export'&&method==='POST')return send(res,200,await identity.exportAudience(await json(req)));
   if(path==='/api/audience/summary'&&method==='GET')return send(res,200,await audiences.summary());
   if(path==='/api/audience/train'&&method==='POST')return send(res,200,await audiences.train((await json(req)).publisherId));
   if(path==='/api/audience/activate'&&method==='POST'){const input=await json(req);return send(res,200,await audiences.activate(input.publisherId,input.enabled));}
   if(/^\/api\/publishers\/[^/]+\/sdk$/.test(path)&&method==='GET')return send(res,200,await sdk.config(path.split('/')[3]));
   if(/^\/api\/publishers\/[^/]+\/sdk$/.test(path)&&method==='PUT')return send(res,200,await sdk.save(path.split('/')[3],await json(req)));
   if(path==='/api/bootstrap' &&method==='GET'){const data=await store.bootstrap(base);return send(res,200,{...data,measurement:await measurementReport(store,data.campaigns)});}
   if(path==='/api/publisher-sales'&&method==='GET')return send(res,200,await publisherSalesReport(store,url.searchParams));
   if(path==='/api/publisher-sales.csv'&&method==='GET')return send(res,200,publisherSalesCSV(await publisherSalesReport(store,url.searchParams),url.searchParams.get('currency')||'USD'),'text/csv; charset=utf-8',{'Content-Disposition':'attachment; filename="max-publisher-sales.csv"'});
   if(path==='/api/rich-formats'&&method==='GET')return send(res,200,{formats,unsupported:['Google Studio Enabler','MRAID in-app','VPAID and instream VAST player integrations','Google dynamic-feed connectors']});
   if(path==='/api/rich-creatives'&&method==='POST')return send(res,201,await rich.save(await json(req)));
   if(/^\/api\/rich-creatives\/cr_[a-f0-9]{32}$/.test(path)&&method==='PUT')return send(res,200,await rich.save(await json(req),path.split('/')[3]));
   if(/^\/api\/creatives\/cr_[a-f0-9]{32}\/content$/.test(path)&&method==='PUT')return send(res,200,await rich.replaceImage(path.split('/')[3],await json(req)));
   if(/^\/api\/creatives\/cr_[a-f0-9]{32}\/preview$/.test(path)&&method==='GET'){const c=await store.creative(path.split('/')[3]);check(c,'Creative not found.',404);const nonce=randomBytes(18).toString('base64');return send(res,200,c.format==='image'?`<html><body style="margin:0"><img style="width:100%;height:100%;object-fit:contain" src="${base}/media/${c.id}?v=${c.version}"></body></html>`:renderRichAd(base,await richDecision(store,{...c,creative_id:c.id},base),nonce,'',true),'text/html; charset=utf-8',{'Content-Security-Policy':richCSP(base,nonce,base)});}
   if(path==='/api/creatives'&&method==='POST')return send(res,201,await store.addCreative(await json(req)));
   if(/^\/api\/creatives\/[^/]+\/variants$/.test(path)&&method==='POST')return send(res,201,await store.createVariants(path.split('/')[3],await json(req)));
   if(/^\/api\/creatives\/cr_[a-f0-9]{32}$/.test(path)&&method==='DELETE'){const cid=path.split('/')[3];check(await store.one('SELECT id FROM creatives WHERE id=?',cid),'Creative not found.',404);check(!(await store.one('SELECT id FROM campaigns WHERE creative_id=? LIMIT 1',cid)),'This creative is used by a campaign. Switch or remove that campaign first.',409);check(!(await store.one('SELECT id FROM creatives WHERE id!=? AND payload LIKE ? LIMIT 1',cid,'%'+cid+'%')),'This image is used inside another rich creative.',409);await store.batch([["UPDATE campaigns SET reserved_milli=MAX(0,reserved_milli-COALESCE((SELECT SUM(cost_milli) FROM decisions WHERE campaign_id=campaigns.id AND creative_id=? AND state='pending'),0)) WHERE id IN (SELECT campaign_id FROM decisions WHERE creative_id=? AND state='pending')",cid,cid],["UPDATE decisions SET state='expired' WHERE creative_id=? AND state='pending'",cid],(await store.one('SELECT token FROM decisions WHERE creative_id=? LIMIT 1',cid))?["UPDATE creatives SET payload='{\"archived\":true}',bytes=? WHERE id=?",Buffer.alloc(0),cid]:['DELETE FROM creatives WHERE id=?',cid]]);return send(res,200,{deleted:cid});}
   if(/^\/api\/creatives\/[^/]+$/.test(path)&&method==='PATCH')return send(res,200,await store.updateCreative(path.split('/')[3],await json(req)));
   if(/^\/api\/publishers\/[^/]+\/audience-key$/.test(path)&&method==='POST'){await json(req);const p=await store.audienceKey(path.split('/')[3]);return send(res,200,{publisherId:p.id,origin:p.origin,signingKey:p.audience_key});}
   if(/^\/api\/publishers\/[^/]+\/audience-token$/.test(path)&&method==='POST'){const input=await json(req);const p=await store.audienceKey(path.split('/')[3]);return send(res,200,{token:signAudience(p.audience_key,p.id,input,store.clock()),expiresInSeconds:3600});}
   if(path==='/api/publishers'&&method==='POST')return send(res,201,await store.addPublisher(await json(req)));
   if(path==='/api/placements'&&method==='POST')return send(res,201,await store.addPlacement(await json(req)));
   if(/^\/api\/placements\/[^/]+\/copy-campaigns$/.test(path)&&method==='POST')return send(res,201,await store.copyPlacementCampaigns(path.split('/')[3],(await json(req)).sourcePlacementId));
   if(path==='/api/campaigns'&&method==='POST')return send(res,201,await store.addCampaign(await json(req)));
   if(path.startsWith('/api/campaigns/')&&method==='PATCH')return send(res,200,await store.updateCampaign(path.split('/')[3],await json(req)));
   if(path.startsWith('/api/placements/')&&method==='PATCH')return send(res,200,await store.setPlacement(path.split('/')[3],(await json(req)).enabled));
   if(/^\/api\/campaigns\/cam_[a-f0-9]{32}\/tracking$/.test(path)&&method==='GET')return send(res,200,{...await store.conversionSetup(path.split('/')[3]),endpoint:base+'/track/conversion'});
   if(path==='/api/settings/usd-demo-relabel'&&method==='POST'){const input=await json(req);check(input.confirmDemoRelabel===true,'Confirm this is demo money and that numeric amounts must stay unchanged.');return send(res,200,await store.relabelUSD());}
   if(path==='/api/settings'&&method==='PUT')return send(res,200,await store.saveSettings(await json(req)));
   if(path==='/api/report.csv'&&method==='GET'){
    const cell=v=>'"'+String(typeof v==='string'&&/^[=+@-]/.test(v)?"'"+v:v).replaceAll('"','""')+'"';
    const rows=(await store.bootstrap(base)).campaigns,metrics=await measurementReport(store,rows),byId=new Map(metrics.campaigns.map(m=>[m.id,m]));const headers=['Campaign','Brand','Status','Publisher','Placement','Gender','Age group','Device','Country','Ad category','Visitor interests','Campaign source','Currency','Buying type','Unit rate','Budget','Spend','Served ads','Impressions','Viewable impressions','Measurable serves','Viewability %','Clicks','CTR %','eCPM','eCPC','Interactions','Engaged ads','Engagement rate %','Video starts','Video 25%','Video 50%','Video 75%','Video completes','Video completion rate %','Conversions','Leads','Acquisitions','Conversion rate %','Conversion value','eCPA','eCPL','ROAS'];const csv=headers.join(',')+'\r\n'+rows.map(c=>{const m=byId.get(c.id);return[c.name,c.brand,c.status,c.publisher_name,c.placement_name,c.gender,c.age_group,c.device,c.country,c.ad_category,c.interest_targets.join(' | ')||'Any visitor',c.source_target||'Any source',c.currency,c.buying_type,c.rate,c.budget,c.spent,m.served,m.impressions,m.viewable,m.measurable,m.viewability,m.clicks,m.ctr,m.ecpm,m.ecpc,m.interactions,m.engaged,m.engagementRate,m.videoStarts,m.video25,m.video50,m.video75,m.videoCompletes,m.videoCompletionRate,m.conversions,m.leads,m.acquisitions,m.conversionRate,m.conversionValue,m.ecpa,m.ecpl,m.roas].map(cell).join(',');}).join('\r\n');return send(res,200,csv,'text/csv; charset=utf-8',{'Content-Disposition':'attachment; filename="max-campaign-report.csv"'});
   }
   throw new HttpError(404,'API route not found.');
  }
  if(path==='/track/conversion'&&method==='POST'){rate('conversion:'+req.socket.remoteAddress,120);check(!req.headers.origin,'Send conversions from your server, not browser JavaScript.',403);check(req.headers['content-type']?.startsWith('application/json'),'Use application/json.',415);const secret=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization||'')?.[1];check(secret,'Server conversion credentials required.',401);return send(res,200,await store.recordConversion(await json(req),secret));}
  check(method==='GET'||method==='HEAD','Method not allowed.',405);
  if(path==='/health')return send(res,200,{ok:true,service:'reach-ad-server'});
  if(path==='/publisher-sdk.js')return send(res,200,await readFile(resolve(root,'public/publisher-sdk.js')),'text/javascript; charset=utf-8',{'Cache-Control':'public,max-age=300','Cross-Origin-Resource-Policy':'cross-origin'});
  if(path==='/publisher-auto.js')return send(res,200,await readFile(resolve(root,'public/publisher-auto.js')),'text/javascript; charset=utf-8',{'Cache-Control':'public,max-age=300','Cross-Origin-Resource-Policy':'cross-origin'});
  if(path==='/network-bridge.js')return send(res,200,await readFile(resolve(root,'public/network-bridge.js')),'text/javascript; charset=utf-8',{'Cache-Control':'public,max-age=300'});
  if(path==='/rich-ad.js'||path==='/rich-ad.css')return send(res,200,await readFile(resolve(root,'public',path.slice(1))),path.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8',{'Cache-Control':'public,max-age=300','Cross-Origin-Resource-Policy':'cross-origin'});
  if(path.startsWith('/creative-assets/cr_')){const parts=path.split('/'),cid=parts[2],assetPath=parts.slice(3).map(decodeURIComponent).join('/'),a=await rich.asset(cid,assetPath);let bytes=a.bytes;const nonce=randomBytes(18).toString('base64'),token=url.searchParams.get('token');let click='';if(token&&token!=='preview'){const d=await store.one("SELECT d.token,pub.origin AS publisher_origin FROM decisions d JOIN campaigns c ON c.id=d.campaign_id JOIN placements p ON p.id=d.placement_id JOIN publishers pub ON pub.id=p.publisher_id WHERE d.token=? AND d.creative_id=? AND d.state!='expired' AND c.status='Active' AND d.created_at>?",token,cid,store.clock()-86400000);if(d)click=base+'/click/'+d.token;}
   if(a.mime.startsWith('text/html')){const shim=`<script nonce="${nonce}">window.clickTag=${JSON.stringify(click)};window.ReachAd={exit:function(){parent.postMessage({type:'reach-html5-exit'},'*')},expand:function(){parent.postMessage({type:'reach-html5-expand'},'*')},collapse:function(){parent.postMessage({type:'reach-html5-collapse'},'*')}};window.addEventListener('keydown',function(e){if(e.key==='Escape')window.ReachAd.collapse();},true);</script>`;const html=bytes.toString('utf8');bytes=Buffer.from(/<head[^>]*>/i.test(html)?html.replace(/<head[^>]*>/i,h=>h+shim):html.replace(/^(<!doctype[^>]*>)?/i,h=>h+shim));}
   return send(res,200,bytes,a.mime,{'Access-Control-Allow-Origin':'*','Cross-Origin-Resource-Policy':'cross-origin','Content-Security-Policy':`sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; default-src 'none'; script-src 'unsafe-inline' ${base}; style-src 'unsafe-inline' ${base}; img-src ${base} data:; media-src ${base} data:; font-src ${base} data:; connect-src ${base}/creative-assets/${cid}/; base-uri 'none'; form-action 'none'`});}
  if(path.startsWith('/engagement/')){rate('engage:'+req.socket.remoteAddress,240);await rich.engage(path.split('/')[2],url.searchParams.get('event'));return send(res,200,pixel,'image/gif',{'Cross-Origin-Resource-Policy':'cross-origin'});}
  if(path==='/parallax-cube.js')return send(res,200,await readFile(resolve(root,'public/parallax-cube.js')),'text/javascript; charset=utf-8');
  if(path==='/rich-experiences.js')return send(res,200,await readFile(resolve(root,'public/rich-experiences.js')),'text/javascript; charset=utf-8');
  if(path==='/adtag.js')return send(res,200,await readFile(resolve(root,'public/adtag.js')),'text/javascript; charset=utf-8',{'Cache-Control':'public,max-age=300','Cross-Origin-Resource-Policy':'cross-origin'});
  if(path.startsWith('/media/')){const c=await store.creative(path.split('/')[2]);check(c,'Creative not found.',404);return send(res,200,Buffer.from(c.bytes),c.mime,{'Cache-Control':'public,max-age=86400,immutable','Cross-Origin-Resource-Policy':'cross-origin','Content-Security-Policy':"default-src 'none'; sandbox"});}
  if(path.startsWith('/serve/')){
   const pid=path.split('/')[2];rate('serve:'+pid+':'+req.socket.remoteAddress,120);let site='';try{site=new URL(req.headers.referer).origin;}catch{}
   const publisher=await store.one('SELECT s.id,s.audience_key FROM placements p JOIN publishers s ON s.id=p.publisher_id WHERE p.id=?',pid);
   let cohort=verifyAudience(url.searchParams.get('audience'),publisher,store.clock());
   const policy=publisher?await sdk.config(publisher.id):null;
   if(cohort.sdk&&(!policy.collectionEnabled||cohort.sdkNotice!==policy.noticeVersion))cohort={gender:'unknown',ageGroup:'unknown'};
   if(policy?.urlSourceEnabled)cohort={...cohort,sources:requestSource(url.searchParams,policy)};
   const retargetPools=publisher&&req.headers['sec-gpc']!=='1'?await network.poolsFor(url.searchParams.get('reach_match'),publisher.id):[];
   const {placement,decision}=await store.decide(pid,site,{...cohort,retargetPools,device:detectDevice(req.headers),country:detectCountry(req.headers,options.trustVercelGeo===true),context:pageContext(url.searchParams.get('context'))==='general'?(cohort.interest||'general'):pageContext(url.searchParams.get('context'))});const nonce=randomBytes(18).toString('base64');
   if(decision&&cohort.profileHash)await identity.bind(decision.token,publisher.id,cohort.profileHash);
   const csp=decision?.format!=='image'&&decision?richCSP(base,nonce,placement.origin,[...resolvedTrackers(decision,'impressionUrls'),...resolvedTrackers(decision,'clickUrls')]):`default-src 'none'; img-src ${base} ${decision?[...new Set([...resolvedTrackers(decision,'impressionUrls'),...resolvedTrackers(decision,'clickUrls')].map(u=>new URL(u).origin))].join(' '):''}; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; frame-ancestors ${placement.origin}; base-uri 'none'; form-action 'none'`;
   return send(res,200,decision?(decision.format==='image'?renderAd(base,{...decision,audience_source:cohort.source},nonce,url.searchParams.get('bannerfit')==='1'&&/^[a-zA-Z0-9-]{1,64}$/.test(url.searchParams.get('bridge')||'')?url.searchParams.get('bridge'):''):renderRichAd(base,await richDecision(store,decision,base),nonce,/^[a-zA-Z0-9-]{1,64}$/.test(url.searchParams.get('bridge')||'')?url.searchParams.get('bridge'):'')):emptyAd(),'text/html; charset=utf-8',{'Content-Security-Policy':csp,'Cross-Origin-Resource-Policy':'cross-origin'});
  }
  if(path.startsWith('/impression/')){await store.record(path.split('/')[2]);return send(res,200,pixel,'image/gif',{'Cross-Origin-Resource-Policy':'cross-origin'});}
  if(path.startsWith('/click/')){let productDestination;const product=url.searchParams.get('product');if(product!==null){check(/^[0-5]$/.test(product),'Invalid product link.',400);const snapshot=await store.one('SELECT product_destinations FROM decisions WHERE token=?',path.split('/')[2]);productDestination=JSON.parse(snapshot?.product_destinations||'[]')[Number(product)];check(productDestination,'Product link not found.',404);}const d=await store.record(path.split('/')[2],true);check(d,'This ad link has expired or the campaign was paused. Reload the publisher page.',410);return send(res,302,'','text/plain',{'Location':clickDestination(d,productDestination||d.destination)});}
  const dist=resolve(options.distPath||resolve(root,'dist'));let asset;
  try{const candidate=resolve(dist,'.'+decodeURIComponent(path));check(candidate.startsWith(dist+sep)||candidate===dist,'Invalid path.',400);asset=(await stat(candidate)).isFile()?candidate:resolve(dist,'index.html');}catch(e){if(e instanceof HttpError)throw e;check(!extname(path),'File not found.',404);asset=resolve(dist,'index.html');}
  const data=await readFile(asset);return send(res,200,data,mime[extname(asset)]||'application/octet-stream',{'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'"});
 }catch(e){req.resume();const code=e.status||500;if(!e.status)console.error('Request failed:',e.message);if(!res.headersSent)send(res,code,{error:e.status?e.message:'Internal server error.'});else res.end();}};
 const server=createServer(handler);
 server.requestTimeout=15000;server.headersTimeout=10000;
 return {server,store,handler,baseUrl:base,close:()=>new Promise((resolve,reject)=>server.close(e=>{store.close();e?reject(e):resolve();}))};
}
