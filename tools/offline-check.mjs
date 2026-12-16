// Verify one file in all three startup detail tiers. A fresh browser
// context keeps this isolated from real settings and manual saves.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {auditRelease} from './release-assets.mjs'

const dev=process.argv.includes('--dev')
const patrol=process.argv.includes('--patrol')
const tiers=dev||patrol?[1]:[1,0,2]
const readJSON=file=>JSON.parse(readFileSync(file,'utf8'))
const soundCount=readJSON('public/sound/index.json').files.length
const layers=existsSync('.cache/materials/layers.json')?readJSON('.cache/materials/layers.json'):null
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,
  args:['--enable-gpu',...(process.platform==='win32'?['--use-angle=d3d11']:[])]})
let server
try{
  if(dev){
    const {createServer}=await import('vite')
    server=await createServer({server:{host:'127.0.0.1',port:4178,strictPort:false}})
    await server.listen()
  }
  for(const tier of tiers){
    const width=tier===2?1024:512
    const file='dist/Grand-Theft-Blue-Archive.html'
    if(!dev){
      const pack=readJSON('.cache/checks/package.json')
      const html=readFileSync(file,'utf8')
      assert.equal(createHash('sha256').update(html).digest('hex'),pack.hash)
      auditRelease(html)
    }
    const address=new URL(dev?server.resolvedUrls.local[0]:pathToFileURL(file))
    address.searchParams.set('live','1')
    const context=await browser.newContext({viewport:{width:1280,height:720},offline:!dev})
    try{
      if(tier!==1)await context.addInitScript(q=>localStorage.setItem('shanhai:roam:lite:2:options',JSON.stringify({quality:q,style:6})),tier)
      const page=await context.newPage(),errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
      page.on('request',r=>{
        const url=new URL(r.url())
        if(['blob:','data:'].includes(url.protocol))return
        if(dev?url.origin!==address.origin:url.href!==address.href)errors.push('Unexpected request '+url.href.slice(0,100))
      })
      await page.goto(address.href,{waitUntil:'domcontentloaded',timeout:60000})
      await page.waitForFunction(()=>window.lab?.game&&lab.studio.frameId>2,null,{timeout:150000})
      const start=await page.evaluate(()=>lab.p.toArray())
      await page.keyboard.down('w')
      try{
        await page.waitForFunction(([x,,z])=>Math.hypot(lab.p.x-x,lab.p.z-z)>.2,start,{timeout:25000})
      }finally{await page.keyboard.up('w')}
      const state=await page.evaluate(async()=>{
        const {game:g,studio:s,city}=lab
        const textures={}
        for(const name of ['minerals','normals']){
          const tex=s.u[name].value,{width,height,depth,data}=tex.image
          const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',data))
          textures[name]={width,height,depth,generated:tex.userData.procedural,
            digest:Array.from(digest,i=>i.toString(16).padStart(2,'0')).join('')}
        }
        g.sound.unlock()
        g.mode('menu','home')
        const link=document.querySelector('#paper a.project-link')
        if(link?.href!=='https://github.com/yiyue-bapig/Grand-Theft-Blue-Archive'||
           link.target!=='_blank'||!link.relList.contains('noopener')||!link.getClientRects().length||
           document.querySelector('#paper .recording-credits'))throw Error('Roam menu project link')
        document.querySelector('#paper [data-tab="keys"]').click()
        if(!document.querySelector('#paper a[download="Grand-Theft-Blue-Archive-credits.txt"]'))throw Error('Offline notices link')
        const bank=g.sound.recordings
        await bank.ready
        const text=document.querySelector('#campus-credits')?.textContent||''
        const notices=['Apache-2.0','ASSETS_LICENSE.md','CC-BY-3.0','Poly Haven','MIT License'].every(t=>text.includes(t))
        g.mode('play')
        return {tier:s.quality,profile:window.__shScene?.detail,districts:city.spots.length,sounds:bank.buffers.size,failures:bank.failures,notices,
          textures,ready:s.u.pbrReady.value,gl:s.renderer.getContext().getError()}
      })
      assert.equal(state.tier,tier);assert.equal(state.profile,tier)
      assert.equal(state.districts,9)
      assert.equal(state.ready,1)
      assert.equal(state.sounds,soundCount)
      assert.deepEqual(state.failures,[])
      assert(state.notices)
      assert.equal(state.gl,0)
      for(const [key,item] of Object.entries(state.textures)){
        assert.deepEqual([item.width,item.height,item.depth,item.generated],[width,width,16,true])
        if(layers)assert.equal(item.digest,layers[width][key])
      }
      if(patrol)await (await import('./patrol-check.mjs')).patrolChecks(page)
      assert.deepEqual(errors,[])
      console.log(dev?'dev':'quality '+tier,'OK',state.districts,'districts,',state.sounds,'sounds,',width,'px, move, licenses, WebGL')
    }finally{await context.close()}
  }
}finally{
  await server?.close()
  await browser.close()
}
