import {randomUUID,timingSafeEqual} from 'node:crypto';
import {check,webUrl} from './validation.mjs';
export const buyingTypes=['CPM','CPC','CPA','CPL'];
// Historic *_milli columns retain their names. USD uses integer microdollars;
// untouched legacy MMK uses integer milli-kyat. Never add unlike currencies.
export const moneyScale=currency=>currency==='USD'?1000000:1000;
export function financialInput(input,prior){
 const currency=input.currency??prior?.currency??'USD',buyingType=input.buyingType??prior?.buying_type??'CPM';
 check(['USD','MMK'].includes(currency),'Unsupported currency.');check(buyingTypes.includes(buyingType),'Choose CPM, CPC, CPA or CPL.');
 if(prior){check(currency===prior.currency,'Use the audited currency migration to change existing money.');check(buyingType===prior.buying_type||!prior.impressions&&!prior.clicks&&!prior.spent_milli,'Buying type cannot change after delivery. Create a new campaign.');}
 const scale=moneyScale(currency),budget=Number(input.budget),rate=Number(input.rate??input.cpm);
 check(Number.isFinite(budget)&&budget>0&&budget<=1e9,'Budget must be positive and no more than 1 billion.');check(Number.isFinite(rate)&&rate>0&&rate<=1e6,'CPM / buying rate must be positive and no more than 1 million.');
 const budgetUnits=Math.round(budget*scale),unitCost=Math.round(rate*scale/(buyingType==='CPM'?1000:1));
 check(Number.isSafeInteger(budgetUnits)&&Number.isSafeInteger(unitCost)&&unitCost>0,'Rate is below the supported currency precision.');check(budgetUnits>=unitCost,'Budget must cover at least one billable event.');
 return{currency,buyingType,budgetUnits,unitCost};
}
export function publicCampaign(c){const {conversion_key,...rest}=c;const scale=moneyScale(c.currency),rate=c.cpm*(c.buying_type==='CPM'?1000:1)/scale;return{...rest,rate,cpm:rate,budget:c.budget_milli/scale,spent:c.spent_milli/scale,reserved:c.reserved_milli/scale,tracking:JSON.parse(c.tracking_json||'{}')};}
export function trackingInput(value={}){
 check(value&&typeof value==='object'&&!Array.isArray(value),'Invalid tracking configuration.');
 const urls=key=>{const list=value[key]??[];check(Array.isArray(list)&&list.every(v=>typeof v==='string'),'Tracking URLs must be text.');const clean=list.map(v=>v.trim()).filter(Boolean);check(clean.length<=5,'Use up to five tracking URLs per event.');return clean.map(v=>{check(typeof v==='string'&&v.length<=2000,'Tracking URL is too long.');const u=webUrl(v);check(u.protocol==='https:'&&!u.hash&&!/[\r\n]/.test(v),'Tracking URLs require HTTPS without fragments.');check(!/^(localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[)/i.test(u.hostname)&&!u.hostname.endsWith('.local'),'Use a public tracking host.');return u.href;});};
 check(value.appendClickId===undefined||typeof value.appendClickId==='boolean','Click ID option must be a boolean.');
 return{impressionUrls:urls('impressionUrls'),clickUrls:urls('clickUrls'),appendClickId:!!value.appendClickId};
}
export function resolvedTrackers(c,kind){const t=JSON.parse(c.tracking_json||'{}'),values={CAMPAIGN_ID:c.campaign_id||c.id,CREATIVE_ID:c.creative_id,PLACEMENT_ID:c.placement_id,TIMESTAMP:String(Date.now()),CACHEBUSTER:randomUUID()};return(t[kind]||[]).map(url=>url.replace(/\[([A-Z_]+)\]|%5B([A-Z_]+)%5D/gi,(all,a,b)=>encodeURIComponent(values[a||b]??all)));}
export function clickDestination(d,destination=d.destination){const u=new URL(destination);if(JSON.parse(d.tracking_json||'{}').appendClickId)u.searchParams.set('max_click_id',d.token);return u.href;}

export function secretMatches(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
export function conversionInput(input){check(input&&typeof input==='object','Invalid conversion.');check(typeof input.clickId==='string'&&/^[A-Za-z0-9_-]{43}$/.test(input.clickId),'A MAX click ID is required.');check(typeof input.eventId==='string'&&/^[A-Za-z0-9_.:-]{1,100}$/.test(input.eventId),'Use an event ID such as an order or lead ID, without personal data.');check(['lead','purchase','conversion'].includes(input.event),'Choose lead, purchase or conversion.');check(input.currency==='USD','Conversion values must be USD.');const value=Number(input.value??0);check(Number.isFinite(value)&&value>=0&&value<=1e9,'Invalid conversion value.');return{...input,valueMicros:Math.round(value*1000000)};}
