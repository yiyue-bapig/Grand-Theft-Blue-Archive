import type {Page} from './campus-api'
import type {CampusCore} from './campus-core'
import {clockTime} from './hud'
import {icon} from './sandbox-art'
import './phone.css'

type App={id:string,title:string,desc:string,draw:(p:Page)=>void}
type Choice=[string,()=>void,boolean?,boolean?]
type View={id:string,top:number}
const activities=['trial','careers','events','races','challenge','sports','explore']
const glyphs:Record<string,string>={
  rush:'surge',incidents:'pin',progress:'star',chaos:'sandbox',flight:'wind',disaster:'moon',adrenaline:'flag',
  jobs:'flag',trial:'flag',careers:'book',events:'pin',races:'sedan',challenge:'sandbox',sports:'star',explore:'map',
  friends:'connect',objects:'sandbox',workshop:'mini',bikes:'cycle',festival:'moon',waters:'boat',stunts:'surge',
  wardrobe:'leaf',home:'home',kitchen:'sun',pastimes:'star',album:'photo',radio:'wind',sandbox:'tune',
  editor:'repair',archive:'save',records:'book',travel:'map',venues:'pin',help:'keys',news:'book'
}
function el<K extends keyof HTMLElementTagNameMap>(tag:K,css='',text=''){
  const node=document.createElement(tag)
  if(css)node.className=css
  if(text)node.textContent=text
  return node
}
// The only markup path is the game's fixed icon atlas. Even names read
// from a friend's course or a local save always use textContent.
function glyph(id:string){
  const b=el('i','cp-icon')
  b.innerHTML=icon(glyphs[id]||id)
  return b
}
function btn(label:string,perform:()=>void,selected?:boolean,disabled=false){
  const b=el('button','cp-btn',label)
  b.type='button';b.onclick=perform
  if(selected!==undefined)b.setAttribute('aria-pressed',String(!!selected))
  b.disabled=!!disabled
  return b
}
class Screen implements Page{
  constructor(private body:HTMLElement,private render:(top?:boolean)=>void){}
  title=(text:string,description?:string)=>{
    this.body.append(el('h2','cp-title',text))
    if(description)this.text(description)
  }
  section=(text:string)=>this.body.append(el('h3','cp-section',text))
  text=(text:string)=>this.body.append(el('p','cp-text',text))
  item=(title:string,description:string,action:()=>void,badge?:string,disabled?:boolean)=>{
    const b=btn('',action,undefined,disabled)
    b.className='cp-item'
    const t=el('span','cp-item-info')
    t.append(el('b','',title))
    if(description)t.append(el('small','',description))
    b.append(t)
    if(badge)b.append(el('strong','',badge))
    b.append(glyph('arrow'))
    this.body.append(b)
  }
  button=(...args:Choice)=>this.body.append(btn(...args))
  row=(...buttons:Choice[])=>{
    const r=el('div','cp-row')
    for(const args of buttons)r.append(btn(...args))
    this.body.append(r)
  }
  range=(name:string,value:number,min:number,max:number,step:number,apply:(n:number)=>void)=>{
    const r=el('label','cp-slider'),i=el('input'),v=el('output')
    i.type='range';i.min=String(min);i.max=String(max);i.step=String(step);i.value=String(value)
    v.textContent=i.value;i.oninput=()=>{v.textContent=i.value;apply(Number(i.value))}
    r.append(el('span','',name),i,v)
    this.body.append(r)
  }
  node=(e:HTMLElement)=>this.body.append(e)
  refresh=(top=false)=>this.render(top)
}

