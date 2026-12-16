import type {Vector3} from 'three'
import type {Campus,Goal,Module,Page} from './campus-api'
import type {Pedestrian} from './streetlife'
import type {Piece} from './prop-world'
import type {Greeting} from './people-company'
import {canSee} from './streetlife-scuffle'
import {PI,sin,cos,vec} from './math'
import {Outing,point} from './people-travel'
import {Neighbours} from './people-street'
import {MeetingPlace} from './people-meet'
import {nick,Notebook,trait} from './people-notes'

type Tab='near'|'friends'|'book'|'person'|'gift'|'ride'|'news'
type Choice=[string,()=>void,boolean?]
type Notice={name:string,at:Vector3,id:string,left:number}
const reveal=(p:Pedestrian)=>({name:nick(p),serial:p.serial,pos:p.pos,look:p.figure.look})
const presents=['orange','pear','drink','blossom','basketball','volleyball','football','umbrella','bun','haw']

// Native buttons preserve focus order, screen-reader names and keyboard
// activation inside the notebook. Keep the same actions on narrow screens.
function wheel(page:Page,options:Choice[]){
  const ring=document.createElement('div'),style=document.createElement('style')
  ring.className='friend-ring'
  ring.setAttribute('role','group')
  ring.setAttribute('aria-label','社交轮盘')
  style.textContent=`
    .friend-ring{width:min(100%,368px);margin:4px auto 8px;position:relative;aspect-ratio:1.32;isolation:isolate}
    .friend-ring:before,.friend-ring:after{content:"";position:absolute;inset:8% 14%;border-radius:50%;z-index:-1}
    .friend-ring:before{background:linear-gradient(145deg,#ecf8ff,#c8eafe);border:2px solid #8acdf9;box-shadow:inset 0 0 0 7px #ffffff90}
    .friend-ring:after{inset:23% 27%;border:1.5px dashed #84bde7}
    .friend-ring button.fr-opt{box-sizing:border-box;position:absolute;transform:translate(-50%,-50%);width:25%;height:18%;min-height:30px;min-width:0;padding:0 2px;margin:0;background:#faffff;border:1px solid #99ceef;border-radius:16px;color:#154779;font-family:inherit;font-size:clamp(12px,1.2vw,14px);font-weight:700;line-height:1.3;white-space:nowrap;cursor:pointer;box-shadow:0 3px 0 #9acadf}
    .friend-ring button.fr-center{height:30%;width:27%;border-radius:50%;background:#147ad1;color:white;border:3px solid white;box-shadow:0 3px 9px #207bc84d}
    .friend-ring button.fr-opt:disabled{opacity:.56;cursor:default}
    .friend-ring button.fr-opt:is(:hover,:focus-visible):enabled{background:#105eaf;color:white;outline:3px solid #84d9ff;outline-offset:2px}
  `
  ring.append(style)
  const buttons:HTMLButtonElement[]=[]
  for(let i=0;i<options.length;i++){
    const [name,act,off]=options[i],b=document.createElement('button'),a=(i-1)*PI/4
    b.className='fr-opt'+(i?'':' fr-center')
    b.type='button'
    b.style.left=50+(i?36.3*sin(a):0)+'%'
    b.style.top=50-(i?39.6*cos(a):0)+'%'
    b.textContent=name;b.disabled=!!off
    b.onclick=act
    b.onkeydown=e=>{
      const dir=e.key==='ArrowRight'||e.key==='ArrowDown'?1:e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:0
      if(!dir)return
      e.preventDefault();e.stopPropagation()
      for(let step=1;step<=buttons.length;step++){
        const next=buttons[(i+step*dir+buttons.length)%buttons.length]
        if(!next.disabled){next.focus();break}
      }
    }
    buttons.push(b)
    ring.append(b)
  }
  page.node(ring)
}

