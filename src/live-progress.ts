import type {Campus,Module,Page} from './campus-api'
import {vec,clamp} from './math'
import {arcades,areas,assets,Book,licenses,ranks,thresholds,type Asset} from './progress-book'
import {Estate} from './progress-assets'
import {Collection,finds} from './progress-collection'
import {School} from './progress-drive'

const pages={
  overview:'成长手册',districts:'九区声望',assets:'我的资产',license:'驾驶执照',
  collection:'寻宝图鉴',titles:'称号与昵称',boards:'本机排行榜'
}
type Tab=keyof typeof pages
const positive=(n:number)=>Number.isFinite(n)&&n>0
const amount=(n:number)=>Number.isFinite(n)?Math.round(clamp(n,0,999999999)):0
const medals=['冠','亚','季']

export default function progress(h:Campus):Module{
  const book=new Book(h,finds.map(f=>f.id)),a=book.data
  const estate=new Estate(h,book),school=new School(h,book),collection=new Collection(h,book,estate)
  let tab:Tab='overview',board='',offset=0,selected='',label:HTMLElement|undefined
  const projected=vec()
  function open(t:Tab='overview',site?:Asset){
    tab=Object.hasOwn(pages,t)?t:'overview'
    estate.close()
    if(tab==='assets'&&site&&assets.includes(site))estate.show(site)
    board='';offset=0
    h.open('progress')
  }
  h.on('ready',()=>{book.seed();selected=book.title})
  h.on('action:save',()=>{if(a.assets.length)book.save()})
  h.on('progress:open',open)
  h.on('progress:profile',()=>book.profile())
  h.on('progress:district',()=>book.district())
  h.on('progress:unlock',(key:string)=>book.unlock(key))
  h.on('progress:discover',(key:string)=>book.discover(key))
  h.on('progress:board',(id:string)=>a.boards.find(b=>b.id===id)?.rows.map(r=>({...r}))??[])
  h.on('progress:award',(id:string,title:string,value:number,detail?:string)=>book.award(id,title,value,detail))
  h.on('award',(id:string,stars:number,_tickets:number,score:number)=>{
    if(typeof id!=='string'||!Number.isInteger(stars)||stars<1||stars>3)return
    const entry=h.call<{title:string}|undefined>('record',id)
    const license=licenses.find(k=>id==='progress:'+k)
    if(license&&!a.licenses.includes(license)){
      a.licenses.push(license)
      h.call('action:notice','通过驾驶考核',a.licenses.length===3?'已开放高阶车型收藏':'执照已存入成长手册')
    }
    if(id.startsWith('kitchen:'))estate.credit('shop',1)
    if(id==='explore:dive'||id==='explore:falls'||id==='races:relay')estate.credit('pier',2)
    const game=id.startsWith('pastimes:')?id.slice(9):''
    const title=entry?.title||(Object.hasOwn(arcades,game)?arcades[game]:'校园活动')
    book.award(id,title,amount(score)||stars*100,'★'.repeat(stars),15*stars,4*stars)
    const local=book.district()
    if(local.level>=2){
      const bonus=h.earn(local.level>=4?2:1)
      if(bonus)h.call('action:notice',local.name+' · 街坊奖励','声望加奖 '+bonus+' 券')
    }
  })
  h.on('action:bank',(points:number,chain:number,label:string)=>{
    if(positive(points)&&positive(chain))book.award('combo','动作连招',points,
      amount(chain)+' 连 · '+(typeof label==='string'?label:''),Math.min(25,amount(chain)*3),Math.min(5,amount(chain)))
  })
  h.on('ride:trick',(points:number,name:string,chain:number)=>{
    if(h.free&&positive(points)&&positive(chain))book.award('ride:trick','骑行与水上花式',points,
      amount(chain)+' 连 · '+(typeof name==='string'?name:''),5,1)
  })
  h.on('waters:jump',(score:number,height:number)=>{
    if(h.free&&positive(score)&&positive(height))book.award('waters:jump','跳水',score,
      '高度 '+height.toFixed(1)+' 米',5,1)
  })
  h.on('heat:escaped',(seconds:number,peak:number,isolated?:boolean)=>{
    if(isolated||!positive(seconds)||!positive(peak))return
    const stars=amount(peak),time=amount(seconds)
    book.award('escape','追逐纪录',stars*1000+Math.min(time,999),stars+' 星 · '+time+' 秒',stars*5,0)
  })
  h.on('heat:caught',(_:number,peak:number,isolated?:boolean)=>{
    if(isolated||!positive(peak))return
    book.reputation(-Math.min(10,amount(peak)*2));book.save()
  })
  h.on('event:win',(id:string)=>{if(typeof id==='string'&&id)book.discover('event:'+id)})
  h.on('world:smash',e=>{if(e&&Number.isFinite(e.power))book.damage(e.power,e.player===true,e.pos,e.kind)})
  h.on('waters:find',(name:string)=>{
    if(typeof name==='string'&&name&&book.discover('water:'+name))estate.credit('pier',1)
  })

  const switchTo=(p:Page,t:Tab)=>{
    tab=t;board='';offset=0
    estate.close();p.refresh(true)
  }
  function overview(p:Page){
    const district=book.district(),level=book.level
    const next=50*level*level-a.xp
    p.section(a.name+'　·　'+(selected||'未佩戴称号'))
    p.text('等级 '+level+'　经验 '+a.xp+'　距下一级 '+next+' 点。完成活动、连招和探索都能积累经验。')
    const item=(t:Tab,text:string,badge:string)=>p.item(pages[t],text,()=>switchTo(p,t),badge)
    item('districts','当前在'+district.name+' · '+ranks[district.level]+'。声望二级起可获得当地活动加奖。',district.points+' 点')
    const balance=a.bank.reduce((x,y)=>x+y,0)
    item('assets','管理私人车库、店铺、停车场和游船码头。',balance?'待收 '+balance+' 券':a.assets.length+' / 4')
    item('license','接取实车考核，解锁专属涂装与高阶车型收藏。',a.licenses.length+' / 3')
    item('collection','跟随地图线索，找齐屋顶、水下、山洞和店铺里的珍藏。',a.finds.length+' / '+finds.length)
    item('titles','修改本机昵称，佩戴已解锁的称号。',book.titles().filter(t=>t.got).length+' 个可用')
    item('boards','按项目查看十次最佳成绩，每次结算都保留当时的昵称。',a.boards.length+' 项')
    p.text('已记录 '+a.discoveries.length+' 次独立发现。成长、资产与成绩随本机存档保留。')
  }
  function districts(p:Page){
    p.section('当地活动加奖')
    p.text('完成一星、二星、三星活动分别加 4、8、12 点声望。二级起，当地活动多得 1 券，四级多得 2 券。')
    p.text('自由漫游时严重损坏公共设施或被巡查员拦下会失去当地声望，已经获得的涂装与称号会保留。')
    const current=book.region()
    for(const [i,name] of areas.entries()){
      const {level,points}=book.district(i)
      const hint=level<4?'再获 '+(thresholds[level+1]-points)+' 点升级':'已达最高级'
      p.item((i===current?'所在 · ':'')+name+'　'+ranks[level],points+' 点 · '+hint+'。点击定位地区入口。',()=>{
        if(!h.free||h.pending)return
        const spot=h.g.city.spots[i]
        h.call('guide',spot.pos,spot.name);h.resume()
      },level+' 级',!h.free||!!h.pending)
    }
  }
  function titles(p:Page){
    p.section('本机昵称 · '+a.name)
    p.text('最多 12 个字符。修改昵称只影响之后的新成绩，已有记录不会改名。')
    if(typeof document!=='undefined'){
      const field=document.createElement('input')
      field.type='text';field.value=a.name;field.maxLength=24;field.autocomplete='off'
      field.setAttribute('aria-label','本机昵称')
      field.style.cssText='box-sizing:border-box;width:100%;font:inherit;color:#113960;background:#f8fcff;border:2px solid #5fbff2;border-radius:9px;padding:10px'
      const save=()=>{
        if(!book.rename(field.value)){h.say('请先填写昵称。');return}
        p.refresh();h.say('已使用昵称「'+a.name+'」')
      }
      field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();save()}}
      p.node(field);p.button('保存昵称',save)
    }
    p.section('佩戴称号')
    p.text('在第三人称自由步行时显示于角色上方。再次点击可摘下。')
    for(const t of book.titles()){
      const equipped=t.name===selected
      p.item(t.name,t.need,()=>{
        if(!t.got)return
        a.title=equipped?'':t.id
        selected=book.title
        book.save();p.refresh()
      },equipped?'已佩戴':t.got?'佩戴':'未解锁',!t.got)
    }
  }
  function boards(p:Page){
    const chosen=a.boards.find(b=>b.id===board)
    if(chosen){
      p.section(chosen.title+' · 本机前十')
      p.button('返回项目列表',()=>{board='';p.refresh(true)})
      for(const [i,r] of chosen.rows.entries()){
        const day=r.when?new Date(r.when).toLocaleDateString('zh-CN'):'旧档'
        p.text((medals[i]?medals[i]+'军':'第 '+(i+1)+' 名')+'　'+r.name+'　'+r.value+' 分\n'+day+(r.detail?' · '+r.detail:''))
      }
      return
    }
    p.section('本机排行榜 · '+a.boards.length+' 项')
    p.text('同一人可以多次上榜。每项按分数从高到低排列，同分时先达成的排在前面。')
    p.row(['修改昵称',()=>switchTo(p,'titles')],['校园活动纪录',()=>h.open('records')])
    if(!a.boards.length){p.text('完成一次校园挑战或连招后，这里就有成绩了。');return}
    const size=8
    for(const b of a.boards.slice(offset,offset+size)){
      const first=b.rows[0]
      p.item(b.title,first.name+'　'+first.value+' 分',()=>{board=b.id;p.refresh(true)},b.rows.length+' 条')
    }
    if(a.boards.length>size)p.row(['上一页',()=>{offset-=size;p.refresh(true)},false,!offset],
      ['下一页',()=>{offset+=size;p.refresh(true)},false,offset+size>=a.boards.length])
  }
  function page(p:Page){
    p.title(pages[tab],tab==='overview'?'校园生涯 · 仅保存在本机':undefined)
    if(tab!=='overview')p.button('回到成长手册',()=>switchTo(p,'overview'))
    switch(tab){
      case 'overview':overview(p);break
      case 'districts':districts(p);break
      case 'assets':estate.page(p);break
      case 'license':school.page(p);break
      case 'collection':collection.page(p);break
      case 'titles':titles(p);break
      case 'boards':boards(p)
    }
  }
  h.app('progress','成长手册','地区声望、资产、驾照、寻宝图鉴和本机排行',page)
  // Only opt-in titles allocate a tag. Hidden HUD and camera modes keep
  // their uncluttered view, including photo and first-person play.
  function frame(){
    if(typeof document==='undefined')return
    const g=h.g
    let show=!!selected&&h.free&&!h.pending&&h.playable&&!g.active&&!g.lens.firstPerson&&!g.lens.photo&&
      !g.hud.isHidden&&g.walker.grounded&&!g.combat.busy&&!g.combat.guard&&!h.call('action:fly')
    if(show){
      const c=g.studio.camera
      c.updateMatrixWorld()
      projected.copy(g.actor.root.position).y+=2.12
      projected.project(c)
      show=absInFrame(projected.x)&&absInFrame(projected.y)&&Math.abs(projected.z)<1
    }
    if(!show){if(label)label.hidden=true;return}
    if(!label){
      label=document.createElement('div')
      label.style.cssText='position:fixed;z-index:4;left:0;top:0;white-space:nowrap;pointer-events:none;background:#103969d9;border:1px solid #98e2ff;border-radius:11px;font:700 12px/20px system-ui;color:#fff;padding:0 10px'
      document.body.append(label)
    }
    label.hidden=false
    const text=selected+' · '+a.name
    if(label.textContent!==text)label.textContent=text
    label.style.transform='translate('+Math.round(innerWidth*(.5+projected.x*.5))+'px,'+
      Math.round(innerHeight*(.5-projected.y*.5))+'px) translate(-50%,-100%)'
  }
  return {
    tick(dt,t){school.tick(dt);estate.tick(dt);collection.tick(dt,t)},
    after(dt){school.after(dt)},
    frame,
    leave(){collection.leave();if(label)label.hidden=true},
    reset(){collection.reset();estate.reset();if(label)label.hidden=true}
  }
}
const absInFrame=(v:number)=>Math.abs(v)<.92
