import type {Campus,Module,Page} from './campus-api'
import {Album,available,bytes,clock,condition,frames,limit,periods,summary,type Entry,type Note} from './album-book'
import {Landmarks} from './album-landmarks'
import {weatherNames} from './climate-presets'

const tabs=['手账','取景','成就','统计']
const caption=(n:Note)=>clock(n.hour)+' · '+weatherNames[n.sky]+(n.score?' · 构图 '+n.score+' 分':'')
const issue='本机未能保存更改，请检查存储空间'
const sheetSize=6
function image(p:Page,n:Note){
  if(!n.thumb)return
  const img=document.createElement('img')
  img.src=n.thumb
  img.alt=n.title+' · '+caption(n)
  img.loading='lazy';img.decoding='async'
  img.style.cssText='display:block;width:min(100%, 232px);max-height:148px;margin:10px auto 3px;object-fit:contain;border-radius:10px;background:#d5edff;box-shadow:0 0 0 3px white'
  p.node(img)
}

export default function(h:Campus):Module{
  const album=new Album(h),spots=new Landmarks(h)
  const log=()=>h.call<Record<string,Entry>>('records')??{}
  let page=0,offset=0,faves=false,confirm='',detail=0,spot=-1,medalPage=0,expanded=false
  const refresh=(p:Page,ok=true)=>{
    confirm=''
    if(!ok)h.say(issue)
    p.refresh()
  }
  function switchPage(p:Page,i:number){
    page=i;detail=offset=0;spot=-1;refresh(p)
  }
  function shutter(canvas:HTMLCanvasElement){
    const portrait=h.call('venue:inside')==='photo'
    const shot=portrait?undefined:spots.shot()
    const title=shot?.title??(portrait?'星海照相馆':h.zone||'校园漫游')
    const message=album.record(canvas,title,shot?.index??-1,shot?.score??0,portrait)
    spots.feedback(message||(shot?'收录「'+title+'」 · 构图 '+shot.score+' 分':'已记入摄影手账 · '+title))
  }
  function visit(){
    if(!h.free)return
    if(!h.call('venue:go','photo')){h.say('暂时无法进入照相馆');return}
    spots.stop();h.resume()
    h.say('在摄影架前按 '+h.g.input.label('KeyE')+' 摆好人像机位，左侧柜台可整理相册。',3500)
  }
  function list(p:Page){
    const all=album.notes,entries=faves?all.filter(a=>a.star):all
    const selected=all.find(n=>n.id===detail)
    if(selected){
      const day=new Date(selected.day).toLocaleDateString('zh-CN')
      p.section((selected.star?'★ ':'')+selected.title)
      image(p,selected)
      p.text(day+' 拍摄 · 校园时间 '+caption(selected))
      if(!selected.thumb)p.text('这一页仅有文字记录。原图由自由摄影单独保存。')
      p.row(['回到手账',()=>{detail=0;refresh(p)}],[selected.star?'取消收藏':'收藏这一页',()=>refresh(p,album.mark(selected.id)),selected.star])
      if(confirm==='one'){
        p.text('删除本页文字记录和缩略图？已获得的印章和成就会保留。')
        p.row(['确认删除',()=>{
          const ok=album.change(all.filter(n=>n.id!==selected.id))
          if(ok)detail=0
          refresh(p,ok)
        }],['保留',()=>refresh(p)])
      }else p.button('删除这一页',()=>{confirm='one';p.refresh()})
      return
    }
    p.row(['自由摄影',()=>h.g.mode('photo'),false,!h.free],['去照相馆',visit,false,!h.free])
    p.text('在自由摄影中按回车或空格拍摄。只有亲自按快门才记一页，原图照常保存。')
    p.section('本机手账 · '+all.length+'/'+limit+' 页')
    p.row([album.enabled?'缩略图已开':'开启缩略图',()=>refresh(p,album.switch()),album.enabled],
      [faves?'显示全部':'只看收藏',()=>{faves=!faves;offset=0;refresh(p)},faves])
    p.text((album.enabled?'将为新照片保存本机缩略图。':'新照片仅记地点、时间、天气和构图。')+
      '满册时替换最早的未收藏页。收藏页一直保留。')
    if(!entries.length)p.text(faves?'还没有收藏。打开手账中的一页，点收藏即可保留。':'从取景页挑个想去的地方，拍下第一张照片吧。')
    const pages=Math.max(1,Math.ceil(entries.length/sheetSize))
    offset=Math.min(Math.max(0,offset),pages-1)
    for(const n of entries.slice(offset*sheetSize,(offset+1)*sheetSize)){
      image(p,n)
      p.item((n.star?'★ ':'')+n.title,caption(n),()=>{detail=n.id;refresh(p)},'查看')
    }
    if(pages>1)p.row(['上一页',()=>{offset--;refresh(p)},false,!offset],
      ['下一页 · '+(offset+1)+'/'+pages,()=>{offset++;refresh(p)},false,offset===pages-1])
    if(!all.length)return
    const size=bytes(all)
    p.section(size?'存储管理 · 缩略图约占 '+Math.ceil(size*2/1024)+' KB':'存储管理')
    if(confirm){
      const caption=confirm==='pictures'?'移除所有缩略图，保留文字和收藏':confirm==='normal'?'清除未收藏的手账页':'清空全部手账页，包含收藏'
      p.text(caption+'？不会影响已下载的照片、摄影印章和成就。')
      p.row(['确认清理',()=>{
        const next=confirm==='pictures'?all.map(n=>({...n,thumb:undefined})):confirm==='normal'?all.filter(n=>n.star):[]
        refresh(p,album.change(next))
      }],['取消',()=>refresh(p)])
    }else{
      const request=(k:string)=>{confirm=k;p.refresh()}
      p.row(['清除缩略图',()=>request('pictures'),false,!size],['清除未收藏',()=>request('normal'),false,all.every(n=>n.star)],['清空手账',()=>request('all')])
    }
  }
  function photoMap(p:Page){
    const {studio,climate,input}=h.g
    p.text('前往机位，按 '+input.label('KeyP')+' 进入自由摄影。对准主体，再按回车或空格。每处保留最佳构图分。')
    p.row(['调整天气和时间',()=>h.open('festival')],['停止指引',()=>{spots.stop();refresh(p)},false,spots.selected===undefined])
    p.section('校园机位 · '+clock(studio.hour)+' · '+weatherNames[climate.mode])
    for(const [i,[title,place,hint]] of frames.entries()){
      if(i===9)p.section('限定光景')
      const score=album.stat.best[i]
      const open=available(i,studio.hour,climate.mode)
      p.item(title,place+' · '+condition(i),()=>{spot=spot===i?-1:i;refresh(p)},
        spots.selected===i?'取景中':score?'已收录 '+score+' 分':open?'可拍摄':'等候')
      if(spot!==i)continue
      p.text(hint+(open?'':' 先在四时灯会里选择所需的时段或天气。'))
      p.row(['前往机位',()=>spots.visit(i,true),false,!h.free],['步行导航',()=>spots.visit(i,false),false,!h.free])
    }
  }
  function rewards(p:Page,data:ReturnType<typeof summary>){
    const {medals}=data,claimed=(key:string)=>album.stat.claims.includes(key)
    const ready=medals.filter(m=>m.current>=m.goal&&!claimed(m.key))
    p.text('每枚成就仅可领取一次。可领 '+ready.length+' 枚 · 已领 '+medals.filter(m=>claimed(m.key)).length+'/'+medals.length+' 枚')
    p.row(['全部',()=>{medalPage=0;p.refresh()},!medalPage],['可领',()=>{medalPage=1;p.refresh()},medalPage===1],
      ['进行中',()=>{medalPage=2;p.refresh()},medalPage===2])
    const show=medalPage===2?medals.filter(m=>m.current<m.goal):medalPage===1?ready:medals
    if(!show.length)p.text(medalPage===1?'当前没有待领取的奖励。':'全部成就已达成。')
    for(const m of show){
      const got=claimed(m.key),ok=m.current>=m.goal
      p.item(m.name,m.hint+' · '+Math.min(m.current,m.goal)+' / '+m.goal,()=>{
        h.say(album.claim(m.key,log()));p.refresh()
      },got?'已领取':ok?'领取 '+m.prize+' 券':m.prize+' 券',got||!ok)
    }
  }
  function statistics(p:Page,data:ReturnType<typeof summary>){
    const s=album.stat
    p.section('摄影足迹')
    p.text('累计拍摄 '+s.shots+' 张 · 照相馆 '+s.studio+' 张 · 摄影印章 '+data.locations+'/'+frames.length+' 枚')
    p.text('记录天气 · '+(weatherNames.filter((_,i)=>s.weather&(1<<i)).join('、')||'还未拍摄'))
    p.text('拍摄时段 · '+(periods.filter((_,i)=>s.times&(1<<i)).join('、')||'还未拍摄'))
    p.section('校园活动')
    p.text('完成 '+data.visits+' 次 · '+data.types+' 种 · 最佳星数合计 '+data.stars+' · 三星 '+data.perfect+' 种')
    p.text('连续获得星级 '+s.run+' 次 · 最长 '+s.longest+' 次。仅统计记入校园活动册的星级结算。')
    for(const row of data.kinds.values())p.text(row.name+'　'+row.types+' 种 · '+row.count+' 次 · '+row.stars+' 星')
    if(data.types){
      p.button(expanded?'收起成绩':'展开个人最佳',()=>{expanded=!expanded;p.refresh()},expanded)
      if(expanded)for(const r of data.titles)p.text(r.title+'　'+'★'.repeat(r.stars)+' · '+r.score+' 分 · '+r.count+' 次')
    }
    const courses=Object.values(h.g.jobs.records)
    const water=h.call<{species:number;found:number;best:number}>('waters:record')
    const parkour=h.call<{record:number;best:number}>('stunt:score')
    const pastimes=h.read<Record<string,Entry>>('pastimes',{})
    const rounds=Object.values(pastimes).reduce((total,r)=>total+(Number.isSafeInteger(r?.count)&&r.count>0?r.count:0),0)
    p.section('其他活动记录')
    p.item('路线任务与地点小游戏',courses.length+' 项 · '+courses.reduce((n,r)=>n+r.count,0)+' 次',()=>h.g.mode('menu','jobs'),'任务板')
    if(water){
      const found=water.found.toString(2).split('1').length-1
      p.item('水域漫游','鱼类 '+water.species+'/9 · 水下珍藏 '+found+'/8 · 跳水 '+water.best+' 分',()=>h.open('waters'),'图鉴')
    }
    if(parkour)p.item('校园跑酷','最长 '+parkour.record+' 连招 · 最高 '+parkour.best+' 分',()=>h.open('stunts'),'动作')
    p.item('游艺与棋桌','累计玩了 '+rounds+' 局',()=>h.open('pastimes'),'前往')
  }
  function draw(p:Page){
    const data=summary(album.stat,log())
    const achieved=data.medals.filter(m=>m.current>=m.goal).length
    p.title('成就与相册','印章 '+data.locations+'/'+frames.length+' · 成就 '+achieved+'/'+data.medals.length+' · '+h.tickets+' 校园券')
    p.row(...tabs.map((title,i):[string,()=>void,boolean]=>[title,()=>switchPage(p,i),page===i]))
    if(!page)list(p)
    else if(page===1)photoMap(p)
    else if(page===2)rewards(p,data)
    else statistics(p,data)
  }
  h.app('album','成就与相册','摄影手账、校园取景、成就奖励与活动统计',draw)
  h.on('album:shutter',shutter)
  h.on('award',(_id:string,stars:number)=>{album.award(stars)})
  h.on('begin',()=>{spots.stop()})
  h.on('guide',(_p:unknown,label:string)=>{
    if(spots.selected!==undefined&&label!==frames[spots.selected][0])spots.stop()
  })
  h.on('venue:use',(id:string,key:string)=>{
    if(id!=='photo'||key!=='main')return
    page=detail=offset=0;confirm='';faves=false;h.open('album')
    return true
  })
  return {tick(){spots.tick()},frame(){spots.frame()},reset(){spots.reset()}}
}