export default function(h:Campus):Module{
  const g=h.g,w=g.walker,life=g.life,book=new Notebook(h),party=new Outing(h)
  const world=new Neighbours(h,party,book),meet=new MeetingPlace(h,party,book)
  h.on('flight:party',()=>party)
  h.on('venue:cross',(from,to,door)=>{
    world.endPass()
    meet.clear()
    party.cross(from,to,door)
  })
  let tracking:Pedestrian|undefined,nextGuide=0
  const previous=vec()
  let selected:Pedestrian|undefined,tab:Tab='near',press=-1,dance=0
  const distance=(p:Pedestrian)=>Math.round(p.pos.distanceTo(h.pos))
  const following=(p:Pedestrian)=>party.friends.find(m=>m.p===p)
  const present=(p:Pedestrian)=>p.scheduled(life.day,life.density)
  const close=(p:Pedestrian)=>!!following(p)?.aboard||present(p)&&canSee(g.city.space,h.pos,p.pos,8)
  const key=()=>g.input.label('KeyQ')
  function nearby(radius=12,at:Goal=h.pos,all=false){
    const origin=point(at)
    return (all?life.residents:life.visiblePeople).filter(p=>!p.guest&&!p.leaving&&present(p)&&
      p.pos.distanceToSquared(origin)<=radius*radius&&(all||canSee(g.city.space,origin,p.pos,radius)))
      .sort((a,b)=>a.pos.distanceToSquared(origin)-b.pos.distanceToSquared(origin))
  }
  function nearest(radius=8){
    const group=nearby(radius)
    return group.find(p=>{
      const x=p.pos.x-w.pos.x,z=p.pos.z-w.pos.z
      return x*x+z*z<2.4**2||x*sin(w.yaw)+z*cos(w.yaw)>-.15
    })??group[0]
  }
  h.on('friend:nearest',(radius?:number)=>{const p=nearest(radius);return p?reveal(p):undefined})
  h.on('friend:nearby',(radius?:number,at?:Goal,all?:boolean)=>nearby(radius,at,all).map(reveal))
  h.on('friend:find',(id:number)=>{const p=book.find(id);return p&&present(p)?reveal(p):undefined})
  h.on('friend:react',(at:Goal,kind:Greeting='cheer',radius=9)=>{
    const origin=point(at),actors=nearby(radius,origin)
    let count=0
    for(const p of actors){
      if(p.engaged||p.fleeing||p.onDuty||p.gesture?.kind==='five'||p.gesture?.kind==='portrait')continue
      p.express(kind,(kind==='dance'?4:2.13)+(p.serial%5)*.15,origin)
      if(++count===12)break
    }
    return count
  })
  h.on('friend:thanks',(id:number,action='归还失物')=>{
    const p=book.find(id)
    if(!p)return false
    p.express('wave',1.42,w.pos)
    book.mark(p,action,8)
    return true
  })
  h.on('friend:invite',(id?:number)=>invite(id===undefined?nearest():book.find(id)))
  function invite(p?:Pedestrian,call=false){
    if(!p){h.say('附近没有可邀请的同学');return false}
    if(following(p))return true
    if(party.friends.length>=3){h.say('已经有三位同伴了，先和一位道别吧');return false}
    if(!p.readyForWalk||!present(p)){
      h.say(p.onDuty?'我还在忙，先聊一会儿吧。':!present(p)?'这位同学暂时不在校':'先等等，等对方平静后再邀请')
      return false
    }
    if(!call&&!close(p)){h.say('靠近同学后再邀请吧');return false}
    const m=party.add(p,'friend')
    if(call&&!close(p)&&!party.regroup(m)){
      party.remove(m);h.say('附近没有安全落脚点，换个开阔的地方吧');return false
    }
    p.express('wave',1.25,w.pos)
    p.memory.friendly=35
    book.mark(p,'同行',5,'',35)
    h.cue('npcWave',p.pos,.75)
    h.call('friend:joined',reveal(p))
    return true
  }
  function part(p:Pedestrian){
    const m=following(p)
    if(!m)return
    if(world.playing)world.endPass()
    party.remove(m)
    p.express('wave',1.38,w.pos)
    h.call('friend:left',reveal(p))
  }
  function resume(){
    tab='near';selected=undefined
    h.resume()
  }
  function guide(p:Pedestrian){
    tracking=p
    previous.copy(p.pos)
    nextGuide=1.2
    h.call('guide',p.pos,nick(p))
  }
  function followGuide(dt:number){
    if(!tracking||(nextGuide-=dt)>0)return
    nextGuide=1.2
    const p=tracking,name=nick(p)
    if(!h.free||g.map.guide.goal?.name!==name){tracking=undefined;return}
    if(!present(p)||following(p)){
      h.call('guide:clear',name)
      tracking=undefined
      if(!present(p))h.say(name+' 暂时离校了')
      return
    }
    // Guide caches a coordinate, but the person can still be walking.
    // Re-plan only after meaningful movement or during the last few metres.
    if(previous.distanceToSquared(p.pos)>(distance(p)<12?1.8**2:5**2))guide(p)
  }
  function show(page:Page,next:Tab,p?:Pedestrian){
    if(p)selected=p
    tab=next;page.refresh(true)
  }
  function wave(){
    if(g.active||g.transferring||g.combat.busy||!w.greet())return
    life.wave(w.pos,w.yaw,(p,text)=>book.greeting(p,text))
  }
  function together(p:Pedestrian){
    const leaving=!!following(p)
    if(leaving)part(p)
    else if(!invite(p))return
    resume()
    h.say(nick(p)+(leaving?' 挥手道别':' 加入同行')+'　'+party.friends.length+'/3')
  }
  function reconcile(p:Pedestrian){
    if(!close(p)||p.down){h.say('等对方站稳，在身边再道歉吧');return}
    const tense=!!(p.engaged||p.memory.wary||p.memory.alarm||p.fleeing)
    if(tense)p.clearScene(true)
    p.memory.wary=p.memory.alarm=p.memory.concern=p.memory.watch=0
    p.memory.greet(.13)
    p.express('bow',1.32,w.pos)
    book.mark(p,'道歉',tense?3:0)
    resume()
    h.say(nick(p)+'　'+(tense?'没关系，我们和好吧。':'没事呀，不用担心。'))
  }
  function gift(p:Pedestrian,o?:Piece,share=false){
    if(!h.free||!close(p)||p.engaged||p.fleeing||p.memory.wary){h.say('请在空闲时靠近同学再送礼');return}
    const remaining=book.remaining(p,share?'分享':'赠礼')
    if(remaining){h.say('已收到啦，过 '+remaining+' 秒再来吧');return}
    if(o){
      if(o!==h.call('object:held')||!presents.includes(o.kind)||!h.call('object:remove',o)){
        h.say('手里的物品已经变了，请重新选择')
        return
      }
    }else if(!h.pay(share?1:2)){h.say('校园券不够了');return}
    const name=o?.form.label??(share?'点心':'桂花糕')
    const liked=trait(p)[1]===name
    const group=share?[p,...party.friends.map(m=>m.p).filter(q=>q!==p&&close(q))]:[p]
    for(const q of group){
      book.mark(q,share?'分享':'赠礼',share?3:liked?10:6,share?'':name)
      q.memory.friendly=37
      const eating=share||!o||o.kind==='bun'
      q.express(eating?'snack':'cheer',eating?4.8:1.59,w.pos)
    }
    resume()
    h.cue('npcChat',p.pos,.8)
    h.say(share?'和 '+group.length+' 位同学分享了点心':nick(p)+'　'+(liked?'是我最喜欢的'+name+'！':'谢谢你的'+name+'！'))
  }
  function social(page:Page,p:Pedestrian){
    const m=following(p),near=close(p),free=h.free,calm=!p.engaged&&!p.fleeing&&!p.memory.wary
    const canAct=near&&calm&&free&&!g.active&&!p.company?.fixed&&p.readyForWalk&&p.mobile
    const record=book.read(p)
    page.title(nick(p),book.line(p)+' · '+(m?.aboard?'已乘车':present(p)?distance(p)+' 米':'暂时离校'))
    page.row(['附近',()=>show(page,'near')],['同行 '+party.friends.length+'/3',()=>show(page,'friends')],['通讯录',()=>show(page,'book')])
    if(p.racing)page.text('正在参加茶园比赛，赛后再见吧。')
    else if(!near&&!m){
      page.text(present(p)?'她现在离这里有点远。可以导航过去，熟悉后也能打电话约她过来。':'等同学回校再联系吧。')
      page.row(['导航去找她',()=>{guide(p);resume()},false,!present(p)||!h.free],
        ['约到身边',()=>{if(invite(p,true))resume()},false,!free||!present(p)||p.onDuty||(record?.bond??0)<12])
    }else{
      wheel(page,[
        [m?'道别':'邀请同行',()=>together(p),!m&&(!calm||p.onDuty||party.friends.length>=3)],
        ['合影',()=>{world.endPass();meet.begin('photo',p)},!canAct],
        ['去兜风',()=>show(page,'ride'),!free||!calm||p.onDuty],
        ['约比赛',()=>h.call('races:invite',reveal(p)),!free||!calm||p.onDuty],
        ['赠礼',()=>show(page,'gift'),!free||!calm||!near],
        ['道歉',()=>reconcile(p),!near||p.down],
        ['分享',()=>gift(p,undefined,true),!free||!calm||!near],
        ['问活动',()=>{book.mark(p,'聊天',1);show(page,'news')}],
        ['击掌',()=>{world.endPass();meet.begin('five',p)},!canAct]
      ])
      if(p.onDuty)page.text('正在忙，可以聊聊天、赠礼或分享点心。')
      else if(!calm)page.text('对方有些紧张，等一会儿，或试着道歉。')
      else if(!p.mobile)page.text('先邀请同行，等同学站起来就能合影或击掌。')
      else if(!free)page.text('结束当前活动后可一起出游。')
      else page.text('喜欢'+trait(p)[1]+' · 分享点心需 1 张校园券')
      if(m)page.row([world.playing?'结束传球':'一起传球',()=>ball(p),false,!canAct&&!world.playing],
        ['跳支舞',()=>danceWith(p),false,!canAct])
    }
    if(record)page.text('上次在'+record.zone+' · '+record.last+'　同行 '+record.visits+' 次　合影 '+record.photos+' 张')
  }
  function danceWith(p:Pedestrian){
    if(!w.greet('dance')){h.say('在平地站好再开始吧');return}
    world.endPass()
    p.express('dance',3.56,w.pos)
    dance=3.6;party.dancing=true
    book.mark(p,'跳舞',3)
    resume()
  }
  function ball(p:Pedestrian){
    if(world.playing){world.endPass();resume();return}
    const m=following(p)
    if(m&&world.play(m))resume()
    else h.say('到开阔平地再开始，或先摆一颗球')
  }
  function news(page:Page,p:Pedestrian){
    const nearby=h.call<Notice[]>('event:list')??[]
    nearby.sort((a,b)=>h.pos.distanceToSquared(a.at)-h.pos.distanceToSquared(b.at))
    page.title(nick(p)+'的推荐',trait(p)[3])
    if(nearby.length){
      page.section('正在发生')
      for(const n of nearby){
        page.item(n.name,Math.round(h.pos.distanceTo(n.at))+' 米 · 还剩 '+Math.ceil(n.left)+' 秒',
          ()=>{h.call('guide',n.at,n.name);resume()},'带路',!h.free)
      }
    }
    page.row(['街头见闻',()=>h.open('events')],['实景挑战',()=>h.open('challenge')],['节庆天气',()=>h.open('festival')])
    page.button('回到轮盘',()=>show(page,'person'))
  }
  function rides(page:Page,p:Pedestrian){
    page.title('和'+nick(p)+'去兜风','同行者会自动入座。满座时，其余同学在下车后集合。')
    const call=(kind?:'mini'|'sedan'|'boat')=>{
      if(!invite(p))return
      resume()
      if(kind&&!h.summon(kind,true))h.say('这里没有空位，可以换个地方再叫车')
    }
    page.item('一起乘坐现有载具',g.active?'当前还有 '+h.call<number>('friend:seats')+' 个空位':'走到车边，上车后自动入座',()=>call(),'邀请')
    page.item('叫一辆小车','可坐 1 位同学',()=>call('mini'),'出发')
    page.item('叫一辆轿车','可坐 3 位同学',()=>call('sedan'),'出发')
    page.item('叫一艘游船','可坐 1 位同学，优先在岸边登船',()=>call('boat'),'出发')
    page.button('回到轮盘',()=>show(page,'person'))
  }
  function gifts(page:Page,p:Pedestrian){
    const held=h.call<Piece|undefined>('object:held')
    page.title('送给'+nick(p),'她喜欢'+trait(p)[1]+'。赠送后会从手中移交礼物。')
    if(held&&presents.includes(held.kind))page.item('送出'+held.form.label,'交出手中这件物品',()=>gift(p,held),'赠送')
    else page.text('可以拿着水果、点心、果茶、花盆、雨伞或球来送给同学。')
    page.item('桂花糕','现场请同学吃一份',()=>gift(p),'2 张券')
    page.row(['随身物件',()=>h.open('objects')],['回到轮盘',()=>show(page,'person')])
  }
  function draw(page:Page){
    if(selected){
      if(tab==='person'){social(page,selected);return}
      if(tab==='ride'){rides(page,selected);return}
      if(tab==='gift'){gifts(page,selected);return}
      if(tab==='news'){news(page,selected);return}
    }
    const team=tab==='friends',contacts=tab==='book',list=team?party.friends.map(m=>m.p):contacts?book.contacts():nearby(8)
    page.title('同学通讯录','轻按 '+key()+' 问候 · 长按打开社交轮盘')
    page.row(['附近',()=>show(page,'near'),!team&&!contacts],['同行 '+party.friends.length+'/3',()=>show(page,'friends'),team],
      ['通讯录',()=>show(page,'book'),contacts])
    if(team&&list.length){
      page.row(['集合',()=>{
        let n=0
        for(const m of party.friends)if(party.regroup(m))n++
        resume();h.say(n?'已召集 '+n+' 位同学':'请到空旷的地面集合')
      },false,!h.free||!!g.active],['全体道别',()=>{for(const p of list)part(p);page.refresh()}])
      if(world.playing)page.button('结束传球',()=>{world.endPass();page.refresh()})
      page.text('坐下时同伴会找邻座，逛街时会看橱窗。打开任一同伴的轮盘，还能传球、跳舞或合影。')
    }
    if(!list.length)page.text(team?'还没有同伴，到附近邀请同学一起走吧。':contacts?'向同学问好后，就能在这里找到她。':
      life.density<=0?'当前人群密度为零，可在设置里调高。':'附近没有同学，去广场或西市转转吧。')
    for(const p of list){
      const m=following(p)
      const badge=m?.aboard?'已入座':m?.seat?'休息中':m?'同行中':!present(p)?'离校':distance(p)+' 米'
      page.item(nick(p),book.line(p),()=>show(page,'person',p),badge)
    }
    if(!contacts&&party.friends.length===0&&list.length===0)page.button('街头活动',()=>h.open('events'))
    if(contacts)page.text('好感达到 12 后，可约正在校内的同学到身边。')
  }
  h.app('friends','同学通讯录','打招呼、约朋友出门、乘车与合影',draw)
  function tick(dt:number){
    if(g.input.panel==='play'&&tab!=='near'){tab='near';selected=undefined}
    if(tracking)followGuide(dt)
    if(dance>0&&(dance-=dt)<=0)party.dancing=false
    party.tick(dt)
    world.tick(dt)
    meet.tick(dt)
    const tap=h.hit('KeyQ')
    if(!tap&&press<0)return
    if(!h.playable||meet.busy){press=-1;return}
    h.use('KeyQ')
    if(tap)press=0
    if(!h.down('KeyQ')){press=-1;wave();return}
    press+=dt/(g.opt?.timeScale||1)
    if(press<.34)return
    press=-1
    selected=g.active?party.friends[0]?.p:nearest()
    tab=selected?'person':party.friends.length?'friends':'near'
    h.open('friends')
  }
  function leave(){
    press=-1;selected=undefined;tab='near';dance=0
    world.leave();meet.clear();party.leave()
  }
  return {tick,after(){party.after()},pose(){meet.pose()},frame(){party.sampleLift()},leave,reset(){leave();party.reset()}}
}