export class Phone{
  private apps=new Map<string,App>()
  private layer=el('div','campus-phone')
  private body=el('article','cp-body')
  private name=el('b','cp-page')
  private balance=el('span','cp-balance')
  private zone=el('span','cp-zone')
  private clock=el('time')
  private stack:View[]=[]
  private current?:View
  private page=new Screen(this.body,top=>this.refresh(top))
  private toast=el('div','cp-toast')
  private timer=0
  private closing=false
  private lastFocus?:HTMLElement
  private drawVersion=0
  constructor(private h:CampusCore){
    const card=el('div','cp-card')
    card.setAttribute('role','dialog');card.setAttribute('aria-modal','true')
    this.name.id='app-title';card.setAttribute('aria-labelledby',this.name.id)
    const top=el('header','cp-bar'),bottom=el('footer','cp-nav')
    const back=btn('',()=>this.back()),close=btn('',()=>h.resume())
    back.className=close.className='cp-action'
    back.append(glyph('back'));close.append(glyph('close'))
    back.ariaLabel='返回上一页';close.ariaLabel='回到游戏'
    top.append(back,this.name,this.clock,this.balance,close)
    const dock=[['main','首页','home'],['jobs','活动','flag'],['travel','地图','map'],['editor','建造','repair'],['archive','存档','save']]
    for(const [id,title,art] of dock){
      const b=btn(title,()=>id==='travel'?this.h.g.mode('map'):this.open(id,true))
      b.dataset.app=id;b.className='cp-action';b.prepend(glyph(art))
      bottom.append(b)
    }
    this.body.tabIndex=-1
    this.toast.setAttribute('role','status')
    this.toast.hidden=true
    card.append(top,this.body,bottom,this.toast)
    this.layer.hidden=true
    this.layer.append(card)
    this.layer.addEventListener('click',e=>{if(e.target===this.layer)this.h.resume()})
    this.layer.addEventListener('keydown',e=>{
      if(e.key!=='Tab')return
      const items=Array.from(card.querySelectorAll<HTMLElement>('button:enabled,input:enabled,select:enabled,textarea:enabled,[tabindex="0"]')).filter(b=>b.getClientRects().length)
      if(!items.length)return
      const a=items[0],z=items[items.length-1],n=document.activeElement
      if(e.shiftKey&&n===a||!e.shiftKey&&n===z){
        e.preventDefault();(e.shiftKey?z:a).focus()
      }
    })
    document.body.append(this.layer)
    this.add('main','校园手机','',p=>this.home(p))
    this.add('jobs','活动与委托','职业、比赛、实景挑战与街头见闻',p=>this.jobs(p))
    this.add('records','活动纪录','最高分、星级和完成次数',p=>this.records(p))
    this.add('help','操作手册','快速上手、常用按键与自由玩法',p=>this.help(p))
  }
  get id(){return this.current?.id??''}
  updateBalance(){
    if(this.current)this.balance.textContent=this.h.unlimited?'校园券 ∞':this.h.tickets+' 券'
  }
  notify(text:string,ms:number){
    this.toast.hidden=false
    this.toast.textContent=text
    clearTimeout(this.timer)
    this.timer=window.setTimeout(()=>this.toast.hidden=true,ms)
  }
  add(id:string,title:string,desc:string,draw:App['draw']){
    if(this.apps.has(id))throw new Error('校园应用重复注册 '+id)
    this.apps.set(id,{id,title,desc,draw})
  }
  open(id:string,replace=false){
    if(!this.apps.has(id)){this.h.say('当前没有这项活动');return}
    if(this.h.g.input.panel!=='phone'){
      this.lastFocus=document.activeElement instanceof HTMLElement?document.activeElement:undefined
      this.h.g.mode('phone')
      this.layer.hidden=false
      this.stack.length=0
    }
    if(this.current){
      if(this.current.id===id){this.refresh();return}
      this.current.top=this.body.scrollTop
      if(replace||id==='main')this.stack.length=0
      else{
        const old=this.stack.findIndex(a=>a.id===id)
        if(old>=0)this.stack.length=old
        else this.stack.push(this.current)
      }
      this.leave()
    }
    this.current={id,top:0}
    this.draw(true)
  }
  back(){
    if(!this.current)return
    const view=this.stack.pop()
    if(!view){this.h.resume();return}
    this.leave()
    this.current=view;this.draw(true)
  }
  private leave(){
    if(!this.current||this.closing)return
    this.closing=true
    try{this.h.call('page:leave',this.id)}finally{this.closing=false}
  }
  close(){
    this.leave()
    clearTimeout(this.timer);this.toast.hidden=true
    this.layer.hidden=true
    this.current=undefined;this.stack.length=0
    this.body.replaceChildren()
    if(this.lastFocus?.isConnected)this.lastFocus.focus({preventScroll:true})
    this.lastFocus=undefined
  }
  refresh(top=false){
    if(!this.current||this.closing)return
    this.current.top=top?0:this.body.scrollTop
    this.leave();this.draw(false)
  }
  private draw(navigated:boolean){
    const current=this.current
    if(!current)return
    const app=this.apps.get(current.id)!
    const old=document.activeElement,focus=!navigated&&old&&this.body.contains(old)?Array.from(this.body.querySelectorAll('button')).indexOf(old as HTMLButtonElement):-1
    this.name.textContent=app.title
    this.clock.textContent=clockTime(this.h.g.studio.hour)
    this.updateBalance()
    this.layer.dataset.page=current.id
    for(const b of this.layer.querySelectorAll<HTMLElement>('[data-app]'))b.setAttribute('aria-pressed',String(current.id===b.dataset.app))
    this.body.replaceChildren()
    const version=++this.drawVersion
    app.draw(this.page)
    if(version!==this.drawVersion||current!==this.current)return
    this.body.scrollTop=current.top
    const focusEl=focus<0?null:this.body.querySelectorAll('button')[focus]
    if(focusEl&&!focusEl.disabled)focusEl.focus({preventScroll:true})
    else if(navigated)this.body.focus({preventScroll:true})
    this.h.call('page:enter',app.id)
  }
  private appCards(p:Page,keys:string[]){
    const grid=el('div','cp-apps')
    for(const id of keys){
      const app=this.apps.get(id)
      if(!app)continue
      const b=btn('',()=>this.open(id))
      b.title=app.desc;b.className='cp-tile';b.dataset.open=id
      b.append(glyph(id),el('b','',app.title))
      grid.append(b)
    }
    if(grid.children.length)p.node(grid)
  }
  private home(p:Page){
    const h=this.h
    const hero=el('div','cp-cover')
    this.zone.textContent=h.zone
    hero.append(el('small','','GTA：山海经　·　生命 '+Math.ceil(h.g.combat.hp)+'/100'),this.zone,glyph('connect'))
    const key=(c:string)=>h.g.input.label('Key'+c)
    hero.append(el('b','',key('J')+' 活动　·　'+key('K')+' 建造　·　'+key('N')+' 收起手机'))
    p.node(hero)
    if(h.pending)p.item(h.pending.title,'自行前往金色光圈，或在任务栏取消接取',()=>this.open('jobs'),'待到场')
    else if(h.task)p.item(h.task.title,'继续、重试或结束当前活动',()=>this.open('jobs'),'进行中')
    else if(h.g.jobs.run)p.item(h.g.jobs.run.course.name,'前往路线任务页',()=>h.g.mode('menu','jobs'),'进行中')
    else{
      const n=h.call('event:list')?.length??0
      p.item('活动与委托',n?'身边正有 '+n+' 桩街头见闻，随时参加':'接一份自由委托，或找同学比一场',()=>this.open('jobs'),'查看')
    }
    p.section('极限行动')
    this.appCards(p,['rush','incidents','chaos','flight','adrenaline','disaster','progress','workshop'])
    p.section('校园生活')
    this.appCards(p,['friends','objects','wardrobe','home','kitchen','pastimes','festival','album'])
    p.section('出行与探索')
    this.appCards(p,['trial','bikes','waters','stunts','radio','sandbox','editor','help'])
    p.section('我的学院')
    this.appCards(p,['news','venues','records','archive',...Array.from(this.apps.keys()).filter(k=>!Object.hasOwn(glyphs,k)&&k!=='main')])
    p.row(['画面与声音',()=>h.g.mode('menu','tuning')],['键位设置',()=>h.g.mode('menu','keys')],['拍照',()=>h.g.mode('photo')])
  }
  private jobs(p:Page){
    const h=this.h,t=h.task,a=h.call('task:history')
    if(h.pending){
      const q=h.pending
      const dist=Math.round(Math.hypot(h.pos.x-q.at[0],h.pos.z-q.at[2]))
      p.title(q.title,'已接取　·　'+(q.room?q.room.tag+'　·　':'')+dist+' 米　·　进入金色光圈后开始')
      p.row(['继续前往',()=>{h.mission.navigate();h.resume()},true],['查看地图',()=>h.g.mode('map')],['取消接取',()=>{
        if(h.pending===q){h.cancel();p.refresh(true);h.say('已取消接取，起点已移除')}
      }])
      const key=q.id.split(':')[0]
      if(this.apps.has(key))p.button('查看活动详情',()=>this.open(key))
      p.text('随时可以换乘或途中停留，抵达前不计时。要换一项活动，请先取消接取。')
    }else if(t){
      p.title(t.title,'活动进行中，打开手机时仍会计时')
      p.row(['继续活动',()=>h.resume(),true],['重新开始',()=>h.call('task:retry'),false,!t.retry],['结束活动',()=>{h.cancel();p.refresh();h.say('已结束活动')}])
      const k=t.id.split(':')[0],app=this.apps.get(k)
      if(app)p.item(app.title,'查看活动规则和本次安排',()=>this.open(k),'详情')
    }else if(h.g.jobs.run)p.item(h.g.jobs.run.course.name,'在任务页继续、重试或放弃',()=>h.g.mode('menu','jobs'),'进行中')
    else if(a){
      p.title(a.title,'★'.repeat(a.stars)+'☆'.repeat(3-a.stars)+'　'+a.summary+'　+'+a.amount+' 券')
      if(a.retry)p.button('再来一次',()=>h.call('task:retry'),true,!h.free)
      if(a.stars&&h.free)h.call('trial:next',p)
    }else p.title('今天想玩什么','接取后自行前往起点，进入金色光圈自动开始。按任务栏里的「取消接取」可以撤销。')
    p.section('极限行动')
    this.appCards(p,['rush','incidents','chaos','progress'])
    const chase=h.call<{peak:number,seconds:number}|undefined>('action:caught')
    if(chase&&!h.pending&&h.free)p.button('再挑战 '+chase.peak+' 星追逐　·　上次 '+Math.floor(chase.seconds)+' 秒',()=>h.call('action:again'),true)
    p.section('自由活动')
    for(const key of activities){
      const app=this.apps.get(key)
      if(!app)continue
      p.item(app.title,app.desc,()=>this.open(key),key==='events'?(h.call('event:list')?.length??0)+' 件':'进入')
    }
    p.section('路线与场馆')
    p.item('路线任务与地点活动','查看原有路线、竞速、派送与场馆小游戏',()=>h.g.mode('menu','jobs'),'任务板')
    this.appCards(p,['venues','festival','waters','kitchen','pastimes','editor','records'])
  }
  private records(p:Page){
    const rows=Object.values(this.h.call<Record<string,{count:number,stars:number,title:string,score:number}>>('records'))
    p.title('活动纪录',rows.length+' 项已完成　·　累计 '+rows.reduce((n,r)=>n+r.count,0)+' 次')
    if(!rows.length)p.item('还没有成绩','任选一项活动，完成后会自动存到本机。',()=>this.open('jobs'),'去看看')
    for(const row of rows.reverse())p.text('★'.repeat(row.stars)+'☆'.repeat(3-row.stars)+'　'+row.title+'　·　'+row.count+' 次　·　最高 '+Math.round(row.score))
    p.row(['路线纪录',()=>this.h.g.mode('menu','jobs')],['成就手账',()=>this.open('album')])
  }
  private help(p:Page){
    const h=this.h,k=(c:string)=>h.g.input.label('Key'+c)
    p.title('第一次来山海经','校内自由漫游。活动可随时参加，玩法不需要按顺序解锁。')
    p.section('极限行动')
    p.item('第一场推荐 · 极限破坏赛','按 '+k('J')+' 打开极限挑战，接取后亲自进入金色光圈。三段目标都要击破，结束后可在这里重试。',()=>this.open('rush'),'选挑战')
    p.item('随时开一场追逐','从一至五星自由选择。连续漂移、擦肩、飞跃可以累积连招。和平模式下暂停街头追逐。',()=>this.open('adrenaline'),'去挑战')
    p.item('试试特别规则','低重力、时间凝滞或车辆雨可以叠加。参加正式活动时会暂停，结束后自动恢复。',()=>this.open('chaos'),'去体验')
    p.text(h.g.input.label('Digit3')+' 主动摔倒或行驶中跳车　·　'+k('Z')+' 提早起身。在空中漫游里可呼叫直升机，选择停机坪。')
    p.section('校园生活')
    p.item('空手探索','在西市搬起纸箱，叠起来翻上屋顶。沿岸试试跳水、捞珍藏和钓鱼。',()=>this.open('explore'),'去探索')
    p.item('带同学兜风','长按 '+k('Q')+' 邀请同学，选择有空位的车，去茶园约赛或一起看灯会。',()=>this.open('friends'),'找同学')
    p.item('自建一条赛道','按 '+k('K')+' 布置斜坡、路标和终点，试跑后分享图纸与自己的路线。',()=>this.open('editor'),'去建造')
    p.section('走近互动')
    p.text(k('E')+' 互动或拿放　·　'+k('F')+' 上下车　·　'+k('Q')+' 轻按问候，长按社交')
    p.text(k('X')+' 装货或使用物件　·　'+k('Z')+' 自由动作　·　'+k('O')+' 潜水、跳水或收竿')
    p.text(k('Y')+' 载具特殊动作　·　'+h.g.input.label('ShiftLeft')+' 加速　·　'+k('B')+' 切换第一人称')
    p.text('按 '+k('M')+' 可查室内地点与设置导航。'+k('P')+' 摄影，'+k('T')+' 换时段。长按 '+k('R')+' 脱困。')
    p.row(['查看全部按键',()=>h.g.mode('menu','keys')],['回到游戏',()=>h.resume(),true])
  }
}
