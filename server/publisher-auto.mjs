import {PIPELINE_APP_ORIGIN,isPipelineCompanyOrigin} from './pipeline-tenants.mjs';
import {check} from './validation.mjs';

export const sharedSlotNames={
 'dashboard-header':'Dashboard leaderboard header',
 'dashboard-footer':'Dashboard leaderboard footer',
 'ros-header':'ROS leaderboard header',
 'ros-footer':'ROS leaderboard footer',
 'ros-big-box':'ROS Big box'
};
export async function resolvePublisher(s,requestOrigin){
 check(typeof requestOrigin==='string'&&/^https?:\/\//.test(requestOrigin),'A registered website Origin is required.',403);
 const p=await s.one('SELECT id,origin FROM publishers WHERE origin=? AND enabled=1',isPipelineCompanyOrigin(requestOrigin)?PIPELINE_APP_ORIGIN:requestOrigin);
 check(p,'This website origin is not registered or enabled.',403);
 const placements=await s.all('SELECT id,name,width,height FROM placements WHERE publisher_id=? AND enabled=1',p.id),slots={};
 for(const [key,name]of Object.entries(sharedSlotNames)){
  const found=placements.filter(l=>l.name.trim().toLowerCase()===name.toLowerCase());
  check(found.length<=1,'Duplicate shared placement name: '+name,409);
  if(found[0])slots[key]={placementId:found[0].id,width:found[0].width,height:found[0].height};
 }
 return{publisherId:p.id,origin:requestOrigin,slots};
}
