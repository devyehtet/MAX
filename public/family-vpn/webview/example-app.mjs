import {MaxAdController} from './max-webview-ads.mjs';
const slots=['home','servers','menu'],controllers=new Map();
try{for(const slot of slots){const c=new MaxAdController(document.getElementById(slot+'-ad'),slot,window.MAXMobileConfig);c.setActive(false);controllers.set(slot,c);}}catch(e){document.getElementById('label').textContent='Configure the hosted publisher origin and placement IDs first.';console.error(e);}
function show(slot){if(!slots.includes(slot))return;for(const key of slots){document.getElementById(key).hidden=key!==slot;controllers.get(key)?.setActive(key===slot);}}
document.addEventListener('click',e=>{const button=e.target.closest('[data-screen]');if(button)show(button.dataset.screen);});show('home');
window.addEventListener('pagehide',()=>controllers.forEach(c=>c.setActive(false)));
window.addEventListener('pageshow',()=>{const current=slots.find(s=>!document.getElementById(s).hidden);if(current)show(current);});
