// Explicit, one-shot deployment maintenance. No public admin endpoint, credentials or visitors are created.
const mode=process.env.REACH_PIPELINE_SETUP;
if(mode){
 if(!['inspect','apply'].includes(mode))throw new Error('Unsupported Pipeline setup mode.');
 const {createRemoteStore}=await import('../server/remote-store.mjs');
 const {createAudienceService}=await import('../server/audience-service.mjs');
 const {createPublisherSDK}=await import('../server/publisher-sdk.mjs');
 const {createNetworkService}=await import('../server/network-service.mjs');
 const {readFile}=await import('node:fs/promises');
 if(!process.env.TURSO_DATABASE_URL||!process.env.TURSO_AUTH_TOKEN)throw new Error('Reach deployment database is required.');
 const s=await createRemoteStore({url:process.env.TURSO_DATABASE_URL,authToken:process.env.TURSO_AUTH_TOKEN});
 try{
  const client=await s.one('SELECT id,name,origin,enabled FROM publishers WHERE origin=?','https://pipeline.business'),publisher=await s.one('SELECT id,name,origin,enabled FROM publishers WHERE origin=?','https://sidestreetguides.com');
  if(!client?.enabled||!publisher?.enabled)throw new Error('Both approved live publishers must exist and be enabled.');
  const sdk=createPublisherSDK(s,createAudienceService(s)),network=createNetworkService(s),before={client:await sdk.config(client.id),publisher:await sdk.config(publisher.id)};
  const existingCreatives=await s.all("SELECT id,name,width,height,gender,age_group,device FROM creatives WHERE lower(name) LIKE '%pipeline%'");
  if(mode==='inspect'){console.log('PIPELINE_INSPECT '+JSON.stringify({client,publisher,before,creatives:existingCreatives,pools:await s.all('SELECT id,name,source_publisher_id,days FROM retarget_pools')}));}
  else{
   for(const [site,label]of [[client,'Optional Reach network retargeting remembers visits to pipeline.business so Pipeline ads can appear on sidestreetguides.com after separate visitor agreement. Country and device category may be retained for up to 90 days.'],[publisher,'Optional Reach network retargeting can show Pipeline ads to visitors who previously visited pipeline.business and separately agreed. Browser restrictions may prevent matching.']]){
    const c=await sdk.config(site.id),noticeText=c.noticeText.includes(label)?c.noticeText:[c.noticeText,label].filter(Boolean).join('\n');
    if(!c.collectionEnabled||!c.networkEnabled||noticeText!==c.noticeText)await sdk.save(site.id,{...c,collectionEnabled:true,networkEnabled:true,noticeText});
   }
   const pools=[];for(const days of [7,14,30,90]){let p=await s.one("SELECT * FROM retarget_pools WHERE source_publisher_id=? AND name=? AND days=? AND country='all' AND device='all'",client.id,`Pipeline visitors | Last ${days} days`,days);if(!p){const added=await network.createPool({name:`Pipeline visitors | Last ${days} days`,sourcePublisherId:client.id,publisherIds:[publisher.id],days,country:'all',device:'all',evidence:'User-authorized Pipeline to Sidestreet SDK retargeting setup, 2026-12-03'});p=await s.one('SELECT * FROM retarget_pools WHERE id=?',added.id);}if(!await s.one('SELECT pool_id FROM retarget_pool_destinations WHERE pool_id=? AND publisher_id=?',p.id,publisher.id))throw new Error('Existing pool does not authorize Sidestreet.');pools.push({id:p.id,name:p.name,days:p.days});}
   let creative=existingCreatives.find(c=>c.width===300&&c.height===250&&c.gender==='all'&&c.age_group==='all'&&c.device==='all'&&c.name==='Pipeline | Return to your pipeline | Retarget 300x250');
   if(!creative){const data=(await readFile(new URL('../public/creative-assets/pipeline-retarget-300x250.png',import.meta.url))).toString('base64');creative=await s.addCreative({name:'Pipeline | Return to your pipeline | Retarget 300x250',mime:'image/png',data,gender:'all',ageGroup:'all',device:'all'});}
   const placement=await s.one('SELECT * FROM placements WHERE id=? AND publisher_id=? AND enabled=1','pl_7a287e6c9359468c97256f9147dde3de',publisher.id);if(!placement||placement.width!==300||placement.height!==250)throw new Error('Live Sidestreet homepage 300x250 placement required.');
   const name='Pipeline retarget | Sidestreet homepage | Last 7 days';let campaign=await s.one('SELECT id,name,status FROM campaigns WHERE name=? AND placement_id=?',name,placement.id);
   if(!campaign){const added=await s.addCampaign({name,brand:'Pipeline',creativeId:creative.id,placementId:placement.id,destination:'https://pipeline.business/',status:'Active',budget:100000,cpm:1000,country:'all',adCategory:'all',interestTargets:[],sourceTarget:''});campaign=await s.one('SELECT id,name,status FROM campaigns WHERE id=?',added.id);}
   await network.bindCampaign({campaignId:campaign.id,poolId:pools.find(p=>p.days===7).id});
   const result={client,publisher,placement:{id:placement.id,name:placement.name,width:placement.width,height:placement.height},pools,creative:{id:creative.id,width:300,height:250},campaign,before,after:{client:await sdk.config(client.id),publisher:await sdk.config(publisher.id)}};
   await s.run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','pipeline_network_setup_2026_12_03',JSON.stringify(result));
   console.log('PIPELINE_SETUP_RESULT '+JSON.stringify({...result,before:undefined,after:{client:{networkEnabled:result.after.client.networkEnabled,noticeVersion:result.after.client.noticeVersion},publisher:{networkEnabled:result.after.publisher.networkEnabled,noticeVersion:result.after.publisher.noticeVersion}}}));
  }
 }finally{await s.close();}
}
