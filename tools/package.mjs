// Compile in a disposable Vite directory and emit one offline HTML for every quality setting.
import {build} from 'vite'
import {buildOnly,releaseBytes} from './edition-assets.mjs'
import {checkWater,waterBootstrap} from './water-package.mjs'
import {preparePlayer,checkCharacterFiles,playerPath} from './prepare-model.mjs'
import {readFileSync,writeFileSync,statSync,readdirSync,mkdirSync} from 'node:fs'
import {join,extname} from 'node:path'
import {createHash} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import './pack-sound.mjs'
import {materialBootstrap} from './procedural-loader.mjs'
import {credits} from './credits.mjs'
import {checkInputs,auditRelease} from './release-assets.mjs'
checkInputs()
const player=preparePlayer()
const output='dist/Grand-Theft-Blue-Archive.html'
mkdirSync('dist',{recursive:true})
const dist='.cache/vite-game'
const receipts='.cache/checks'
const read=p=>readFileSync(p,'utf8')
await build({
  configFile:false,base:'./',
  build:{
    outDir:dist,assetsInlineLimit:1048576,cssCodeSplit:false,modulePreload:false,
    chunkSizeWarningLimit:3600,reportCompressedSize:false,
    rollupOptions:{output:{inlineDynamicImports:true,entryFileNames:'game.js',assetFileNames:'[name][extname]'}}
  }
})
const mime={'.bin':'application/octet-stream','.jpg':'image/jpeg',
  '.png':'image/png','.webp':'image/webp','.json':'application/json','.txt':'text/plain',
  '.wav':'audio/wav','.ogg':'audio/ogg','.mp3':'audio/mpeg'}
const waterHash=await checkWater(readFileSync(join(dist,'art/relief.webp')))
const data={}
for(const dir of ['art','local','sound']){
  for(const name of readdirSync(join(dist,dir),{recursive:true}).map(p=>p.replaceAll('\\','/')).sort()){
    if(!statSync(join(dist,dir,name)).isFile())continue
    const fmt=extname(name)
    if(!mime[fmt])throw Error('Unexpected asset '+name)
    const key=dir+'/'+name
    if(buildOnly(key)||key==='art/relief.webp')continue
    const bytes=releaseBytes(key,readFileSync(join(dist,key)))
    data[key]='data:'+mime[fmt]+';base64,'+bytes.toString('base64')
  }
}
checkCharacterFiles(Object.keys(data))
if(createHash('sha256').update(readFileSync(join(dist,playerPath))).digest('hex')!==player.hash)
  throw Error('角色文件在打包过程中发生变化，请重试')
const rights=credits()
let html=read(join(dist,'index.html')),js=read(join(dist,'game.js'))
const externalScript=/<script\b[^>]*\bsrc="[^"]+\.js"[^>]*><\/script>/
const style=/<link\b[^>]*\bhref="([^"]+\.css)"[^>]*>/
if(!externalScript.test(html)||!style.test(html))throw Error('Vite output must contain exactly one app entry and stylesheet')
html=html.replace(style,(_,p)=>'<style>'+read(join(dist,p))+'</style>').replace(externalScript,'')
const safe=code=>code.replace(/<\/script/gi,'<\\/script')
const license='<script type="text/plain" id="campus-credits">'+safe(rights)+'</script>'
const rules="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; connect-src data: blob:; font-src data:; base-uri 'none'; object-src 'none'"
html=html.replace(/src="(?:\.|)\/art\/arrival\.webp"/,()=>`src="${data['art/arrival.webp']}"`)
const classic=readFileSync(join(dist,'covers/classic.webp')).toString('base64')
html=html.replace(/srcset="(?:\.?\/)?covers\/classic\.webp"/,()=>`srcset="data:image/webp;base64,${classic}"`)
delete data['art/arrival.webp']
// The navigation prefetch job is bundled locally. No network workers.
const policy=rules+'; worker-src blob:'
html=html.replace('<head>',()=>'<head>\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">')
// Only the Vite build is treated as a JavaScript module. Never feed course
// files, user saves or any other runtime data through this loader. Keeping
// this as an inline module also preserves file:// and CSP with no eval().
async function loadGame(size){
  const part=document.getElementById('campus-bundle')
  try{
    if(typeof DecompressionStream==='undefined')throw Error('请使用支持本地解压的新版 Chrome 或 Edge')
    let bin
    if(Uint8Array.fromBase64)bin=Uint8Array.fromBase64(part.textContent)
    else{
      const raw=atob(part.textContent)
      bin=new Uint8Array(raw.length)
      for(let i=0;i<raw.length;i++)bin[i]=raw.charCodeAt(i)
    }
    part.remove()
    const stream=new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))
    const bytes=await new Response(stream).arrayBuffer()
    if(bytes.byteLength!==size)throw Error('文件不完整，请检查本地副本')
    // Read the larger asset table concurrently with gzip decompression.
    // It must be installed before the entry module runs, even on slow disks.
    if(document.readyState==='loading')await new Promise(done=>document.addEventListener('DOMContentLoaded',done,{once:true}))
    const app=document.createElement('script')
    app.type='module'
    app.textContent=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
    document.body.append(app)
    app.remove()
  }catch(e){
    document.querySelector('#loading').dataset.stage='error'
    document.querySelector('#progress').textContent='加载遇到问题　'+e.message
    throw e
  }
}
let entry,code
function moduleTag(source){
  const b=Buffer.from(source),gzip=gzipSync(b,{level:9})
  if(!gunzipSync(gzip).equals(b))throw Error('Code round-trip failed')
  const payload=gzip.toString('base64')
  code={original:b.length,encoded:payload.length,hash:createHash('sha256').update(b).digest('hex')}
  return '<script type="application/octet-stream" id="campus-bundle">'+payload+'</script>\n<script>('+loadGame+')('+b.length+');document.currentScript.remove()</script>'
}
entry=waterBootstrap()+moduleTag(js)+'\n<script>window.__shFiles='+safe(JSON.stringify(data))+';document.currentScript.remove();</script>'
const boot=await materialBootstrap()
const generatorBytes=Buffer.byteLength(boot)
entry=boot+entry
html=html.replace('</body>',()=>license+'\n'+entry+'\n</body>')
if(externalScript.test(html)||style.test(html)||html.includes('/@vite/client'))throw Error('Unbundled output')
const release=auditRelease(html)
writeFileSync(output,html)
mkdirSync(receipts,{recursive:true})
const info={time:new Date().toISOString(),file:output,generatorBytes,size:statSync(output).size,hash:createHash('sha256').update(html).digest('hex'),resources:Object.keys(data),waterHash,player,code}
writeFileSync(join(receipts,'package.json'),JSON.stringify(info,null,2))
writeFileSync(join(receipts,'release-assets.json'),JSON.stringify({app:info.hash,...release},null,2))
console.log(output,(info.size/1048576).toFixed(2)+' MiB',info.hash)
