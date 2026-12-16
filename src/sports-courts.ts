import {Group,type Object3D,type Vector3} from 'three'
import type {Campus,Page} from './campus-api'
import {abs,angle,clamp,cos,min,PI,sin,smooth,type Pt,vec} from './math'
import {SportArt,type BallKind} from './sports-gear'
import {Body} from './space'
import {airtime,basketTarget,catchBall,Contact,drift,gap,heading,keyPower,kindName,launch,localPoint,makeHands,powerHint,relative,strike} from './sports-ball'

type Ball={kind:BallKind;pos:Vector3;form:{h:number};held:boolean;car?:unknown;removed:boolean}
type Court={
  k:BallKind;base:Vector3;yaw:number;start:Vector3;gym:boolean
  object?:Object3D;rig?:Object3D;site?:Group;ball?:Ball;posts?:Body[]
}
export const gym=[155.6,88,-61.48] as const
export const park=vec(-49,.041,-53),market=vec(-103,0,-112.4)
export const sportsHall=vec(gym[0]-9,gym[1],gym[2])
const guest='sports:volley'
const kinds:BallKind[]=['basketball','football','volleyball']
const home=[park,market,vec(-48,.041,28)]
const indoor=[vec(gym[0]+9,88,gym[2]-5.6),vec(gym[0],88,gym[2]-7.6),sportsHall]
const toPt=(p:Vector3,height=0):Pt=>[p.x,p.y+height,p.z]
function makeCourt(k:BallKind,base:Vector3,gym:boolean):Court{
  const start=base.clone();start.z+=k==='football'?6:k==='volleyball'?4.25:5.72
  return {k,base,gym,start,yaw:0}
}
function points(n:unknown){
  return typeof n==='number'&&Number.isSafeInteger(n)&&n>0?min(n,99999999):0
}
type Memo={old:Vector3;last:number;from:number;net?:number}
export class Courts{
  private all=kinds.map((k,i)=>makeCourt(k,home[i],false)).concat(kinds.map((k,i)=>makeCourt(k,indoor[i],true)))
  private extra=new Map<Object3D,Court>()
  private close:Court[]=[]
  private known:Ball[]=[]
  private history=new WeakMap<Ball,Memo>()
  private check=0
  private scan=0
  private holding?:Ball
  private age=0
  private buddy?:{pos:Vector3;court:Court;wait:number;count:number}
  private note?:{kind:BallKind;time:number;yaw:number}
  private hands=makeHands()
  private top={basketball:0,football:0,volleyball:0}
  private total={...this.top}
  private p=vec()
  private v=vec()
  private at=vec()
  private aim=vec()
  private scratch=vec()
  private marker?:Object3D
  private doorway?:Group
  constructor(private h:Campus,private art:SportArt){
    const save=h.read<Partial<typeof this.top>>('sports.free',{})
    for(const k of kinds)this.top[k]=points(save?.[k])
    h.on('sport:rig',(k:BallKind)=>kinds.includes(k)?art.mesh(k):undefined)
    h.on('sport:register',(k:BallKind,o:Object3D)=>{
      if(!o?.isObject3D||!kinds.includes(k))return false
      const c=makeCourt(k,vec(),false)
      c.object=o;this.extra.set(o,c);this.check=0
      return true
    })
    h.on('sport:remove',(o:Object3D)=>{
      this.check=0
      return this.extra.delete(o)
    })
    // The room is rendered in its own world coordinates through the doorway.
    // Move the existing static meshes between parents, never cloning a second
    // court, and keep the outdoor view out of play and contact registration.
    h.on('venue:view',(id:string,room:Group)=>{
      if(id!=='gym'||this.doorway===room)return
      this.doorway=room
      for(const c of this.all)if(c.gym){
        this.posts(c,false)
        this.site(c,room)
        c.rig!.visible=true
      }
      this.close.length=0;this.check=0
    })
    h.on('venue:hide',(id:string)=>{
      if(id!=='gym'||!this.doorway)return
      for(const c of this.all)if(c.gym&&c.site?.parent===this.doorway)c.site.removeFromParent()
      this.doorway=undefined;this.check=0
    })
    h.on('venue:enter',(id:string)=>{
      if(id!=='gym')return
      for(const c of this.all)if(c.gym)this.site(c)
      this.check=0
    })
    h.on('venue:leave',(id:string)=>{
      if(id!=='gym')return
      if(this.buddy?.court.gym)this.stopPartner()
      for(const c of this.all)if(c.gym){
        const o=c.ball
        if(o&&!o.removed&&o.pos.y>80&&!o.car&&!o.held){h.call('object:remove',o);c.ball=undefined}
        this.posts(c,false)
        c.site?.removeFromParent()
      }
      this.check=0
    })
    h.on('sport:busy',(o:Ball)=>!!o&&h.free&&this.close.some(c=>c.k===o.kind&&c.base.distanceToSquared(o.pos)<14**2))
    h.on('sport:lift',(o:Ball)=>o===this.holding?smooth(0,.51,this.age)*(o.kind==='basketball'?.385:.14):0)
    h.on('object:drop',(o:Ball)=>{
      if(!kinds.includes(o.kind))return
      this.scan=0
      const memo=this.history.get(o)
      if(memo)memo.old.copy(o.pos)
    })
  }
  private site(c:Court,parent=this.h.g.city.dynamic){
    if(!c.site){
      c.site=new Group()
      c.rig=this.art.mesh(c.k)
      c.site.add(c.rig,this.art.mesh(c.k,true))
      c.site.position.copy(c.base)
    }
    if(c.site.parent!==parent)parent.add(c.site)
    c.site.visible=true
  }
  // Only the uprights are solid to walkers. The painted floor is flush, and
  // scoring, boards and soft nets are contacts with the ball alone.
  private posts(c:Court,enable:boolean){
    if(enable===!!c.posts)return
    const dynamic=this.h.g.city.space.dynamic
    if(enable){
      const extent=c.k==='basketball'?0:c.k==='football'?1.95:3.8
      c.posts=(extent?[-extent,extent]:[0]).map(x=>{
        const {base}=c,r=extent?.055:.096
        const post=new Body(base.x+x,base.z,r,r,base.y,base.y+(extent?extent<2?2.15:2.4:3.47),0,'metal','prop')
        post.noClimb=true;post.radius=r;post.name='sportsPost';post.camera=false
        dynamic.push(post)
        return post
      })
    }else if(c.posts){
      for(const post of c.posts){
        post.active=false
        const i=dynamic.indexOf(post)
        if(i>=0)dynamic.splice(i,1)
      }
      c.posts=undefined
    }
  }
  private nearby(){
    const {h,close}=this,p=h.pos
    close.length=0
    const inside=p.y>70&&h.call('venue:inside')==='gym'
    for(const c of this.all){
      if(c.gym&&this.doorway)continue
      const d=c.base.distanceToSquared(p)
      const active=c.gym?inside:d<75*75
      if(active&&!c.site?.parent)this.site(c)
      if(c.site){
        c.site.visible=active
        if(c.gym&&c.k==='volleyball')c.rig!.visible=h.task?.id!=='sports:dodge'&&h.task?.id!=='sports:chairs'
        this.posts(c,active&&d<21*21&&c.rig!.visible)
      }
      if(active&&d<18*18)close.push(c)
    }
    for(const c of this.extra.values()){
      const o=c.object!
      if(!o.parent||!o.visible)continue
      o.updateWorldMatrix(true,false)
      c.base.setFromMatrixPosition(o.matrixWorld)
      if(c.base.distanceToSquared(p)>=18*18)continue
      const e=o.matrixWorld.elements
      c.yaw=Math.atan2(e[8],e[10])
      close.push(c)
    }
    if(!close.length)this.known.length=0
    this.scan=0
  }
  page(p:Page){
    const {h}=this
    p.section('自由球场 · 随到随玩')
    const x=h.g.input.label('KeyX')
    const inGym=h.call('venue:inside')==='gym'
    p.text('到场领球，靠近球或拿在手里，按住 '+x+' 蓄力，54%～74% 松开。'+(inGym?'手持的球可以带出馆。':'室外可把球带走。'))
    for(let i=0;i<3;i++){
      const c=this.all[i+(inGym?3:0)],k=c.k
      const label=(inGym?'体育馆':['白虎公园北场','西市北巷','公园西南场'][i])+' · '+kindName[k]
      const desc=['六米外投中得 3 分，近投得 2 分。','朝球门转动视角，可打两边死角。','从正面发球，过网得分。看落点移动接同学回球。'][i]
      p.item(label,desc,()=>{
        if(!h.free)return
        const ok=inGym?h.call('venue:go','gym',c.start.x-gym[0],c.start.z-gym[2],PI):h.go(c.start,PI)
        if(!ok){h.say('请先结束当前操作再去球场');return}
        this.check=0;this.borrow(c)
        h.resume()
      },'生涯 '+this.top[k],!h.free)
    }
  }
  private borrow(c:Court){
    const {h}=this,held=h.call<Ball|undefined>('object:held')
    if(held?.kind===c.k)return
    const point=localPoint(this.at,h.pos,h.g.walker.yaw,0,.09,.75)
    let o=c.ball
    if(o&&!o.removed&&!o.car&&!o.held&&o.pos.distanceToSquared(c.base)<20**2){
      h.call('object:move',o,toPt(point))
    }else o=c.ball=h.call('object:add',c.k,toPt(point))
    this.scan=0
    if(!o){h.say('场上物品已满，请带一颗球来玩');return}
    this.history.delete(o)
    h.say(kindName[c.k]+'准备好了 · '+h.g.input.label('KeyX')+' 蓄力',1800)
  }
  private release(o:Ball,c:Court,power:number){
    const {h,at,aim,v,scratch}=this,w=h.g.walker,k=c.k
    const rim=localPoint(scratch,c.base,c.yaw,0,k==='basketball'?3.05:k==='football'?.88:1.03,
      k==='basketball'?.95:k==='football'?0:-3.31)
    const yaw=heading(w.pos,rim),d=gap(w.pos,rim)
    const error=angle(h.g.lens.yaw-yaw)
    const soccer=k==='football',basket=k==='basketball'
    localPoint(at,w.pos,yaw,0,soccer?.204:basket?1.526:1.22,.584)
    if(h.g.city.space.obstacle(at.x,at.y-.12,at.z,.122,.24)){h.say('球被挡住了，换个位置');return}
    let t:number
    if(basket){
      basketTarget(aim,at,rim,power,clamp(error,-.65,.65)*.95)
      t=airtime(at,aim)
    }else{
      const side=clamp(error*(soccer?5:3),-3,3)
      const q=drift(power)
      localPoint(aim,rim,c.yaw,-side,soccer?q*4:0,soccer?0:-q*5)
      t=soccer?clamp(d/(10+power*9),.35,1.28):clamp(1.39+q*.96,1,1.66)
    }
    launch(v,at,aim,t,true)
    // Starting the centre outside the player's capsule prevents an instant
    // deflection by the player proxy when a held ball changes owner.
    if(!h.call('object:move',o,toPt(at,-o.form.h*.5)))return
    if(!h.call('object:kick',o,toPt(v)))return
    this.history.set(o,{old:at.clone(),from:d,last:-1})
    this.note={kind:k,time:0,yaw}
    if(k==='volleyball'&&!c.object&&!this.buddy){
      const pos=h.call<Vector3|null>('friend:guest',guest,localPoint(scratch,c.base,c.yaw,0,0,-3.66),'晴晴',3)
      if(pos)this.buddy={court:c,pos,wait:0,count:0}
    }
    h.cue('ball',at,.55)
  }
  private score(c:Court,m:Memo){
    const k=c.k,h=this.h,n=k==='basketball'?(m.from>=6?3:2):1
    this.total[k]+=n;this.top[k]=min(99999999,this.top[k]+n)
    h.save('sports.free',this.top)
    h.cue('play:chime',undefined,.52)
    h.call('friend:react',c.base,'cheer',9)
    h.call('sport:score',k,n,c.base)
    h.say((k==='basketball'?(n===3?'远投命中':'空心入篮'):k==='football'?'进球！':'过网！')+'  +'+n+' · 本次 '+this.total[k]+' 分',1250)
  }
  private returnBall(c:Court,o:Ball,y:number){
    const buddy=this.buddy
    if(!buddy||buddy.court!==c||buddy.wait>0||y>2.35)return
    const {h,p,at,v}=this
    if(p.z>-1.16||p.z<-5.25||abs(p.x)>3.56||y<.26)return
    localPoint(at,c.base,c.yaw,clamp(p.x,-2.6,2.6),0,-3.58)
    h.call('friend:move',guest,at,'watch',o.pos)
    if(y>1.651||gap(buddy.pos,o.pos)>1.72||v.y>0)return
    buddy.wait=1.1
    h.call('friend:move',guest,at,'cheer',h.pos)
    localPoint(at,c.base,c.yaw,1.22*sin(++buddy.count*2.37),1.17,3.25+.45*cos(buddy.count))
    launch(v,o.pos,at,1.53,true)
    h.call('object:kick',o,toPt(v))
    h.cue('ball',o.pos,.74)
    if(!this.marker){this.marker=this.art.mesh('gold');h.g.city.dynamic.add(this.marker)}
    this.marker.position.set(at.x,c.base.y,at.z)
    this.marker.visible=true
  }
  private track(o:Ball,c:Court){
    const {h,p,v,scratch}=this
    let m=this.history.get(o)
    const now=h.time
    if(!m){m={old:o.pos.clone(),last:-1,from:gap(c.base,h.pos)};this.history.set(o,m);return}
    if(o.held||o.car||m.old.distanceToSquared(o.pos)>1){m.old.copy(o.pos);m.from=gap(c.base,h.pos);return}
    relative(p,c.base,c.yaw,o.pos)
    relative(scratch,c.base,c.yaw,m.old)
    m.old.copy(o.pos)
    if(p.y<-.18||p.y>4||abs(p.x)>4.2||abs(p.z)>5.4||p.distanceToSquared(scratch)<1e-9||m.net&&now<m.net)return
    v.subVectors(p,scratch).multiplyScalar(60)
    const hit=strike(c.k,scratch,p,v)
    if(hit===Contact.Score&&now-m.last>.58){
      this.score(c,m);m.last=now
    }
    if(hit===Contact.Rebound||hit===Contact.Net||hit===Contact.Score&&c.k!=='volleyball'){
      if(hit===Contact.Net)m.net=now+.19
      h.call('object:kick',o,[v.x*cos(c.yaw)+v.z*sin(c.yaw),v.y,v.z*cos(c.yaw)-v.x*sin(c.yaw)])
      if(hit!==Contact.Score)h.cue('ball',o.pos,.44)
    }else if(c.k==='volleyball')this.returnBall(c,o,p.y)
  }
  private stopPartner(){
    if(this.buddy){this.h.call('friend:remove',guest);this.buddy=undefined}
    if(this.marker)this.marker.visible=false
  }
  tick(dt:number){
    const {h}=this
    if((this.check-=dt)<=0){this.check=.24;this.nearby()}
    if(this.buddy){
      this.buddy.wait-=dt
      if(!h.free||h.pos.distanceToSquared(this.buddy.court.base)>12**2)this.stopPartner()
      else if(this.buddy.wait<-.81&&this.marker)this.marker.visible=false
    }
    if(!this.close.length||!h.free||!h.playable||h.g.active||h.g.walker.swimming){this.holding=undefined;return}
    if((this.scan-=dt)<=0){
      this.scan=.155
      this.known=(h.call<Ball[]>('object:list')??[]).filter(o=>kinds.includes(o.kind)&&o.pos.distanceToSquared(h.pos)<25**2)
    }
    const held=h.call<Ball|undefined>('object:held')
    let player:Ball|undefined,site:Court|undefined,borrow:Court|undefined,closest=Infinity
    for(const c of this.close)if(!c.object&&h.pos.distanceToSquared(c.start)<5)borrow=c
    for(const o of this.known){
      if(o.removed||o.car)continue
      let near:Court|undefined,d=14**2
      for(const c of this.close)if(c.k===o.kind){
        const q=c.base.distanceToSquared(o.pos)
        if(q<d){near=c;d=q}
      }
      if(!near)continue
      this.track(o,near)
      if(held&&held!==o||h.pos.distanceToSquared(near.base)>14**2)continue
      const dist=gap(h.pos,o.pos)
      if(dist<closest&&dist<(o.kind==='volleyball'?1.84:1.49)&&abs(h.pos.y+.92-o.pos.y)<1.17){
        player=o;site=near;closest=dist
      }
    }
    if(!player||!site){
      this.holding=undefined
      if(this.marker?.visible&&this.buddy&&!held){
        h.status('排球回传','跑进金圈，球落到身前时按 '+h.g.input.label('KeyX')+' 垫球',undefined,46)
      }else if(borrow&&!held)h.offer((borrow.ball&&!borrow.ball.removed?'领回':'领取')+kindName[borrow.k],()=>this.borrow(borrow!),44)
      return
    }
    const x=h.g.input.label('KeyX')
    h.use('KeyX')
    if(this.holding&&this.holding!==player)this.holding=undefined
    if(!this.holding&&h.hit('KeyX')){
      this.holding=player;this.age=0
      if(!player.held&&player.kind!=='football'&&player.pos.y<h.pos.y+.42)h.call('object:take',player)
    }
    const volley=site.k==='volleyball'
    const act=volley?'发球':site.k==='basketball'?'投篮':'射门'
    let hint='按住 '+x+' 蓄力'+act+' · 54%～74% 松开',power=0
    if(this.holding){
      this.age+=dt;power=keyPower(this.age)
      hint=powerHint(power)
      const air=volley&&!player.held&&player.pos.y>h.pos.y+.48
      if(!h.down('KeyX')||air){
        this.release(player,site,air?.64:power)
        this.holding=undefined
      }
    }
    h.status('自由'+kindName[site.k]+' · '+this.total[site.k]+' 分',hint,power,48)
  }
  after(dt:number){
    const {actor:a,walker:w}=this.h.g,n=this.note
    if(!n)return
    n.time+=dt
    if(n.time>(n.kind==='football'?.741:.382)||!this.h.free||this.h.g.active||this.h.call('object:held')){
      if(n.kind==='football'&&a.activity==='kick')a.activity=''
      this.note=undefined
    }else if(n.kind==='football'){
      a.activity='kick';a.activityTime=n.time+.44
    }else{
      const lift=n.kind==='basketball'?1.427:1.156
      localPoint(this.scratch,w.pos,n.yaw,0,lift+.048*sin(n.time*9),.379)
      catchBall(this.hands,this.scratch,n.yaw)
      this.hands.weight=1-smooth(.13,.38,n.time)
      w.motion.carry=this.hands
    }
  }
  leave(){
    this.stopPartner()
    for(const c of this.all)if(c.posts)this.posts(c,false)
    this.close.length=0
    if(this.note?.kind==='football'&&this.h.g.actor.activity==='kick')this.h.g.actor.activity=''
    this.note=this.holding=undefined;this.known.length=0;this.check=0
  }
}
