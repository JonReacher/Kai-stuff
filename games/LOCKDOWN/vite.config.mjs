import {defineConfig} from 'vite'
export default defineConfig({base:'./',build:{chunkSizeWarningLimit:1024,assetsInlineLimit:0},server:{port:3000,host:'0.0.0.0'}})
