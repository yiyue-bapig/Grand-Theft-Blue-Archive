import {defineConfig} from 'vite'
import {materialBootstrap} from './tools/procedural-loader.mjs'
import {credits} from './tools/credits.mjs'

// Serve the same generator and attributions in the development page.
// The single-file packager has its own Vite config and embeds them itself.
export default defineConfig({
  base:'./',
  server:{
    host:'127.0.0.1',port:4177,strictPort:true,hmr:false,
    watch:{ignored:['**/.cache/**','**/dist/**']}
  },
  plugins:[{
    name:'gtba-scene-bootstrap',
    async transformIndexHtml(html){
      const start=await materialBootstrap()
      const text=credits().replace(/<\/script/gi,'<\\/script')
      return html.replace('</head>',()=>start+'<script type="text/plain" id="campus-credits">'+text+'</script>\n</head>')
    }
  }]
})
