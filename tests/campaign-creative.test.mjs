import test from 'node:test';
import assert from 'node:assert/strict';
import {changeCampaignCreative} from '../src/campaign-creative.mjs';

const creatives=[{id:'original',width:728,height:90},{id:'replacement',width:728,height:90},{id:'rectangle',width:300,height:250}];
const placements=[{id:'header',width:728,height:90,enabled:1},{id:'disabled',width:728,height:90,enabled:0}];
const form={creativeId:'original',placementId:'header',sourceTarget:'meta-summer',status:'Active',budget:'1000',rate:'2.5',startsAt:'2026-12-01T00:00',endsAt:'2026-12-30T00:00',inventory:{scope:'network',include:['pipeline'],exclude:[]},audiencePoolId:'pool-original'};

test('same-size creative replacement retains placement, campaign source and all existing campaign settings',()=>{
  const result=changeCampaignCreative(form,'replacement',creatives,placements);
  assert.deepEqual(result,{...form,creativeId:'replacement'});
  assert.equal(form.creativeId,'original');
});

test('different-size creative requires a compatible placement and clears the old publisher source',()=>{
  const result=changeCampaignCreative(form,'rectangle',creatives,placements);
  assert.equal(result.placementId,'');
  assert.equal(result.sourceTarget,'');
  assert.equal(result.inventory,form.inventory);
  assert.equal(result.budget,form.budget);
});

test('disabled, missing or unknown inventory never silently retains an invalid placement',()=>{
  for(const [current,next] of [[{...form,placementId:'disabled'},'replacement'],[{...form,placementId:'missing'},'replacement'],[form,'missing']]){
    const result=changeCampaignCreative(current,next,creatives,placements);
    assert.equal(result.placementId,'');
    assert.equal(result.sourceTarget,'');
  }
});

test('a new campaign without an anchor still requires placement selection',()=>{
  const result=changeCampaignCreative({...form,placementId:'',sourceTarget:''},'replacement',creatives,placements);
  assert.equal(result.creativeId,'replacement');
  assert.equal(result.placementId,'');
});
