import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
const require=createRequire(import.meta.url);const vite=join(dirname(require.resolve('vite/package.json')),'bin/vite.js');
const children=[spawn(process.execPath,['--watch','server/index.mjs'],{stdio:'inherit'}),spawn(process.execPath,['server/publisher.mjs'],{stdio:'inherit'}),spawn(process.execPath,[vite,'--host','127.0.0.1','--port','5190'],{stdio:'inherit'})];
let stopping=false;function stop(){if(stopping)return;stopping=true;for(const c of children)c.kill('SIGTERM');}
for(const s of ['SIGTERM','SIGINT'])process.on(s,stop);for(const c of children)c.on('exit',code=>{if(!stopping){console.error('A development service exited:',code);stop();process.exitCode=code||1;}});
