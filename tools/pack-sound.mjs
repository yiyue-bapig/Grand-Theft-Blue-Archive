// Rebuild the local audio bank index and the attribution accessible from
// the game menu. Only source-listed clips are permitted in the bundle.
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir='public/sound'
const files=[],sha256={},credits=['山海经学院 · 音效录音与许可','配乐与部分环境层采用 Web Audio 实时生成。下列录音和游戏拟音随本地版离线加载。五组装备声音由烟花、机械开关、物件接触与游戏特效重新剪辑混合，玩家和路人使用同一套采样。']
const licenses={'CC0-1.0':'https://creativecommons.org/publicdomain/zero/1.0/','CC-BY-3.0':'https://creativecommons.org/licenses/by/3.0/','CC-BY-4.0':'https://creativecommons.org/licenses/by/4.0/'}
for(const [group,title] of Object.entries({steps:'步行与落地',cars:'汽车与轮胎',street:'行人接触与衣物滑擦',bodywork:'车身与悬挂',fight:'徒手动作与衣料',nature:'风雨和水岸',campus:'校园近场动作、器物、日常活动与空间环境',gear:'五组游戏装备、切换、补充与材质反馈'})){
 const root=dir+'/'+group
 const list=JSON.parse(readFileSync(root+'/sources.json','utf8'))
 credits.push('','【'+title+'】')
 for(const entry of list.sources){
   const {author,url,name,license,files:clips,changes}=entry
   assert(name&&author&&url.startsWith('https://')&&licenses[license]&&changes&&clips.length,name)
   if(group==='gear'){
     assert.equal(license,'CC0-1.0',name)
     assert(Object.keys(entry.originals).length>0,name)
     for(const raw of Object.values(entry.originals)){
       assert(raw.download.startsWith('https://')&&/^[a-f0-9]{64}$/.test(raw.sha256),name)
     }
   }
   credits.push('',name+' · '+author,license+'　'+licenses[license],url)
   for(const k of ['originalUrl','originalCredits'])if(entry[k]&&typeof entry[k]==='string'&&!changes.includes(entry[k]))credits.push(entry[k])
   credits.push(changes,clips.join('  '))
   for(const file of clips){
     const rel=group+'/'+file
     assert(/^[a-z0-9_-]+\.(?:wav|ogg|mp3)$/.test(file)&&existsSync(root+'/'+file),rel)
     // A composed sound credits each of its recordings. Pack its data once.
     if(files.includes(rel))continue
     const b=readFileSync(root+'/'+file)
     if(file.endsWith('.wav'))assert.equal(b.toString('ascii',0,4),'RIFF')
     if(file.endsWith('.ogg'))assert.equal(b.toString('ascii',0,4),'OggS')
     sha256[rel]=createHash('sha256').update(b).digest('hex')
     files.push(rel)
   }
 }
 for(const file of readdirSync(root))assert(file==='sources.json'||files.includes(group+'/'+file),'Not attributed '+file)
}
// Front-load at least one take per near-field action. Longer beds can decode last.
const priority=n=>/^(?:steps\/(stone|tile|wood)[12]|cars\/(latch|close|starter)|fight\/(hit|heavy|swing|guard|cloth)1|campus\/(detent|palm|kick|press|pivot|flick|paving|road)1|gear\/(snap|body|fast|deep|sweep|blast|tab|clack)1)/.test(n)?0:
  /^(?:nature\/(?:birds|rain|wind|waves|fall)|campus\/(?:room|murmur|cabin|runoff))/.test(n)?3:
  /1\.|^(?:street|cars|bodywork)\//.test(n)?1:2
files.sort((a,b)=>priority(a)-priority(b)||a.localeCompare(b,'en'))
const generated={'index.json':JSON.stringify({files,sha256},null,2)+'\n','credits.txt':credits.join('\n')+'\n'}
for(const [name,text] of Object.entries(generated)){
  const path=dir+'/'+name
  if(process.argv.includes('--write'))writeFileSync(path,text)
  else assert.equal(readFileSync(path,'utf8').replace(/\r\n/g,'\n')===text,true,'Stale '+path+' (npm run sound:index)')
}
console.log('Local sound bank',files.length,'files')
