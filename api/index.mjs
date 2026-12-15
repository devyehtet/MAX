import {createApp} from '../server/app.mjs';
import {createRemoteStore} from '../server/remote-store.mjs';
let ready;
async function initialize(){
 if(!process.env.TURSO_DATABASE_URL||!process.env.TURSO_AUTH_TOKEN)throw new Error('Durable database is not configured.');
 const store=await createRemoteStore({url:process.env.TURSO_DATABASE_URL,authToken:process.env.TURSO_AUTH_TOKEN});
 return createApp({production:true,trustVercelGeo:process.env.VERCEL==='1',baseUrl:process.env.PUBLIC_ORIGIN,adminPassword:process.env.ADMIN_PASSWORD,store});
}
export default async function handler(req,res){try{ready??=initialize().catch(e=>{ready=undefined;throw e;});const app=await ready;return await app.handler(req,res);}catch(e){console.error('Reach initialization failed:',e.message);res.statusCode=503;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify({error:'Ad server is temporarily unavailable.'}));}}
