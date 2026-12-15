import {check} from './validation.mjs';
import {moneyScale} from './billing.mjs';

const day=86400000,offset=23400000;
const date=ms=>new Date(ms+offset).toISOString().slice(0,10);
function midnight(value){
 check(/^\d{4}-\d{2}-\d{2}$/.test(value),'Use YYYY-MM-DD report dates.');
 const ms=Date.parse(value+'T00:00:00+06:30');
 check(Number.isFinite(ms)&&date(ms)===value,'Invalid report date.');
 return ms;
}
export function salesPeriod(query,now){
 const range=query.get('range')||'30d';
 check(['7d','30d','90d','all','custom'].includes(range),'Choose a valid report period.');
 if(range==='all')return{range,start:0,end:Number.MAX_SAFE_INTEGER,startDate:null,endDate:null,timeZone:'Asia/Yangon'};
 const endDate=range==='custom'?query.get('end')||'':date(now);
 const end=midnight(endDate)+day;
 const startDate=range==='custom'?query.get('start')||'':date(end-Number(range.slice(0,-1))*day);
 const start=midnight(startDate);
 check(start<end,'Report start date must not be after the end date.');
 return{range,start,end,startDate,endDate,timeZone:'Asia/Yangon'};
}
const fields=['sales','served','impressions','viewable','clicks','conversions','leads'];
function metrics(row){const scale=moneyScale(row.currency),sales=Math.round(row.sales*scale)/scale;return{...row,sales,ctr:row.impressions?row.clicks/row.impressions*100:0,ecpm:row.impressions?sales/row.impressions*1000:0};}
function empty(){return Object.fromEntries(fields.map(k=>[k,0]));}

export async function publisherSalesReport(s,query=new URLSearchParams()){
 const period=salesPeriod(query,s.clock()),publisherId=query.get('publisherId')||'',q=(query.get('q')||'').trim().toLowerCase();
 const bounds=[period.start,period.end];
 const inRange=column=>`${column}>=b.start AND ${column}<b.end`;
 const [publishers,placements,delivery,conversions]=await Promise.all([
  s.all('SELECT id,name,origin,region,category,enabled FROM publishers ORDER BY name,id'),
  s.all('SELECT id,publisher_id,name,width,height,enabled FROM placements ORDER BY name,id'),
  s.all(`WITH bounds AS (SELECT ? AS start,? AS end)
   SELECT d.placement_id,d.currency,GROUP_CONCAT(DISTINCT d.campaign_id) AS campaign_ids,
    SUM(CASE WHEN ${inRange('d.created_at')} THEN 1 ELSE 0 END) AS served,
    SUM(CASE WHEN ${inRange('d.impression_at')} THEN 1 ELSE 0 END) AS impressions,
    SUM(CASE WHEN ${inRange('d.viewable_at')} THEN 1 ELSE 0 END) AS viewable,
    SUM(CASE WHEN ${inRange('d.click_at')} THEN 1 ELSE 0 END) AS clicks,
    SUM(CASE WHEN ${inRange('d.billed_at')} THEN d.charged_milli ELSE 0 END) AS charged
   FROM decisions d CROSS JOIN bounds b
   WHERE (${['created_at','impression_at','viewable_at','click_at','billed_at'].map(k=>`(${inRange('d.'+k)})`).join(' OR ')})
   GROUP BY d.placement_id,d.currency`,...bounds),
  s.all(`SELECT d.placement_id,d.currency,GROUP_CONCAT(DISTINCT d.campaign_id) AS campaign_ids,
   COUNT(*) AS conversions,SUM(v.event='lead') AS leads
   FROM conversions v JOIN decisions d ON d.token=v.decision_token
   WHERE v.created_at>=? AND v.created_at<? GROUP BY d.placement_id,d.currency`,...bounds)
 ]);
 if(publisherId)check(publishers.some(p=>p.id===publisherId),'Publisher not found.',404);
 const currencies=new Set(['USD',...delivery.map(r=>r.currency),...conversions.map(r=>r.currency)]);
 const delivered=new Map(delivery.map(r=>[r.placement_id+'|'+r.currency,r]));
 const converted=new Map(conversions.map(r=>[r.placement_id+'|'+r.currency,r]));
 const chosen=publishers.filter(p=>(!publisherId||p.id===publisherId)&&(!q||(p.name+' '+p.origin).toLowerCase().includes(q)));
 const rows=[],slots=[];
 for(const p of chosen)for(const currency of currencies){
  const sum=empty(),campaignIds=new Set(),ps=placements.filter(l=>l.publisher_id===p.id);
  for(const l of ps){
   const key=l.id+'|'+currency,d=delivered.get(key)||{},v=converted.get(key)||{};
   const values={sales:Number(d.charged||0)/moneyScale(currency),served:Number(d.served||0),impressions:Number(d.impressions||0),viewable:Number(d.viewable||0),clicks:Number(d.clicks||0),conversions:Number(v.conversions||0),leads:Number(v.leads||0)};
   for(const field of fields)sum[field]+=values[field];
   const ids=new Set([...(d.campaign_ids||'').split(','),...(v.campaign_ids||'').split(',')].filter(Boolean));
   for(const id of ids)campaignIds.add(id);
   slots.push(metrics({...l,publisherId:p.id,publisherName:p.name,origin:p.origin,currency,campaigns:ids.size,...values}));
  }
  rows.push(metrics({...p,currency,placements:ps.length,campaigns:campaignIds.size,...sum}));
 }
 rows.sort((a,b)=>b.sales-a.sales||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
 const totals={};
 for(const r of rows){const t=totals[r.currency]??={currency:r.currency,publishers:0,...empty()};t.publishers++;for(const f of fields)t[f]+=r[f];}
 for(const t of Object.values(totals))Object.assign(t,metrics(t));
 return{period,publishers:rows,placements:slots,totals,definition:'Recorded sales are gross advertiser charges attributed to the actual serving placement, before any publisher revenue share or payout. Each metric uses its own event date in MMT. Delayed conversion charges belong to their billing date; historic events are not inferred from campaign assignments.'};
}
export function publisherSalesCSV(report,currency='USD'){
 check(['USD','MMK'].includes(currency),'Unsupported report currency.');
 const cell=value=>'"'+String(typeof value==='string'&&/^\s*[=+@-]/.test(value)?"'"+value:value).replaceAll('"','""')+'"';
 const rows=report.publishers.filter(p=>p.currency===currency);
 return ['Publisher,Website,Currency,Recorded sales,Served ads,Impressions,Viewable impressions,Clicks,CTR %,eCPM,Conversions,Leads,Placements,Campaigns,Period start,Period end,Time zone',...rows.map(p=>[p.name,p.origin,p.currency,p.sales,p.served,p.impressions,p.viewable,p.clicks,p.ctr,p.ecpm,p.conversions,p.leads,p.placements,p.campaigns,report.period.startDate||'All time',report.period.endDate||'All time',report.period.timeZone].map(cell).join(','))].join('\r\n');
}
