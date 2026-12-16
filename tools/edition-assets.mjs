// The file loader and release audit share the same asset table format.
import assert from 'node:assert/strict'

export function between(text,a,b,offset=0){
  const start=text.indexOf(a,offset),end=text.indexOf(b,start+a.length)
  assert(start>=0&&end>start+a.length,'Missing '+a)
  return text.slice(start+a.length,end)
}

export function assetTable(html){
  const arrival=between(html,'data:image/webp;base64,','"',html.indexOf('<img'))
  const data={files:JSON.parse(between(html,'window.__shFiles=',';document.currentScript.remove()'))}
  return {arrival,data}
}

// Source manifests stay on disk for provenance checks. The HTML already
// carries the complete merged credits and only needs the ordered sound list.
export const buildOnly=name=>name==='art/materials.json'||name==='local/credits.txt'||
  name==='sound/credits.txt'||/^sound\/[\w-]+\/sources\.json$/.test(name)
export function releaseBytes(name,bytes){
  if(name!=='sound/index.json')return bytes
  const {files}=JSON.parse(bytes)
  assert(Array.isArray(files)&&files.length>0)
  return Buffer.from(JSON.stringify({files}))
}
