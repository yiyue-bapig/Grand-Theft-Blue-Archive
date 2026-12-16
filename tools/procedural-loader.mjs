// Build the arrays concurrently with code and scene loading.
// A worker transfers at most one pair of layers before it gets its next job.
import {makeSurface} from './procedural-surfaces.mjs'
import {transformWithEsbuild} from 'vite'

async function start(emit,size){
  const stride=size*size*4,count=16
  const minerals=new Uint8Array(stride*count),normals=new Uint8Array(stride*count)
  const done=new Uint8Array(count)
  const ids=[5,6,1,14,15,3,4,10,13,0,2,7,8,9,11,12]
  function put(id,layer){
    if(layer.minerals.length!==stride||layer.normals.length!==stride)throw Error('材质层数据异常')
    minerals.set(layer.minerals,id*stride);normals.set(layer.normals,id*stride)
    done[id]=1
  }
  function run(url){
    return new Promise(resolve=>{
      let worker,timer,id,closed=false
      function stop(e){
        e?.preventDefault?.()
        if(closed)return
        closed=true
        clearTimeout(timer);worker?.terminate();resolve()
      }
      function next(){
        if(!ids.length){stop();return}
        id=ids.shift()
        clearTimeout(timer)
        timer=setTimeout(stop,45000)
        try{worker.postMessage([id,size])}catch{stop()}
      }
      try{
        worker=new Worker(url)
        worker.onerror=worker.onmessageerror=stop
        worker.onmessage=e=>{
          if(closed)return
          try{put(id,e.data);next()}catch{stop()}
        }
        next()
      }catch{stop()}
    })
  }
  if(typeof Worker!=='undefined'){
    const body='const make='+emit.toString()+
      ';self.onmessage=e=>{const a=make(...e.data);self.postMessage(a,[a.minerals.buffer,a.normals.buffer])}'
    let url
    try{
      url=URL.createObjectURL(new Blob([body],{type:'text/javascript'}))
      const cores=navigator.hardwareConcurrency||4
      await Promise.all(Array.from({length:cores>=8?3:cores>=4?2:1},()=>run(url)))
    }catch{
      // Local policies can disable blobs or workers.
    }finally{if(url)URL.revokeObjectURL(url)}
  }
  const missing=done.reduce((n,v)=>n+1-v,0)
  for(let id=0;id<count;id++)if(!done[id]){
    // Leave the loading animation and other asset decoders responsive.
    await new Promise(ok=>setTimeout(ok,0))
    put(id,emit(id,size))
  }
  return {minerals,normals,missing}
}
// Read once before any geometry or texture work. Keep the established
// save namespace even when the player changes the startup detail tier.
function profile(){
  const key='shanhai:roam:lite:2:'
  let detail=1
  try{
    const q=JSON.parse(localStorage.getItem(key+'options')??'null')?.quality
    if(Number.isFinite(q))detail=Math.max(0,Math.min(2,Math.round(q)))
  }catch{}
  return {key,detail}
}
export async function materialBootstrap(){
  const code='window.__shScene=('+profile+')();window.__shMaterialJob=('+start+')('+makeSurface+',window.__shScene.detail===2?1024:512);document.currentScript.remove();'
  const result=await transformWithEsbuild(code,'procedural-loader.js',{minify:true,target:'es2022',legalComments:'none'})
  if(/<\/script/i.test(result.code))throw Error('Unexpected HTML in generator')
  return '<script>'+result.code+'</script>\n'
}
