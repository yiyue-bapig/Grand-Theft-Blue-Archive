import * as T from 'three'
import {resource,localBlob} from './resources'
import {lite} from './build-mode'

type GeneratedPair={minerals:Uint8Array<ArrayBuffer>;normals:Uint8Array<ArrayBuffer>;missing:number}
declare global {
  interface Window {__shFields?:Promise<{relief:Uint8Array}>;__shMaterialJob?:Promise<GeneratedPair>}
}

export async function loadRelief(loader:T.TextureLoader):Promise<T.Texture>{
  if(!window.__shFields)return loader.loadAsync(resource('art/relief.webp'))
  const {relief}=await window.__shFields
  if(relief.length!==1024*1024*2)throw Error('水面纹理数据损坏')
  const tex=new T.DataTexture(relief,1024,1024,T.RGFormat)
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

// Calibrated sRGB pigments, linear ambient occlusion, tangent-space XY
// normals and linear roughness. Decode one slice at a time so the CPU never
// holds another full-size staging atlas. Each layer gets its own mip chain.
export function blankSurface(){
  const tex=new T.DataArrayTexture(new Uint8Array([128,128,128,255]),1,1,1)
  tex.needsUpdate=true
  return tex
}
function slices(src:HTMLImageElement|ImageBitmap,c:HTMLCanvasElement|OffscreenCanvas,size:number,panorama:boolean){
  const h=panorama?size/2:size,count=16,step=size*h*4
  if(src.width!==4*size||src.height!==4*h)throw Error('材质尺寸无效')
  c.width=size;c.height=h
  const ctx=c.getContext('2d',{willReadFrequently:true})!
  ctx.imageSmoothingEnabled=false
  ctx.globalCompositeOperation='copy'
  if(!panorama){ctx.translate(0,h);ctx.scale(1,-1)}
  const data=new Uint8Array(step*count)
  for(let i=0;i<count;i++){
    ctx.drawImage(src,size*(i%4),h*(i>>2),size,h,0,0,size,h)
    data.set(ctx.getImageData(0,0,size,h).data,i*step)
  }
  return data
}

// A single, short-lived worker owns the image decoders and their readback
// surfaces. Only typed buffers cross back. Never copy a full decoded atlas
// into the main thread before slicing it a second time.
export class SurfaceReader {
  private worker?:Worker
  private pending=new Map<number,(data?:Uint8Array<ArrayBuffer>)=>void>()
  private serial=0
  private timer=0
  constructor(){
    if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined')return
    try{
      const source='const read='+slices.toString()+
        ';self.onmessage=async({data:{id,blob,n,p}})=>{let image;try{'+
        'image=await createImageBitmap(blob);const bytes=read(image,new OffscreenCanvas(1,1),n,p);'+
        'self.postMessage({id,bytes},[bytes.buffer])}catch{self.postMessage({id})}finally{image?.close()}}'
      const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
      try{this.worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
      this.worker.onerror=e=>{e.preventDefault();this.close()}
      this.worker.onmessageerror=()=>this.close()
      this.worker.onmessage=({data:{id,bytes}})=>{
        this.pending.get(id)?.(bytes);this.pending.delete(id)
        if(!this.pending.size)clearTimeout(this.timer)
      }
    }catch{this.close()}
  }
  async read(name:string,n:number,p:boolean){
    if(!this.worker)return
    const blob=await localBlob(name)
    if(!this.worker)return
    return new Promise<Uint8Array<ArrayBuffer>|undefined>(resolve=>{
      const id=++this.serial
      this.pending.set(id,resolve)
      if(this.pending.size===1)this.timer=window.setTimeout(()=>this.close(),12000)
      try{this.worker!.postMessage({id,blob,n,p})}catch{this.close()}
    })
  }
  close(){
    clearTimeout(this.timer)
    this.worker?.terminate();this.worker=undefined
    for(const done of this.pending.values())done()
    this.pending.clear()
  }
}

export async function loadSurface(file:'minerals'|'normals'|'reflections.webp',reader?:SurfaceReader){
  const panorama=file==='reflections.webp',size=panorama||lite?512:1024,h=panorama?size/2:size
  let data:Uint8Array<ArrayBuffer>|undefined
  let fallback=0
  if(!panorama){
    const maps=await window.__shMaterialJob
    if(!maps)throw Error('程序材质未初始化')
    data=maps[file]
    fallback=maps.missing
    if(data.length!==size*h*4*16)throw Error('程序材质尺寸无效')
    if(file==='normals')delete window.__shMaterialJob
  }else{
    const name='art/'+file
    data=await reader?.read(name,size,true).catch(()=>undefined)
    if(!data||data.length!==size*h*4*16){
      const src=new Image()
      src.src=resource(name)
      await src.decode()
      data=slices(src,document.createElement('canvas'),size,true)
    }
  }
  const tex=new T.DataArrayTexture(data,size,h,16)
  tex.wrapS=T.RepeatWrapping
  tex.wrapT=panorama?T.ClampToEdgeWrapping:T.RepeatWrapping
  tex.anisotropy=panorama?1:lite?2:4
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  tex.name=file
  if(!panorama)tex.userData={procedural:true,fallback}
  return tex
}
export function skyVoxel(){
  const v=new T.Data3DTexture(new Uint8Array([255,0,128,0]),1,1,1)
  v.needsUpdate=true;return v
}
async function readLight(){
  const blob=await localBlob('art/irradiance.bin')
  const decoded=blob.stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(decoded).arrayBuffer())
}
export async function loadIrradiance(){
  if(typeof DecompressionStream==='undefined')return skyVoxel()
  const data=await readLight()
  const width=320,height=256
  if(data.length!==width*height*64*4)throw Error('环境光体积损坏')
  const field=new T.Data3DTexture(data,width,height,64)
  field.name='Sky, occlusion, rebound, lanterns'
  field.minFilter=field.magFilter=T.LinearFilter
  field.unpackAlignment=1;field.needsUpdate=true
  return field
}
