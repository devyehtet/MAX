export const SLOTS = Object.freeze({ home: {width:300,height:50}, servers:{width:300,height:50}, menu:{width:300,height:250} });
export function slotSpec(slot){if(!Object.prototype.hasOwnProperty.call(SLOTS,slot))throw Error('Unknown slot. Use home, servers or menu.');return SLOTS[slot];}
export function secureOrigin(value){const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.origin!==value||u.port)throw Error('Use an exact HTTPS origin without a path, port or credentials.');return u.origin;}
export function validateConfig(c,actualOrigin,slot){
 slotSpec(slot);if(!c||!['demo','live'].includes(c.mode))throw Error('Set mode to demo or live.');
 if(c.mode==='demo')return {...c,slot,spec:slotSpec(slot)};
 const publisherOrigin=secureOrigin(c.publisherOrigin),adServerOrigin=secureOrigin(c.adServerOrigin);
 if(publisherOrigin!==actualOrigin)throw Error('Host this document at the exact registered publisher origin.');
 if(!/^pub_[a-f0-9]{32}$/.test(c.publisherId))throw Error('Replace publisherId with a real MAX publisher ID.');
 const ids=['home','servers','menu'].map(k=>c.placements?.[k]);
 if(ids.some(v=>!/^pl_[a-f0-9]{32}$/.test(v||''))||new Set(ids).size!==3)throw Error('Configure three different MAX placement IDs.');
 return {...c,publisherOrigin,adServerOrigin,slot,spec:slotSpec(slot)};
}
export function configURL(c){return c.adServerOrigin+'/sdk/v1/publishers/'+c.publisherId+'/config';}
export function servingPlacement(c,data){
 if(data.publisherId!==c.publisherId||data.origin!==c.publisherOrigin)throw Error('Publisher configuration mismatch.');
 if(!data.publisherEnabled||!data.adsEnabled)return null;
 const p=data.placements?.find(p=>p.id===c.placements[c.slot]);
 if(!p||!p.enabled)return null;
 if(p.width!==c.spec.width||p.height!==c.spec.height)throw Error('Placement size does not match '+c.slot+'.');
 return p;
}
