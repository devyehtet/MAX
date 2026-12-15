import {Fragment,useEffect,useState} from 'react';
import {ChevronDown,ChevronRight,Download,RefreshCw} from 'lucide-react';
import {api,currencyMoney,type Publisher} from './api';
import './publisher-sales.css';

type SalesRow={id:string;name:string;origin:string;currency:string;sales:number;served:number;impressions:number;viewable:number;clicks:number;ctr:number;ecpm:number;conversions:number;leads:number;placements:number;campaigns:number;publisherId?:string;width?:number;height?:number};
type SalesReport={period:{startDate:string|null;endDate:string|null};publishers:SalesRow[];placements:SalesRow[];totals:Record<string,SalesRow&{publishers:number}>;definition:string};
const count=(v=0)=>v.toLocaleString('en-US');
const pct=(v=0)=>v.toFixed(2)+'%';
const mmtDate=(ms:number)=>new Date(ms+23400000).toISOString().slice(0,10);

export default function PublisherSales({publishers}:{publishers:Publisher[]}){
 const [range,setRange]=useState('30d'),[publisherId,setPublisherId]=useState(''),[query,setQuery]=useState(''),[search,setSearch]=useState('');
 const [start,setStart]=useState(()=>mmtDate(Date.now()-29*86400000)),[end,setEnd]=useState(()=>mmtDate(Date.now()));
 const [report,setReport]=useState<SalesReport|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[expanded,setExpanded]=useState(''),[refresh,setRefresh]=useState(0);
 useEffect(()=>{const t=setTimeout(()=>setSearch(query.trim()),250);return()=>clearTimeout(t);},[query]);
 const params=new URLSearchParams({range,currency:'USD'});
 if(publisherId)params.set('publisherId',publisherId);
 if(search)params.set('q',search);
 if(range==='custom'){params.set('start',start);params.set('end',end);}
 const qs=params.toString(),valid=range!=='custom'||!!(start&&end&&start<=end);
 useEffect(()=>{
  let alive=true,request=0;setReport(null);setExpanded('');setError('');
  if(!valid){setLoading(false);setError('Choose a start date on or before the end date.');return;}
  setLoading(true);
  const load=async()=>{const current=++request;try{const value=await api<SalesReport>('/publisher-sales?'+qs);if(alive&&current===request){setReport(value);setError('');}}catch(e){if(alive&&current===request)setError((e as Error).message);}finally{if(alive&&current===request)setLoading(false);}};
  void load();const interval=setInterval(()=>void load(),5000);
  return()=>{alive=false;clearInterval(interval);};
 },[qs,valid,refresh]);
 const t=report?.totals.USD,rows=report?.publishers.filter(r=>r.currency==='USD')||[];
 const cards=[['Recorded sales',currencyMoney(t?.sales||0),'Gross advertiser charges, USD'],['Impressions',count(t?.impressions),'Recorded visibility or click signals'],['Clicks',count(t?.clicks),'Deduplicated tracked clicks'],['CTR',pct(t?.ctr),'Clicks divided by impressions'],['eCPM',currencyMoney(t?.ecpm||0),'Sales per 1,000 impressions'],['Conversions',count(t?.conversions),'Authenticated attributed actions']];
 return <section className="publisher-sales" aria-labelledby="publisher-sales-title">
  <div className="publisher-sales-heading"><div><h2 id="publisher-sales-title">Publisher sales report</h2><p>Recorded ad charges by the website that actually served the ad.</p></div><div className="publisher-sales-actions"><button className="button secondary" aria-label="Refresh publisher sales" disabled={loading} onClick={()=>setRefresh(v=>v+1)}><RefreshCw size={16} className={loading?'spin':''}/>Refresh</button><a className={'button secondary '+(!valid||!report?'publisher-export-disabled':'')} href={valid&&report?'/api/publisher-sales.csv?'+qs:undefined} aria-disabled={!valid||!report} download><Download size={16}/>Export publisher CSV</a></div></div>
  <div className="panel publisher-sales-filters">
   <label>Report period<select aria-label="Publisher sales period" value={range} onChange={e=>setRange(e.target.value)}><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="all">All time</option><option value="custom">Custom dates</option></select></label>
   <label>Publisher<select aria-label="Sales publisher filter" value={publisherId} onChange={e=>setPublisherId(e.target.value)}><option value="">All publishers</option>{publishers.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(p=><option key={p.id} value={p.id}>{p.name} · {p.origin}</option>)}</select></label>
   <label>Search publisher<input aria-label="Search publisher sales" placeholder="Publisher name or website..." value={query} onChange={e=>setQuery(e.target.value)}/></label>
   {range==='custom'&&<><label>From (MMT)<input aria-label="Sales start date" type="date" value={start} onChange={e=>setStart(e.target.value)}/></label><label>Through (MMT)<input aria-label="Sales end date" type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label></>}
  </div>
  {error&&<div className="error-banner" role="alert">{error}<button className="text-link" onClick={()=>setRefresh(v=>v+1)}>Retry</button></div>}
  <div className="publisher-sales-period" role="status">{loading?'Loading publisher sales...':report?`${report.period.startDate?report.period.startDate+' through '+report.period.endDate:'All time'} · MMT (UTC+06:30) · USD · ${rows.length} publishers`:'No report loaded'}</div>
  {report&&<><div className="measurement-cards">{cards.map(([label,value,note])=><article className="metric" key={label}><span className="metric-top">{label}</span><strong className="measurement-value">{value}</strong><small>{note}</small></article>)}</div>
   <div className="panel"><div className="panel-heading"><h3>Sales by publisher</h3><span>{count(t?.served)} served ads</span></div><div className="table-wrap"><table><thead><tr>{['Publisher / website','Sales USD','Impressions','Clicks','CTR','eCPM','Conversions','Leads','Placements'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(r=><Fragment key={r.id}><tr><td><button className="publisher-sales-expand" aria-expanded={expanded===r.id} aria-label={'Show placements for '+r.name} onClick={()=>setExpanded(v=>v===r.id?'':r.id)}>{expanded===r.id?<ChevronDown size={16}/>:<ChevronRight size={16}/>}<span><strong>{r.name}</strong><small>{r.origin}</small></span></button></td><td>{currencyMoney(r.sales)}</td><td>{count(r.impressions)}</td><td>{count(r.clicks)}</td><td>{pct(r.ctr)}</td><td>{currencyMoney(r.ecpm)}</td><td>{count(r.conversions)}</td><td>{count(r.leads)}</td><td>{count(r.placements)}</td></tr>{expanded===r.id&&<tr><td colSpan={9} className="publisher-placement-detail"><h4>Placements on {r.name}</h4>{report.placements.filter(p=>p.publisherId===r.id&&p.currency==='USD').length?<table aria-label={'Placement sales for '+r.name}><thead><tr>{['Placement','Size','Sales USD','Served','Impressions','Clicks','Conversions','Leads'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{report.placements.filter(p=>p.publisherId===r.id&&p.currency==='USD').map(p=><tr key={p.id}><td>{p.name}</td><td>{p.width}×{p.height}</td><td>{currencyMoney(p.sales)}</td><td>{count(p.served)}</td><td>{count(p.impressions)}</td><td>{count(p.clicks)}</td><td>{count(p.conversions)}</td><td>{count(p.leads)}</td></tr>)}</tbody></table>:<p>No placements registered for this publisher.</p>}</td></tr>}</Fragment>)}</tbody></table></div>{!rows.length&&<p className="publisher-sales-empty">No publishers match these filters.</p>}<div className="table-bottom">All matching publishers are included, including those with zero delivery.</div></div>
   <p className="publisher-sales-definition">{report.definition}</p>
  </>}
 </section>;
}
