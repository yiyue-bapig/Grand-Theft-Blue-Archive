import {createHash} from 'node:crypto'
import {reliefRGB} from './relief-field.mjs'
import sharp from 'sharp'

const hash=b=>createHash('sha256').update(b).digest('hex')
async function fields(generate){
  if(typeof Worker!=='undefined'){
    const body='onmessage=()=>{const relief=('+generate+')(true);postMessage({relief},[relief.buffer])}'
    let worker,url
    try{
      url=URL.createObjectURL(new Blob([body],{type:'text/javascript'}))
      worker=new Worker(url)
      return await new Promise((resolve,reject)=>{
        worker.onmessage=e=>resolve(e.data)
        worker.onerror=e=>{e.preventDefault();reject(Error('本地纹理工作线程不可用'))}
        worker.onmessageerror=reject
        worker.postMessage(null)
      })
    }catch{
      // A local file policy may prohibit blob workers.
    }finally{
      worker?.terminate()
      if(url)URL.revokeObjectURL(url)
    }
  }
  return {relief:generate(true)}
}

export function waterBootstrap(){
  return '<script>window.__shFields=('+fields+')('+reliefRGB+');document.currentScript.remove()</script>\n'
}

export async function checkWater(bytes){
  const {data,info}=await sharp(bytes).raw().toBuffer({resolveWithObject:true})
  if(info.channels!==3||info.width!==1024||info.height!==1024)throw Error('Wrong slope dimensions')
  const relief=reliefRGB(true)
  for(let i=0;i<1024*1024;i++){
    const j=(i^0xffc00)*2
    if(data[3*i]!==relief[j]||data[3*i+1]!==relief[j+1])throw Error('Generated lake slope differs at '+i)
  }
  return hash(relief)
}
