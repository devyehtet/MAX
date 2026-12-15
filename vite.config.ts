import { defineConfig } from 'vite';
export default defineConfig({base:'/',css:{postcss:{plugins:[]}},server:{host:'127.0.0.1',port:5190,strictPort:true,proxy:{'/api':{target:'http://localhost:5191',changeOrigin:true},'/media':{target:'http://localhost:5191',changeOrigin:true}}}});
