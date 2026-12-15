import {validateConfig,configURL,servingPlacement} from './ad-policy.mjs';
const node=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;};
function sample(root,config){const large=config.slot==='menu',a=node('a','sample'+(large?' rectangle':''));a.href='#';a.setAttribute('aria-label','Sample advertisement; not a live campaign');a.append(node('span','demo','SAMPLE AD'));
 if(large){const scene=node('div','scene');scene.append(node('span','','WEEKEND'));a.append(scene);const copy=node('div','copy');copy.append(node('strong','','A little further. A little more you.'));const foot=node('div','foot');foot.append(node('span','','Discover your next escape.'),node('span','cta','Explore now ↗'));copy.append(foot);a.append(copy);}else{a.append(node('span','art'));const copy=node('span','copy');copy.append(node('span','brand','WEEKEND / TRAVEL'),node('strong','','Your next little escape.'));a.append(copy,node('span','cta','Explore ↗'));}
 a.addEventListener('click',e=>{e.preventDefault();a.setAttribute('aria-label','Sample ad tapped; no external advertiser connected');});root.replaceChildren(a);
}

export class MaxAdController {
 constructor(root,slot,input=window.MAXMobileConfig,status=null){
  this.root=root;this.status=status;this.config=validateConfig(input,location.origin,slot);
  this.frame=null;this.revision='';this.busy=false;this.generation=0;this.visible=false;this.active=true;this.timer=null;this.failures=0;this.closed=false;
  this.root.style.width=this.config.spec.width+'px';this.root.style.height=this.config.spec.height+'px';this.root.style.overflow='hidden';
  this.observer=new IntersectionObserver(entries=>{this.visible=entries[0].intersectionRatio>=.5;this.update();},{threshold:[0,.5,1]});this.observer.observe(root);
  this.onVisibility=()=>this.update();this.onHide=()=>this.setActive(false);this.onShow=()=>this.setActive(true);
  document.addEventListener('visibilitychange',this.onVisibility);window.addEventListener('pagehide',this.onHide);window.addEventListener('pageshow',this.onShow);window.addEventListener('resize',this.onVisibility);
 }
 eligible(){return !this.closed&&this.active&&this.visible&&document.visibilityState==='visible'&&innerWidth>=this.config.spec.width&&this.root.getBoundingClientRect().width>=this.config.spec.width;}
 clear(){this.generation++;this.frame?.remove();this.frame=null;this.revision='';}
 async sync(){
  if(!this.eligible()||this.busy||this.config.mode!=='live')return;this.busy=true;const epoch=this.generation,aborter=new AbortController(),deadline=setTimeout(()=>aborter.abort(),10000);
  try{const response=await fetch(configURL(this.config),{mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'origin',signal:aborter.signal});if(!response.ok)throw Error('MAX config returned '+response.status);const data=await response.json();if(epoch!==this.generation||!this.eligible())return;const p=servingPlacement(this.config,data);this.failures=0;if(!p){this.clear();return;}
   const next=String(data.revision)+'|'+String(data.deliveryRevision);if(this.frame&&this.revision===next)return;this.frame?.remove();const frame=document.createElement('iframe');this.frame=frame;frame.title='Advertisement';frame.width=p.width;frame.height=p.height;frame.style.cssText='display:block;border:0;background:transparent';frame.referrerPolicy='origin';frame.setAttribute('sandbox','allow-scripts allow-popups allow-popups-to-escape-sandbox');frame.setAttribute('scrolling','no');frame.src=this.config.adServerOrigin+'/serve/'+p.id;this.root.replaceChildren(frame);this.revision=next;
  }catch(e){if(epoch===this.generation){this.failures++;this.clear();console.error('MAX mobile ad:',e.message);}}finally{clearTimeout(deadline);this.busy=false;}
 }
 update(){
  clearTimeout(this.timer);if(this.closed)return;
  if(!this.eligible()){this.clear();this.root.style.visibility='hidden';return;}
  this.root.style.visibility='visible';if(this.config.mode==='demo'){if(!this.root.querySelector('.sample'))sample(this.root,this.config);return;}
  this.sync();this.timer=setTimeout(()=>this.update(),this.failures?Math.min(60000,5000*2**Math.min(this.failures,4)):5000);
 }
 setActive(active){this.active=active===true;this.update();}
 dispose(){this.closed=true;clearTimeout(this.timer);this.observer.disconnect();this.clear();this.root.replaceChildren();document.removeEventListener('visibilitychange',this.onVisibility);window.removeEventListener('pagehide',this.onHide);window.removeEventListener('pageshow',this.onShow);window.removeEventListener('resize',this.onVisibility);}
}
