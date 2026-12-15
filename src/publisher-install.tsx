import {useEffect,useRef,useState} from 'react';
import {Copy,Check} from 'lucide-react';
type Slot={id:string;name:string;width:number;height:number;enabled:number};
type Role='header'|'footer'|'sidebar';
const roles:Role[]=['header','footer','sidebar'];
const labels={header:'Header',footer:'Footer',sidebar:'Sidebar'};
const guidance={header:'Place below your logo and navigation menu, before the main page content.',footer:'Place after the page content, immediately above the visible site footer.',sidebar:'Place inside your sidebar column beside the page content.'};
const wordpress={header:'WordPress: use a Custom HTML block in the header template below the Navigation block, or ask your theme developer to insert it after the menu.',footer:'WordPress: use a Custom HTML block at the start of the footer template, above the footer content.',sidebar:'WordPress: Appearance → Widgets → Sidebar → Custom HTML, when your theme provides a sidebar.'};
function CodeCopy({label,code,button}:{label:string;code:string;button:string}){
 const [state,setState]=useState('');const input=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>setState(''),[code]);
 async function copy(){try{await navigator.clipboard.writeText(code);setState('Copied.');}catch{input.current?.focus();input.current?.select();setState('Copy unavailable. Press Ctrl+C / Cmd+C to copy the selected code.');}}
 return <div className="install-code"><textarea ref={input} aria-label={label} readOnly value={code} rows={3} onFocus={e=>e.target.select()}/><button className="button secondary" onClick={()=>void copy()}>{state==='Copied.'?<Check size={16}/>:<Copy size={16}/>} {button}</button><span className="install-copy-status" role="status">{state}</span></div>;
}
export default function PublisherInstall({publisherId,publisherName,origin,baseUrl,placements}:{publisherId:string;publisherName:string;origin:string;baseUrl:string;placements:Slot[]}){
 const [selected,setSelected]=useState<Partial<Record<Role,string>>>({});
 useEffect(()=>{setSelected({});},[publisherId]);
 const chosen=(role:Role)=>{const id=selected[role];return id!==undefined?placements.find(p=>p.id===id):placements.find(p=>p.enabled&&new RegExp(role,'i').test(p.name));};
 const script=`<script async src="${baseUrl.replace(/\/$/,'')}/publisher-sdk.js" data-publisher="${publisherId}"></script>`;
 return <section className="publisher-install" aria-label="Publisher installation tags">
  <h2>Copy tags for {publisherName}</h2><p>Install on <strong>{origin}</strong> only. Each placement needs an active campaign with a creative of exactly the same size.</p>
  <div className="install-warning"><strong>Use one integration method.</strong> With this SDK, remove old <code>adtag.js</code> scripts and direct ad iframes for these placements. Load the SDK once, and install each placement once.</div>
  <article className="install-card"><h3>1. SDK Script — once per page</h3><p>Add just before the closing <code>&lt;/body&gt;</code> in the shared website layout.</p><p className="install-location">WordPress: WPCode → Header &amp; Footer → Footer field. This loads the SDK; it does not position an ad by itself.</p><CodeCopy label="Publisher SDK script" code={script} button="Copy SDK Script"/></article>
  <h3>2. Placement Tags — where each ad should appear</h3><p className="install-warning">Placement tags belong in the visible <strong>BODY</strong>. WPCode’s “Header” field is the HTML <code>&lt;head&gt;</code>, not the area below the navigation. Do not paste placement tags there or put all placements in a global Footer field.</p>
  {roles.map(role=>{const slot=chosen(role);const duplicate=slot&&roles.some(other=>other!==role&&chosen(other)?.id===slot.id);const code=slot?`<aside aria-label="Advertisement" style="width:100%;max-width:${slot.width}px;margin:16px auto;overflow:hidden;">\n  <div data-reach-placement="${slot.id}"></div>\n</aside>`:'';return <article className="install-card" key={role}><h3>{labels[role]} Placement Tag</h3><p>{guidance[role]}</p><p className="install-location">{wordpress[role]}</p><label>{labels[role]} placement<select aria-label={`${labels[role]} placement`} value={slot?.id||''} onChange={e=>setSelected({...selected,[role]:e.target.value})}><option value="">Choose a placement</option>{placements.map(p=><option key={p.id} value={p.id}>{p.name} · {p.width}×{p.height}{p.enabled?'':' · Disabled'}</option>)}</select></label>{slot?<><p className="install-slot-meta">{slot.width} × {slot.height} · {slot.enabled?'Enabled':'Disabled — enable this placement before installing'}{duplicate?' · Already selected for another position. Use a separate placement for each ad position.':''}</p><CodeCopy label={`${labels[role]} Placement Tag`} code={code} button={`Copy ${labels[role]} Tag`}/></>:<p className="install-empty">Choose an existing placement, or create a separate {labels[role].toLowerCase()} placement in Placements. Suggested size: {role==='sidebar'?'300 × 250':'728 × 90'}.</p>}</article>;})}
  <div className="install-page-order" aria-label="Ad tag placement guide">Logo / Navigation → <strong>Header Ad</strong> → Page content + <strong>Sidebar Ad</strong> → <strong>Footer Ad</strong> → Site footer → <strong>SDK Script once</strong> → &lt;/body&gt;</div>
 </section>;
}
