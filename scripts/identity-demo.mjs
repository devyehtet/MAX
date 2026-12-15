// Isolated in-memory QA data. Never seeds the production database.
import {createHash} from 'node:crypto';
import {createApp} from '../server/app.mjs';
import {createAudienceService} from '../server/audience-service.mjs';
import {createPublisherSDK} from '../server/publisher-sdk.mjs';
import {createIdentityService} from '../server/identity-service.mjs';
const app=createApp({port:5274,baseUrl:'http://localhost:5274',dbPath:':memory:'}),s=app.store,a=createAudienceService(s),sdk=createPublisherSDK(s,a),identity=createIdentityService(s);
const p=s.addPublisher({name:'Identity QA Publisher',origin:'https://identity-qa.example',region:'Thailand',category:'Food'});let c=await sdk.save(p.id,{...await sdk.config(p.id),collectionEnabled:true,noticeText:'Isolated synthetic QA fixture'});
for(let i=0;i<3;i++){const state=await sdk.audience(p.id,p.origin,{action:'grant',adult:true,consent:true,version:c.noticeVersion});if(i){const profileHash=JSON.parse(Buffer.from(state.audienceToken.split('.')[0],'base64url').toString()).profileHash;await identity.link({publisherId:p.id,profileHash,type:'email_sha256',value:createHash('sha256').update(`qa${i}@example.invalid`).digest('hex'),advertiser:'QA Brand',evidence:'synthetic-fixture-only',associationConfirmed:true,metaPermission:true,googlePermission:i===2,advertiserFirstParty:i===2});}}
for(const destination of ['meta','google'])await identity.saveDestination({publisherId:p.id,destination,accountId:'123456789',advertiser:'QA Brand',evidence:'Synthetic QA, not a real ad account',termsAccepted:true,enabled:true});
app.server.listen(5274,'127.0.0.1',()=>console.log('Isolated identity QA: http://localhost:5274'));
