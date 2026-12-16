import type {Campus,Module} from './campus-api'
import {load,readSlot,swapProgress} from './options'

const edition='山海经'
const baseKeys=['manual','leisure','campus-marks',...(
  'records contacts careers events stunts rides workshop wardrobe kitchen-stock home festival waters waters:fish sports.free pastimes album-progress editor-slot editor-0 editor-1 editor-2 editor-0-best editor-1-best editor-2-best'
).split(' ').map(k=>'live:'+k)]
const actionKeys=['progress','flight','incidents','destruction','adrenaline','news'].map(k=>'live:'+k)
const keys=baseKeys.concat(actionKeys,['直送3','直送4','绕行3','绕行4'].map(k=>'live:gold:'+k))
type Data=Record<string,any>
const shape='shanhai-progress-1'
const exportData=()=>({shape,edition,data:Object.fromEntries(keys.map(k=>[k,load(k)]))})
function validate(v:any,depth=0):boolean{
  if(depth>22)return false
  if(v==null||typeof v==='boolean')return true
  if(typeof v==='number')return Number.isFinite(v)&&Math.abs(v)<1e16
  if(typeof v==='string')return v.length<120000
  if(Array.isArray(v))return v.length<=9000&&v.every(x=>validate(x,depth+1))
  if(typeof v!=='object')return false
  const names=Object.keys(v)
  return names.length<=2000&&names.every(k=>k!=='constructor'&&k!=='prototype'&&k!=='__proto__'&&k.length<100&&validate(v[k],depth+1))
}
export function parseProgress(text:string){
  if(text.length>1800000)throw Error()
  const file=JSON.parse(text),d:Data=file?.data
  if(file?.shape!==shape||![edition,'轻量版','流畅版','完整版','原版'].includes(file.edition)||!d||!baseKeys.every(k=>Object.hasOwn(d,k))||!validate(d))throw Error()
  for(const k of keys){
    const v=d[k]
    if(v==null)continue
    if(k.startsWith('live:gold:')){if(!Number.isFinite(v)||v<=0||v>96)throw Error();continue}
    if(k==='live:editor-slot'){if(!Number.isInteger(v)||v<0||v>2)throw Error();continue}
    if(k==='live:home'||k==='live:contacts'){if(!Array.isArray(v))throw Error();continue}
    if(k.startsWith('live:editor-'))continue
    if(typeof v!=='object'||Array.isArray(v))throw Error()
  }
  const s=d.manual
  if(s&&(!Array.isArray(s.pos)||s.pos.length!==3||![...s.pos,s.hour,s.yaw].every(Number.isFinite)||s.v!==2||
    s.hour<0||s.hour>24||typeof s.area!=='string'||typeof s.date!=='string'||!['','mini','sedan','patrol','cycle','boat'].includes(s.kind)))throw Error()
  return {edition:file.edition as string,data:d}
}
function download(){
  const link=document.createElement('a')
  link.download='Grand-Theft-Blue-Archive-漫游存档-'+new Date().toISOString().slice(0,10)+'.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(exportData())],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
export default function(h:Campus):Module{
  let ready:ReturnType<typeof parseProgress>|undefined
  const g=h.g
  h.app('archive','本机存档','保存位置、导出进度或导入旧版本的存档',p=>{
    const s=readSlot(),available=h.free&&!g.combat.busy&&!h.call('action:fly')&&!h.call('action:fallen')
    p.title('漫游存档','三档画质共用进度，可导入旧版本的存档文件。')
    p.section('手动存档')
    p.text(s?s.area+'　'+s.date:'尚未保存位置。停在安全地点即可保存。')
    p.row(['保存当前位置',()=>{
      const ok=g.persist()
      p.refresh();h.say(ok?'已保存位置、载具与场景物件':'未能保存，请检查站位或本机存储')
    },true,!available],['返回该位置',()=>{
      if(s){h.resume();h.say(g.restore(s)?'已回到存档位置':'已在附近安全位置落脚')}
    },false,!s||!available])
    p.section('进度迁移')
    p.text('可迁移手动存档、校园券、成长手册、活动纪录、城市快讯、场景破坏、通讯录、车库、家具和图纸。照片、歌单、键位、画质与自动位置留在本机。')
    const choose=document.createElement('input')
    choose.type='file';choose.accept='.json,application/json';choose.hidden=true
    choose.onchange=async()=>{
      const file=choose.files?.[0]
      if(!file)return
      try{
        if(file.size>1800000)throw Error()
        ready=parseProgress(await file.text())
        if(choose.isConnected)p.refresh()
      }catch{ready=undefined;if(choose.isConnected)p.refresh();h.say('读不到有效存档，请选择从校园手机导出的 JSON 文件')}
    }
    p.node(choose)
    p.row(['导出存档文件',()=>{h.call('action:save');download()}],['选择存档文件',()=>choose.click(),false,!available])
    if(ready){
      const selected=ready
      p.section('准备导入 · '+selected.edition)
      p.text('将替换本版本手动档和进度并重新启动。请先导出当前进度。导入后可在此页返回手动位置。')
      p.row(['取消',()=>{ready=undefined;p.refresh()}],['替换并重启',()=>{
        if(!available||ready!==selected)return
        if(!swapProgress(new Map(keys.filter(k=>Object.hasOwn(selected.data,k)).map(k=>[k,selected.data[k]])))){h.say('本机空间不足或不可写，未完成导入');return}
        g.importing=true;location.reload()
      },false,!available])
    }
  })
  return {}
}
