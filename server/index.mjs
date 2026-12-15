import { createApp } from './app.mjs';
const app=createApp();
const host=process.env.HOST||'127.0.0.1';const port=Number(process.env.PORT||5191);
app.server.listen(port,host,()=>{console.log(`MAX dashboard & ad server: ${app.baseUrl}`);console.log(`Data: ${process.env.DATABASE_PATH||'.data/reach.sqlite'}`);console.log(process.env.ADMIN_PASSWORD?'Admin password authentication enabled.':'Local-only mode: use Connect local workspace in the dashboard.');});
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>app.close().then(()=>process.exit(0)));
