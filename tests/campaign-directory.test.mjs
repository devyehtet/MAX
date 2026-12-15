import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignPublishers, campaignClients, matchesCampaignDirectory} from '../src/campaign-directory.mjs';
const publishers=[{id:'pipeline',name:'Pipeline',origin:'https://pipeline.business'},{id:'sidestreet',name:'Sidestreet Guides',origin:'https://sidestreetguides.com'},{id:'small',name:'Rectangle only',origin:'https://rectangle.example'}];
const placements=[{id:'header',publisher_id:'pipeline',width:728,height:90},{id:'footer',publisher_id:'pipeline',width:728,height:90},{id:'side-banner',publisher_id:'sidestreet',width:728,height:90},{id:'rectangle',publisher_id:'small',width:300,height:250}];
const single={name:'Launch',brand:'MJN',placement_id:'header',width:728,height:90,inventory:{scope:'single',include:[],exclude:[]}};
const network={...single,name:'Network launch',inventory:{scope:'network',include:[],exclude:[]}};
const filter=(c,overrides={})=>matchesCampaignDirectory(c,{query:'',publisherId:'',client:'',...overrides},publishers,placements);

test('publisher directory resolves a single placement to its actual website',()=>{
  assert.equal(filter(single,{publisherId:'pipeline'}),true);
  assert.equal(filter(single,{publisherId:'sidestreet'}),false);
  assert.deepEqual(campaignPublishers(single,publishers,placements).map(p=>p.id),['pipeline']);
});
test('network publisher filtering includes matching websites, honors exclusions and avoids incompatible sizes',()=>{
  assert.deepEqual(campaignPublishers(network,publishers,placements).map(p=>p.id),['pipeline','sidestreet']);
  const restricted={...network,inventory:{scope:'network',include:['pipeline','sidestreet'],exclude:['pipeline']}};
  assert.equal(filter(restricted,{publisherId:'pipeline'}),false);
  assert.equal(filter(restricted,{publisherId:'sidestreet'}),true);
  assert.equal(filter(network,{publisherId:'small'}),false);
});
test('client, publisher and multi-word text search combine rather than override each other',()=>{
  assert.equal(filter(single,{client:'mjn',publisherId:'pipeline',query:'PIPELINE MJN'}),true);
  assert.equal(filter(single,{client:'other',publisherId:'pipeline'}),false);
  assert.equal(filter(single,{client:'mjn',publisherId:'sidestreet'}),false);
  assert.equal(filter(single,{query:'pipeline.business'}),true);
  assert.equal(filter(single,{query:'sidestreetguides.com'}),false);
});
test('client options normalize duplicate casing and spaces while preserving a readable label',()=>{
  assert.deepEqual(campaignClients([{brand:'MJN'},{brand:' mjn '},{brand:'Reach'},{brand:''}]),[{value:'mjn',label:'MJN'},{value:'reach',label:'Reach'}]);
});
test('unknown or excluded anchor websites do not appear as targeted inventory',()=>{
  assert.equal(filter({...single,placement_id:'missing'},{publisherId:'pipeline'}),false);
  assert.deepEqual(campaignPublishers({...single,inventory:{scope:'single',include:[],exclude:['pipeline']}},publishers,placements),[]);
});
