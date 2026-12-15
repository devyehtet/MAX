/* MAX shared-layout loader: exact registered Origin, one SDK, no wildcard publisher access. */
(function(){
 'use strict';
 var script=document.currentScript;
 if(!script||window.MAXPublisherAuto)return;
 var base=new URL(script.src).origin,state={status:'loading',publisherId:'',error:''};
 window.MAXPublisherAuto=state;
 state.ready=(async function(){
  var response=await fetch(base+'/sdk/v1/resolve',{mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'origin',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error('This website must be registered and enabled in MAX before using the shared SDK.');
  var config=await response.json();
  if(config.origin!==location.origin||!/^pub_[a-f0-9]{32}$/.test(config.publisherId))throw new Error('Invalid website SDK configuration.');
  state.publisherId=config.publisherId;
  if(window.ReachPublisher&&window.ReachPublisher.publisherId!==config.publisherId)throw new Error('Remove the fixed-publisher SDK from the shared layout before using publisher-auto.js.');
  var existing=Array.from(document.scripts).find(function(s){return s.src&&new URL(s.src).origin===base&&new URL(s.src).pathname==='/publisher-sdk.js';});
  if(existing&&existing.dataset.publisher!==config.publisherId)throw new Error('Replace the old fixed-publisher SDK script. Do not load both integration methods.');
  function bind(){
   var seen=new Set();
   document.querySelectorAll('[data-reach-slot]').forEach(function(slot){
    var key=slot.getAttribute('data-reach-slot'),placement=config.slots&&config.slots[key];
    if(!placement)return;
    if(seen.has(key)){slot.removeAttribute('data-reach-placement');console.error('MAX: duplicate shared ad slot '+key);return;}
    seen.add(key);slot.setAttribute('data-reach-placement',placement.placementId);
    if(!slot.style.width)slot.style.width=placement.width+'px';
    if(!slot.style.maxWidth)slot.style.maxWidth='100%';
   });
  }
  if(document.readyState==='loading')await new Promise(function(resolve){document.addEventListener('DOMContentLoaded',resolve,{once:true});});
  bind();
  if(!window.ReachPublisher){
   await new Promise(function(resolve,reject){
    var sdk=existing||document.createElement('script');
    sdk.addEventListener('load',resolve,{once:true});sdk.addEventListener('error',function(){reject(new Error('MAX publisher SDK failed to load.'));},{once:true});
    if(!existing){sdk.async=true;sdk.src=base+'/publisher-sdk.js';sdk.dataset.publisher=config.publisherId;document.body.appendChild(sdk);}
   });
  }
  var queued=false;
  new MutationObserver(function(records){
   if(!records.some(function(r){return Array.from(r.addedNodes).some(function(n){return n.nodeType===1&&(n.matches?.('[data-reach-slot]')||n.querySelector?.('[data-reach-slot]'));});}))return;
   if(queued)return;queued=true;queueMicrotask(function(){queued=false;bind();if(window.ReachPublisher)window.ReachPublisher.refresh();});
  }).observe(document.body,{childList:true,subtree:true});
  if(window.ReachPublisher)await window.ReachPublisher.refresh();
  state.status='ready';return true;
 })().catch(function(e){state.status='error';state.error=e.message;console.error('MAX shared SDK: '+e.message);return false;});
}());
