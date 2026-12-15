/* MAX consented network bridge. Storage restrictions are never bypassed. */
(function(){'use strict';var c=window.REACH_NETWORK_BRIDGE,busy=false;
 window.addEventListener('message',async function(e){if(e.source!==parent||e.origin!==c.origin||e.data?.type!=='reach-network-sync'||busy)return;var d=e.data;if(!/^[a-f0-9]{32}$/.test(d.nonce||'')||typeof d.receipt!=='string')return;busy=true;
  var result={status:'unavailable',matchToken:'',expiresAt:0};
  try{async function call(action,extra){var r=await fetch('/network/'+action,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({publisherId:c.publisherId,receipt:d.receipt},extra)),signal:AbortSignal.timeout(6000)}),v=await r.json();if(!r.ok)throw new Error(v.error);return v;}
   var first=await call('bootstrap');result=await call('confirm',{challenge:first.challenge});
  }catch(_){}finally{parent.postMessage({type:'reach-network-result',nonce:d.nonce,result:result},c.origin);busy=false;}
 });
}());
