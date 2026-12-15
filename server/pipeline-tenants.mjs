// One shared publisher and inventory for the Pipeline company application.
export const PIPELINE_APP_ORIGIN='https://app.pipeline.business';
export function isPipelineCompanyOrigin(value){
 try{const u=new URL(value);return u.origin===value&&u.protocol==='https:'&&!u.port&&/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.pipeline\.business$/.test(u.hostname)&&!['www','mail','api'].includes(u.hostname.split('.')[0]);}catch{return false;}
}
export function publisherOriginAllowed(registered,requested){
 return registered===requested||(registered===PIPELINE_APP_ORIGIN&&isPipelineCompanyOrigin(requested));
}
export function scopedPublisherConfig(config,requested){
 if(config.origin===requested)return config;
 return {...config,origin:requested,collectionEnabled:false,trainingEnabled:false,exposureCollectionEnabled:false,networkEnabled:false,sourceCollectionEnabled:false};
}
