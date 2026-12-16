// Local validation only. Building an edition must never fetch or unpack
// an alternate character, or write into the artist's working directory.
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'

export const playerPath='local/spring.bin'
export const characterFiles=['local/credits.txt',playerPath]
export function checkCharacterFiles(files){
  assert.deepEqual(files.filter(name=>name.startsWith('local/')).sort(),[playerPath],
    '成品资源表里只应内嵌 spring.bin，署名已整合')
}

export function metadata(bytes){
  const unpacked=gunzipSync(bytes)
  assert(unpacked.subarray(0,4).equals(Buffer.from('SPR1')),'春日角色包未通过格式检查')
  // Read just the directory here. The independent content check uses the
  // game's decoder on the actual vertex, rig and expression streams.
  const end=8+unpacked.readUInt32LE(4)
  assert(end>8&&end<unpacked.length,'春日角色目录长度无效')
  const {bones,palette,names,expressions,lod}=JSON.parse(unpacked.toString('utf8',8,end))
  assert.equal(bones.length,341)
  assert.equal(expressions.length,27)
  assert.equal(lod.length,3)
  assert(palette.length>0&&new Set(palette).size===palette.length)
  assert(palette.every(id=>Number.isInteger(id)&&id>=0&&id<bones.length))
  let offset=end
  const levels=lod.map(({vertices,counts,morphs})=>{
    assert(Number.isSafeInteger(vertices)&&vertices>0)
    assert(counts.length===names.length&&counts.every(n=>Number.isSafeInteger(n)&&n>=0&&n%3===0))
    assert(morphs.length===expressions.length&&morphs.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=vertices))
    const word=vertices<=65535?2:4
    const indices=counts.reduce((a,b)=>a+b,0),changed=morphs.reduce((a,b)=>a+b,0)
    // 25 bytes of geometry and surface attributes, three explicit
    // weights and four joint IDs. Morphs use sparse indices + XYZ.
    offset+=vertices*(28+4*(palette.length>256?2:1))+word*indices+(word+6)*changed
    return {vertices,triangles:indices/3,targets:morphs.filter(Boolean).length}
  })
  assert.equal(offset,unpacked.length,'春日角色数据流长度无效')
  assert(levels.every((row,i)=>row.triangles>0&&(!i||row.triangles<levels[i-1].triangles)))
  return {path:playerPath,format:'SPR1',bytes:bytes.length,decoded:unpacked.length,
    controls:bones.length,joints:palette.length,materials:names.length,levels,
    encoded:4*Math.ceil(bytes.length/3),hash:createHash('sha256').update(bytes).digest('hex')}
}

export function preparePlayer(root='public'){
  const files=readdirSync(join(root,'local')).map(name=>'local/'+name)
  assert.deepEqual(files.sort(),characterFiles,'工程角色目录缺少文件或包含其他模型')
  const info=metadata(readFileSync(join(root,playerPath)))
  assert.ok(readFileSync(join(root,'local/credits.txt'),'utf8').trim(),'缺少角色说明')
  return info
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const meta=preparePlayer()
  console.log('春日 · 本地角色包',meta.format,meta.bytes,'bytes ·',meta.hash)
}
