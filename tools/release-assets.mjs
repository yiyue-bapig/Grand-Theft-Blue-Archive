// Build-time only. Verify both the compressed application and the data table:
// imports in Vite can bypass the latter. Do not open any private backup.
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {assetTable,between,buildOnly} from './edition-assets.mjs'
const digest=buf=>createHash('sha256').update(buf).digest('hex')
const blocked=new Set([
  // Five original plates, retired player files, old splash and five design references.
  '64e7db14ba403a2b80932e3ee4fbd4cc0208def45591b4674d2731697aa8ed36',
  '0b7809046cc16a18be7ffe10b531ab52c5d4bea88b2935bb31ab9e2688063a55',
  '1af977f9135443b3751d1f3e5c6ce985dea18b58420adbc1e040fd20a8022d75',
  'ae3e342e621b9463625d5da5f3e6f80e579d7995f3fe15b3cb3f15edbea637fe',
  '3f44cfa42b65618bbe8142079e3dbc765dea436fe515dbf033b1a24a3709b6a7',
  '03ac112c66d5644149a31639048c6d491529efbac02df1d51423dc74da4cfc7b',
  'e1aa0d56248b54501761eb4a5ee064a3bbe74db859db67320f27c82f6be7b15c',
  '930d316e0b47426c18dc9d7d14519babfd49c418dc2a0bde24136a64060081a1',
  '636b2690f3180d5545cf442d103516b6a7f381ed0b14ac37d2e38205240c357e',
  '86191d8896716595e9a72f68b8600e3d1b28ae45d99b7da5ed8b42573c1a4e72',
  'af229d385b7cbedca59f76f178d4359b044f776b6d42f08f02533e98e1d5a413',
  '6fee377be202a089a09020b3f08cd34a2af0924f2048b1acde82a66ab5a0cb8f',
  '65e5ef9d98e868203af88deb68ddb67a6874153dd2d7db292f45f05f0905cbfd',
  'e533b8204c8817a562ab24e294ae055e324f2e3905573e39c1a64af25f4014ab',
  '09f05f879151788fbdf0b8dcd55277459c0572494e1b17669a4ba01979e080df',
  '2381bde3dc66d6f54cacb0f950d4b1e3a4df93f33f4bf0dbaf9dc521965e3fbb',
  '5fce20298f46a0ec592f0b75a31938ea070619e205a0a1520f5887da2be9b43e'
])
const inventory=['arrival.webp','atlas-day.webp','atlas-dusk.webp','atlas-morning.webp','atlas-night.webp',
  'cumulus.webp','irradiance.bin','materials.json','reflections.webp','relief.webp']
const expected=JSON.parse(readFileSync('tools/asset-hashes.json','utf8'))
export function checkInputs(){
  for(const [file,sha] of Object.entries(expected))assert.equal(inspect(readFileSync(file),file),sha,'Asset changed: '+file)
  if(existsSync('src/reference-art'))assert(!readdirSync('src/reference-art').length,'Reference plates are not release assets')
  assert.deepEqual(readdirSync('public/art').sort(),inventory)
  for(const name of readdirSync('src/sideviews'))inspect(readFileSync('src/sideviews/'+name),name)
}
function inspect(buffer,label){
  const hash=digest(buffer)
  assert(!blocked.has(hash),'Excluded source material in '+label)
  return hash
}
export function auditRelease(html){
  const {arrival,data}=assetTable(html)
  const app=gunzipSync(Buffer.from(between(html,'id="campus-bundle">','</script>'),'base64')).toString('utf8')
  assert(!/reference-art|\.pmx\b|local\/\d+\.png|学院彩绘|artUV\b|usePaint\b|loadGearArt/.test(app),'Source image or retired loader referenced')
  const cover=inspect(Buffer.from(arrival,'base64'),'loading screen')
  assert.equal(cover,digest(readFileSync('public/art/arrival.webp')))
  const decode=url=>Buffer.from(url.slice(url.indexOf(',')+1),'base64')
  for(const [name,url] of Object.entries(data.files)){
    assert(/^(local|art|sound)\//.test(name)&&!/(?:\.pmx|\.blend\d*|\.glb|\.zip|\.png)$/i.test(name),'Unexpected release file '+name)
    assert(!buildOnly(name)&&name!=='art/relief.webp','Unexpected development asset '+name)
    if(name==='sound/index.json'){
      const {files}=JSON.parse(readFileSync('public/sound/index.json'))
      assert.equal(decode(url).toString(),JSON.stringify({files}))
    }
    inspect(decode(url),name)
  }
  const inline=[]
  for(const m of app.matchAll(/data:image\/([\w.+-]+);base64,([A-Za-z0-9+\/=]+)/g)){
    const hash=inspect(Buffer.from(m[2],'base64'),'imported image')
    assert.equal(m[1],'webp')
    inline.push(hash)
  }
  const icons=Array.from({length:5},(_,i)=>digest(readFileSync('src/sideviews/'+(i+1)+'.webp')))
  assert.deepEqual(inline.sort(),icons.sort(),'Only five generated UI side views may be inlined')
  assert.equal(new Set(inline).size,5)
  const rights=between(html,'id="campus-credits">','</script>')
  for(const tag of ['Grand Theft Blue Archive','ASSETS_LICENSE.md','Apache-2.0','同人创作','春日','Poly Haven','MIT License','Apache License','CC-BY-3.0','looneybits'])assert(rights.includes(tag),'Missing credit '+tag)
  for(const path of ['local/credits.txt','sound/credits.txt']){
    assert(rights.includes(readFileSync('public/'+path,'utf8')),'Incomplete attribution '+path)
  }
  const model=inspect(decode(data.files['local/spring.bin']),'player')
  assert.equal(model,digest(readFileSync('public/local/spring.bin')))
  const classic=inspect(Buffer.from(between(html,'srcset="data:image/webp;base64,','"'),'base64'),'4:3 cover')
  assert.equal(cover,expected['public/art/arrival.webp'],'Unverified cover')
  assert.equal(classic,expected['public/covers/classic.webp'],'Unverified 4:3 cover')
  assert.equal(classic,digest(readFileSync('public/covers/classic.webp')))
  return {blockedHashes:blocked.size,cover,classic,model,inline,runtimePlates:0,credits:digest(rights)}
}
