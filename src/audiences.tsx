import AudiencePools from './pools';
import IdentityAudience from './identity';
import {SourceAudienceManager} from './sources';
import{useEffect,useState}from'react';
import{api,type Publisher,type Campaign,type Placement}from'./api';
import{INTEREST_OPTIONS}from'./interests';
type Report={profiles:number;train:number;validation:number;ready:boolean;reasons:string[];balancedAccuracy?:number;coverage?:number};
type Entry={id:string;name:string;profiles:number;trainingProfiles:number;events:number;sourceCounts:{key:string;profiles:number}[];interestCounts:{category:string;profiles:number}[];model:null|{active:boolean;stale:boolean;version:string;trainedAt:number;reports:{gender:Report;ageGroup:Report}}};
export default function AudienceView({publishers,campaigns,placements}:{publishers:Publisher[];campaigns:Campaign[];placements:Placement[]}){
 const[summary,setSummary]=useState<{publishers:Entry[]}|null>(null),[publisherId,setPublisherId]=useState(publishers.find(p=>p.origin==='https://sidestreetguides.com')?.id||publishers[0]?.id||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const load=async()=>{try{setSummary(await api('/audience/summary'));setError('');}catch(e){setError((e as Error).message);}};
 useEffect(()=>{void load();},[]);
 const selected=summary?.publishers.find(p=>p.id===publisherId),model=selected?.model;
 async function action(path:string,body:unknown){setBusy(true);try{await api(path,'POST',body);await load();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <>
  <div className="info-banner">Interest targeting works with consented category visits. No member account, gender/age answer, paid data provider or model training is required. Configure Visitor interests in a campaign. Visitors without qualifying interests receive eligible contextual/general ads.</div>
  <section className="panel interest-summary">
   <label>Publisher<select aria-label="Audience publisher" value={publisherId} onChange={e=>setPublisherId(e.target.value)}>{publishers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
   <div className="interest-summary-grid" style={{marginTop:20}}>{[['Consented browser profiles',selected?.profiles||0],['Retained category views',selected?.events||0],['Categories with qualified profiles',selected?.interestCounts?.filter(x=>x.profiles>0).length||0]].map(([label,value])=><div className="interest-summary-card" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
   <p>Local-only profiles expire after 30 days; separately agreed network profiles can last up to 90 days. Category views expire after 30 days. Each profile retains up to 200 category views. Withdrawal deletes the profile, events and optional labels. No full URLs, email, birth dates or account names are stored in this dataset.</p>
   <button className="button secondary" disabled={busy} onClick={()=>void load()}>Refresh audience counts</button>
   {error&&<p role="alert" className="error-banner">{error}</p>}
  </section>
  <AudiencePools publishers={publishers} campaigns={campaigns} placements={placements}/>
  <IdentityAudience publisherId={publisherId}/>
  <SourceAudienceManager publisherId={publisherId} counts={selected?.sourceCounts||[]} onSaved={()=>void load()}/>
  <section className="panel interest-summary"><h2>Qualified visitor interests</h2><p>At least two views in a category and a 20% share qualify a profile for its top two interests. Counts can overlap. Use Food & drink for Restaurant campaigns, Travel for travel campaigns, or Hotels & stays for hotel campaigns. Interest targeting takes precedence over page context, while all other campaign restrictions still apply.</p><div className="interest-summary-grid">{INTEREST_OPTIONS.map(o=><div className="interest-summary-card" key={o.id}><span>{o.label}</span><strong>{selected?.interestCounts?.find(x=>x.category===o.id)?.profiles||0}</strong><span>qualified profiles</span></div>)}</div></section>
  <details className="panel interest-summary"><summary>Optional demographic models (not required for interests)</summary><p>Training-opted profiles: {selected?.trainingProfiles||0}. Model: {model?.active?'Active estimates':model?.stale?'Invalidated, retrain':'Not active'}. Demographic estimates stay Unknown until separately labelled data passes held-out validation and a model is activated.</p><div className="detail-actions"><button className="button primary" disabled={busy||!publisherId} onClick={()=>void action('/audience/train',{publisherId})}>{busy?'Working…':'Train & validate'}</button><button className="button secondary" disabled={busy||!model||model.stale||(!model.reports.gender.ready&&!model.reports.ageGroup.ready)} onClick={()=>void action('/audience/activate',{publisherId,enabled:!model?.active})}>{model?.active?'Disable estimates':'Activate validated estimates'}</button></div><div className="form-grid" style={{marginTop:24}}>{(['gender','ageGroup']as const).map(field=>{const r=model?.reports[field];return <section key={field}><h2>{field==='gender'?'Gender model':'Age-group model'}</h2><p>{r?.ready?'Validation passed. Activation required.':'Unknown until enough independently labelled data passes validation.'}</p><p>At least 200 labelled profiles with five category views each.</p>{r&&<><p>{r.profiles} eligible labels · {r.train} training · {r.validation} validation</p><p>Held-out balanced accuracy: {r.balancedAccuracy===undefined?'Not available':(r.balancedAccuracy*100).toFixed(1)+'%'} · Accepted coverage: {r.coverage===undefined?'Not available':(r.coverage*100).toFixed(1)+'%'}</p><ul>{r.reasons.map(reason=><li key={reason}>{reason}</li>)}</ul></>}</section>})}</div></details>
 </>;
}
