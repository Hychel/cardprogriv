import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {VitePWA} from 'vite-plugin-pwa';
export default defineConfig({base:'./',plugins:[react(),VitePWA({registerType:'autoUpdate',
manifest:{name:'CardFlow',short_name:'CardFlow',display:'standalone',background_color:'#0d1117',theme_color:'#0d1117',start_url:'.',
icons:[{src:'icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any maskable'}]},
workbox:{globPatterns:['**/*.{js,css,html,svg}']}})]});
