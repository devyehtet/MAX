import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {renderAd} from '../server/render.mjs';

test('SDK banner sizing accepts only the mounted frame channel and matching registered dimensions',()=>{
  const sdk=readFileSync(new URL('../public/publisher-sdk.js',import.meta.url),'utf8');
  const functions=sdk.slice(sdk.indexOf(' function fitBanner('),sdk.indexOf(" window.addEventListener('message',function(e){applyBannerSize"));
  const messages=[],source={postMessage:(m)=>messages.push(m)},frame={width:'728',height:'90',contentWindow:source,style:{},getAttribute:()=> 'known-channel',getBoundingClientRect:()=>({width:358})};
  const context={frames:new Map([[{},frame]]),ResizeObserver:undefined};vm.createContext(context);vm.runInContext(functions,context);
  const input={type:'reach-ad-banner-size',channel:'known-channel',width:728,height:90,labelHeight:18};
  for(const [data,from] of [[input,{}],[{...input,channel:'wrong'},source],[{...input,width:9999},source],[{...input,height:250},source],[{...input,labelHeight:999},source]])context.applyBannerSize(data,from);
  assert.equal(frame.style.height,undefined);
  context.applyBannerSize(input,source);
  assert.equal(frame.style.height,'63px'); assert.equal(messages.at(-1).width,358); assert.equal(messages.at(-1).channel,'known-channel'); // Entire 358x44.26 artwork plus a separate 18px label.
  frame.getBoundingClientRect=()=>({width:728});context.fitBanner(frame);assert.equal(frame.style.height,'108px');
  frame._reachLayout={};frame.getBoundingClientRect=()=>({width:320});context.fitBanner(frame);assert.equal(frame.style.height,'108px');
});

test('only SDK-sized wide image banners reserve an unobscured label row; other formats retain their layout',()=>{
  const decision={creative_id:'cr_test',creative_version:1,token:'test',brand:'Test',name:'Banner',width:728,height:90,gender:'all',age_group:'all',device:'all'};
  const html=renderAd('https://ads.example',decision,'nonce','known-channel');
  assert.ok(html.includes('padding-bottom:18px'));
  assert.ok(html.includes('reach-ad-banner-size'));
  assert.ok(html.includes('"width":728,"height":90,"labelHeight":18'));
  assert.ok(html.includes('object-fit:contain'));
  assert.ok(html.includes('/impression/test'));
  for(const [creative,channel] of [[decision,''],[{...decision,width:300,height:250},'known-channel'],[decision,'<unsafe>']]){
    const normal=renderAd('https://ads.example',creative,'nonce',channel);
    assert.equal(normal.includes('reach-ad-banner-size'),false);
    assert.equal(normal.includes('padding-bottom:18px'),false);
  }
});
