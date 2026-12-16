declare global {
  interface Window { __shFiles?: Record<string,string> }
}
export function resource(name:string){return window.__shFiles?.[name]??'./'+name}
// Decode inline binary assets directly instead of making a fetch request
// whose URL is itself a multi-megabyte string. Retain blob/file fallbacks.
function inline(url:string){
  if(!url.startsWith('data:'))return
  const pos=url.indexOf(';base64,')
  if(pos<0)return
  const binary=Uint8Array as typeof Uint8Array&{fromBase64?:(v:string)=>Uint8Array<ArrayBuffer>}
  return binary.fromBase64?.(url.slice(pos+8))
}
export async function localBlob(name:string){
  const url=resource(name),data=inline(url)
  if(data)return new Blob([data],{type:url.slice(5,url.indexOf(';'))})
  const r=await fetch(url)
  if(!r.ok)throw Error('本地资源未找到 '+name)
  return r.blob()
}
export async function bytes(name:string){
  const url=resource(name),data=inline(url)
  if(data)return data.buffer
  const r=await fetch(url)
  if(!r.ok)throw new Error('本地资源未找到 '+name)
  return r.arrayBuffer()
}
