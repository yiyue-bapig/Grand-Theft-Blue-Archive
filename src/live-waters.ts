import type {Campus,Module,Page} from './campus-api'
import {PI,abs,atan2,clamp,cos,damp,hypot,max,min,sat,sin,smooth,vec,type XZ} from './math'
import {WATER} from './render'
import {Angler,openWater} from './water-angling'
import {Lagoon} from './water-fauna'
import {boardY,deckY,finds,inFalls,inPassage,installPiers,installReef,limit,pontoons,seaBed,sites,updatePiers} from './water-sites'

const floating=WATER-1.02
const exits=[vec(-78,WATER-5.8,122.5),vec(133,WATER-5.3,-114)]
const mouths=[vec(-78,WATER-5.8,118),vec(133,WATER-5.3,-121.6)]
const around=vec(-84.83,WATER-4.8,123.6)
const jumpAt=vec(57,boardY,77.63)
type Archive={found:number;best:number;count:number}
type Jump={peak:number;yaw:number;speed:number;mark:number;board:boolean;age:number;clasp:number}
const integer=(n:number|undefined,cap:number)=>n&&Number.isSafeInteger(n)?clamp(n,0,cap):0

export default function waters(h:Campus):Module{
  const {g}=h,{walker:w,city}=g,{space}=city,angler=new Angler(h)
  const piers=installPiers(city)
  const saved=h.read<Archive|null>('waters',null)
  const log:Archive={found:integer(saved?.found,255),best:integer(saved?.best,100),count:integer(saved?.count,999999)}
  let lagoon:Lagoon|undefined,jump:Jump|undefined
  let desired=0,air=1,ascent=false,low=false,overhead=false,submerged=false
  let swimTime=0,repeatUntil=0,tour=-1,surfaceProbe=0,needAir=0,tab=0,adjusting=false
  const previous=vec(),safe=vec(),delta:XZ=[0,0]
  const key=(name:string)=>g.input.label(name)
  const diving=()=>!g.active&&!g.transferring&&w.swimming&&(submerged||w.diveDepth>.02)
  const depth=()=>diving()?w.diveDepth:0
  const found=(i:number)=>!!(log.found&1<<i)
  const save=()=>h.save('waters',log)
  const falls=()=>depth()>=4.13&&inFalls(w.pos.x,w.pos.z)
  h.on('waters:diving',diving)
  h.on('waters:depth',depth)
  h.on('waters:air',()=>air)
  h.on('waters:falls',falls)
  h.on('waters:record',()=>({...log,species:angler.count}))
  let reef=false

  function clearWater(){
    submerged=ascent=low=overhead=adjusting=false
    desired=w.diveDepth=w.diveSpeed=swimTime=needAir=surfaceProbe=0
    air=1
    if(lagoon)lagoon.root.visible=false
  }
  function leave(){
    jump=undefined
    repeatUntil=0;tour=-1
    clearWater();angler.stop()
  }
  function visit(i:number){
    const p=pontoons[i]
    if(!h.free||!h.go(p.board?jumpAt:[p.x,deckY,p.z-.461],p.yaw))return
    h.resume()
    h.say(p.board?'面朝水面按 '+key('KeyO')+' 起跳 · 临近水面按 '+key('Space')+' 合掌入水':
      '面向开阔水面按 '+key('KeyE')+' 抛竿，游入湖中按 '+key('KeyO')+' 浮潜',2950)
  }
  function tourSite(i:number){
    if(!h.free)return
    const o=finds[i],p=pontoons[sites[o.site].pier]
    const to=o.site===1?around:o.site===2&&o.box?exits[1]:o.pos
    const yaw=atan2(to.x-p.x,to.z-p.z+.461)
    if(!h.go([p.x,deckY,p.z-.461],yaw))return
    tour=i
    h.resume()
    h.say('游入水中，按 '+key('KeyO')+' 浮潜，按住 '+key('ControlLeft')+' 下潜',3250)
  }
  function app(p:Page){
    const o=key('KeyO'),interact=key('KeyE'),space=key('Space'),down=key('ControlLeft')
    const n=finds.filter((_,i)=>found(i)).length
    p.title('水域漫游','鱼类 '+angler.count+' / 9　珍藏 '+n+' / '+finds.length+'　跳水最高 '+log.best+' 分')
    p.row(...['浮台与跳水','湖底珍藏','垂钓图鉴'].map((text,i):[string,()=>void,boolean]=>[text,()=>{tab=i;p.refresh(true)},tab===i]))
    if(angler.active)p.button('收竿',()=>{angler.stop();h.resume()})
    if(diving())p.button('回到上次可以换气的位置',()=>{rescue();h.resume()},false,!h.free)
    if(tab===2){
      p.text('在岸边、浮台或停稳的游船与小木船上，面向开阔水面按住 '+interact+' 蓄力，松开抛竿。浮漂沉下时按 '+interact+' 提竿。按住收线，松开缓线，按 '+o+' 收竿。')
      angler.draw(p)
      return
    }
    p.text('水中按 '+o+' 浮潜，再按一次回到水面。按住 '+down+' 下潜，按住 '+space+' 上浮，松手保持深度。浅水可换气，洞内沿蓝灯游出。')
    if(!tab){
      p.text('临水按 '+o+' 跳水，进度条接近满格时按 '+space+' 合掌。普通跳跃越过水面时，也可在入水前按 '+o+' 合掌计分。已完成 '+log.count+' 次。')
      const hints=['五米跳板 · 入水后可再跳一次','沉玉门 · 竹林与锦鲤','月牙岩洞 · 西岸鱼群','瀑布后的小码头 · 朝水帘深处潜游']
      for(let i=0;i<pontoons.length;i++)p.item(pontoons[i].name,hints[i],()=>visit(i),'前往',!h.free)
      return
    }
    p.section('湖底珍藏　'+n+' / '+finds.length)
    if(tour>=0)p.button('取消珍藏指引',()=>{tour=-1;p.refresh()})
    p.text('选中未发现的珍藏可前往附近浮台，跟随指引，靠近后按 '+interact+' 拾取。洞内宝箱需要先绕到入口。')
    for(let i=0;i<finds.length;i++){
      const f=finds[i]
      p.item(f.name,sites[f.site].name+' · 约 '+f.depth.toFixed(1)+' 米深',()=>tourSite(i),
        found(i)?'已收藏':tour===i?'指引中':'去寻找',!h.free||found(i))
    }
  }
  h.app('waters','水域漫游','跳水、浮潜、湖底珍藏与垂钓图鉴',app)

  function pickup(i:number){
    if(found(i)||!diving())return
    const f=finds[i]
    log.found|=1<<i
    save()
    if(tour===i)tour=-1
    const reward=h.earn(f.box?6:3)
    h.cue('play:chime',f.pos,.87)
    h.call('waters:find',f.name,f.box)
    h.say('已收藏 · '+f.name+(reward?'　校园券 +'+reward:''),2280)
  }
  function treasure(){
    if(!h.free)return
    const p=w.pos,d=w.diveDepth
    let nearest=-1,best=1.54**2
    if(diving())for(let i=0;i<finds.length;i++){
      if(found(i))continue
      const f=finds[i]
      if(abs(d-f.depth)>.96)continue
      if((f.site===2&&f.box&&!falls())||f.site===1&&f.box&&(p.z>=119.95||d<3.81))continue
      const r=(f.x-p.x)**2+(f.z-p.z)**2+(d-f.depth)**2
      if(r<best){best=r;nearest=i}
    }
    if(nearest>=0){
      const f=finds[nearest]
      h.offer((f.box?'开启':'拾取')+f.name,()=>pickup(nearest),71)
    }
    if(tour<0||air<.2||ascent&&overhead)return
    const f=finds[tour]
    if(f.site===1&&p.x< -83.63&&p.z<122.64)h.target(around,'绕过岩壁 · 下潜到 5 米')
    else if(f.site===2&&f.box&&p.z> -120){
      if(d<4.51||abs(p.x-133)>1.68||p.z> -112.4)h.target(exits[1],'水帘入口 · 下潜到 5 米')
      else h.target(mouths[1],'沿蓝灯游入岩缝')
    }else if(f.site===1&&f.z<120&&(p.z>119||abs(p.x+78)>3.82||d<3.69)){
      if(d<4.07||abs(p.x+78)>1.69||p.z>124)h.target(exits[0],'岩洞入口 · 下潜到 5 米')
      else h.target(mouths[0],'沿蓝灯游入岩洞')
    }else h.target(f.pos,f.name+' · '+f.depth.toFixed(1)+' 米深')
  }
  function rescue(){
    h.call('care:injury',28,'水上救援')
    const p=w.pos
    let x=safe.x,z=safe.z
    if(space.obstacle(x,floating+.021,z,.26,1.63)){
      let ok=false
      for(let r=1;r<=14&&!ok;r++)for(let i=0;i<12;i++){
        const a=PI*i/6,u=x+r*sin(a),v=z+r*cos(a)
        if(openWater(city,u,v)&&!space.obstacle(u,floating+.021,v,.27,1.65)){
          x=u;z=v;ok=true;break
        }
      }
      if(!ok){x=7;z=90}
    }
    clearWater()
    w.teleport(x,floating,z,w.yaw)
    h.cue('splash',p,.52)
    h.say('已回到能换气的水面。',1870)
  }
  function swim(dt:number,t:number){
    swimTime+=dt
    const toggle=h.hit('KeyO')
    if(toggle){
      h.use('KeyO')
      if(!diving()){
        safe.copy(w.pos)
        desired=.93;submerged=true;ascent=false
        h.cue('swim',w.pos,.52)
      }else if(!ascent){ascent=true;desired=0}
      else{ascent=false;desired=max(w.diveDepth,.93)}
    }
    if(!diving()){
      air=min(1,air+dt*.26)
      if(swimTime<5.2)h.status('游泳',key('KeyO')+' 浮潜　'+key('ShiftLeft')+' 加速　'+key('Space')+' 攀上低岸',undefined,18)
      if(t<repeatUntil&&h.free)h.offer('再跳一次',()=>visit(0),31)
      return
    }
    if(!reef){installReef(city);reef=true}
    previous.copy(w.pos)
    const down=h.down('ControlLeft'),up=h.down('Space')
    h.use('Space','ControlLeft','KeyZ','KeyE','KeyF')
    if(air<=0){ascent=true;desired=0;needAir+=dt}
    else if(down&&!up){ascent=false;desired=min(limit,w.diveDepth+.77)}
    else if(up&&!down){desired=max(0,w.diveDepth-.82);ascent=desired<.043}
    else if(!ascent&&adjusting)desired=clamp(w.diveDepth+w.diveSpeed*.124,.83,limit)
    adjusting=down!==up
    const velocity=clamp((desired-w.diveDepth)*4.4,-3.37,2.88)
    w.diveSpeed=damp(w.diveSpeed,velocity,ascent?6.24:8.4,dt)
    w.diveDepth=clamp(w.diveDepth+dt*w.diveSpeed,0,limit)
    if(w.diveDepth>1.26){
      air=max(0,air-dt*(1+w.motion.speed*.047+w.diveDepth*.018)/69)
      if(air<.209&&!low){low=true;h.say('请返回水面换气。洞内沿蓝灯游出。',2300)}
    }else{
      air=min(1,air+dt*.25)
      low=false;needAir=0
    }
    if(needAir>2.6){rescue();return}
    const nearFalls=abs(w.pos.x-133)<4&&w.pos.z< -112&&w.pos.z> -130
    if(air<.2||ascent&&overhead){
      const cave=nearFalls?1:abs(w.pos.x+78)<5.6&&abs(w.pos.z-116)<6.5?0:-1
      if(cave>=0&&h.free)h.target(exits[cave],'沿蓝灯游出')
    }
    const snorkel=w.diveDepth<=1.26
    const label=(snorkel?'浮潜 · ':'潜水 · ')+w.diveDepth.toFixed(1)+' 米　氧气 '+Math.ceil(air*100)+'%'
    let hint=key('ControlLeft')+' 下潜　'+key('Space')+' 上浮　'+key('KeyO')+' 回水面'
    if(air<=0)hint='正在返回水面换气'
    else if(ascent)hint=overhead?'上方有遮挡，请先游出':'上浮中'
    else if(nearFalls&&w.pos.z> -117)hint='蓝灯下方 · 下潜到 5 米，穿过岩缝'
    h.status(label,hint,air,air<.18?91:34)
  }

  function fitDepth(t:number){
    const p=w.pos,body=1.628
    let lo=0,hi=limit
    // On dry land the island meshes end three metres below water. Their
    // footprint continues to the bed except at the deliberately open cave.
    if(w.diveDepth>1.16&&!inPassage(p.x,p.z)){
      for(const b of space.near(p.x,p.z)){
        if(!b.active||!b.solid||b.bottom>WATER-.55||b.top<WATER-.73||
          b.feature!=='ground'&&b.feature!=='wall'||!b.separate(p.x,p.z,.244,delta))continue
        if(hypot(delta[0],delta[1])>.22){p.x=previous.x;p.z=previous.z}
        else {p.x+=delta[0];p.z+=delta[1]}
      }
    }
    for(let k=0;k<2;k++){
      const bodies=k?space.dynamic:space.near(p.x,p.z)
      for(const b of bodies){
        if(!b.active||!b.solid||b.bottom>WATER+.68||b.top<seaBed||!b.separate(p.x,p.z,.241,delta))continue
        if(b.bottom>p.y+.97)lo=max(lo,floating+body-b.bottom)
        else{
          const top=b.height(p.x,p.z)
          if(top<=p.y+.641)hi=min(hi,max(0,floating-top-.041))
        }
      }
    }
    overhead=lo>.01
    if(t>=surfaceProbe&&lo===0){
      surfaceProbe=t+.22
      if(!space.obstacle(p.x,p.y+.023,p.z,.29,body+w.diveDepth))safe.copy(p)
    }
    if(w.diveDepth>hi){w.diveSpeed=min(0,w.diveSpeed);desired=min(desired,hi)}
    if(w.diveDepth<lo){w.diveSpeed=max(0,w.diveSpeed);if(!ascent)desired=max(desired,lo)}
    w.diveDepth=clamp(w.diveDepth,lo,max(lo,hi))
    p.y=floating-w.diveDepth+.027*sin(t*3.6)
    w.motion.diveDepth=w.diveDepth;w.motion.diveSpeed=w.diveSpeed
    w.motion.vy=-w.diveSpeed
    w.prompt=w.promptKey=''
    if(w.diveDepth<.026&&ascent&&!overhead&&w.diveSpeed<=0){
      const reserve=air
      clearWater()
      air=reserve
      h.cue('swim',w.pos,.54)
    }
  }
  function startJump(){
    const p=w.pos,a=g.lens.yaw,y=max(.0,p.y-WATER),vy=5.83
    const accel=20*(w.freestyle?w.boost.gravity:1)
    const duration=(vy+Math.sqrt(vy*vy+2*accel*(y+1.02)))/accel
    const speed=clamp(5.6+.26*y,5.6,8.32),d=(speed-.13)*duration
    const dx=sin(a),dz=cos(a)
    if(y<.1||d>17||!openWater(city,p.x+dx*d,p.z+dz*d))return false
    for(let f=.08;f<1;f+=.047){
      const at=duration*f,v=p.y+vy*at-accel*at*at*.5
      if(space.obstacle(p.x+dx*d*f,v+.02,p.z+dz*d*f,.237,1.53))return false
    }
    const old=w.yaw
    w.yaw=a
    if(!w.kickOff(speed,vy)){w.yaw=old;return false}
    jump={peak:p.y,yaw:a,speed,mark:-1,board:p.distanceToSquared(jumpAt)<6.3,age:0,clasp:0}
    return true
  }
  function arc(dt:number,j:Jump){
    const accel=20*(w.freestyle?w.boost.gravity:1)
    const y=max(.0,w.pos.y-floating)
    const time=(w.vel.y+Math.sqrt(w.vel.y*w.vel.y+2*accel*y))/accel
    j.age+=dt
    j.peak=max(j.peak,w.pos.y)
    if(j.speed){
      if(h.hit('Space')&&j.mark<0)j.mark=time
      h.use('Space','KeyZ','KeyO')
      w.vel.x=sin(j.yaw)*j.speed;w.vel.z=cos(j.yaw)*j.speed
      w.yaw=j.yaw
    }else if(j.mark<0){
      // An ordinary leap stays steerable. Offer a scored entry only once
      // the projected landing clears the bank, without consuming jump.
      if(time>.69)return
      const x=w.pos.x+w.vel.x*time*.81,z=w.pos.z+w.vel.z*time*.81
      if(!openWater(city,x,z)||space.ground(x,z,w.pos.y+.06).height>WATER-.92)return
      if(h.hit('KeyO')){h.use('KeyO');j.mark=time}
    }
    if(j.mark>=0)j.clasp+=dt
    const just=abs(time-.206)<.112
    const button=key(j.speed?'Space':'KeyO')
    const hint=j.mark>=0?'已合掌':just?'现在按 '+button+' 合掌！':'进度接近满格时按 '+button+' 合掌'
    h.status('跳水 · '+(j.peak-WATER).toFixed(1)+' 米',hint,sat(1-(time-.206)/.84),58)
  }
  function finishDive(j:Jump,t:number){
    const height=j.peak-WATER
    const timing=1-smooth(.064,.342,abs(j.mark-.206))
    const score=Math.round(28+min(25,height*4.2)+min(9,j.age*8.7)+38*timing)
    const record=score>log.best
    log.count=min(999999,log.count+1);log.best=max(score,log.best)
    save()
    const tickets=h.earn(score>=94?3:score>=72?2:1)
    h.say((record?'新纪录 · ':'')+score+' 分 · '+(timing>.9?'利落入水':j.mark<0?'下次试试空中合掌':j.mark>.206?'合掌稍早':'合掌稍晚')+
      (tickets?' · 校园券 +'+tickets:''),2530)
    h.call('waters:jump',score,height)
    if(j.board)repeatUntil=t+11
    // Carry momentum through the surface and settle back by buoyancy.
    submerged=ascent=true;desired=0
    w.diveSpeed=min(6.87,3.44+height*.56)
    safe.copy(w.pos)
  }

  function tick(dt:number,t:number){
    if(angler.active){angler.tick(dt);return}
    if(!h.playable||g.transferring||h.task?.id.startsWith('sports:'))return
    if(g.active){angler.offer(t);return}
    if(w.swimming&&w.canBoard){
      swim(dt,t)
      treasure()
      return
    }
    swimTime=0
    if(jump){arc(dt,jump);return}
    if(!w.grounded||!w.canBoard)return
    if(h.free&&h.hit('KeyO')&&!g.combat.busy&&!g.combat.guard){
      h.use('KeyO')
      if(h.call('object:held'))h.say('放下手里的物件再跳水。')
      else if(!startJump())h.say('靠近水边，面向没有遮挡的深水区。')
      return
    }
    if(w.pos.distanceToSquared(jumpAt)<5.31)h.status('听竹跳台',key('KeyO')+' 跳水 · 临近水面按 '+key('Space')+' 合掌',undefined,39)
    treasure()
    angler.offer(t)
  }
  function after(dt:number,t:number){
    if(angler.active)angler.pose()
    if(!jump&&!g.active&&!g.transferring&&h.playable&&h.free&&w.motion.state==='jump'&&w.vel.y>4){
      jump={peak:w.pos.y,yaw:w.yaw,speed:0,mark:-1,board:false,age:0,clasp:0}
    }
    if(jump){
      if(w.swimming){
        if((jump.speed||jump.mark>=0)&&h.free)finishDive(jump,t)
        jump=undefined
      }else if(!h.free||g.active||g.transferring||w.grounded||jump.age>4.2||
        w.motion.state!=='jump'&&w.motion.state!=='fall')jump=undefined
      else if(jump.speed||jump.mark>=0){
        if(jump.speed)w.motion.yaw=w.yaw=jump.yaw
        const prepare=jump.speed?.47*smooth(0,.243,jump.age):0
        w.motion.plunge=prepare+(1-prepare)*smooth(0,.147,jump.clasp)
      }
    }
    if(!w.swimming||g.active||g.transferring){
      if(submerged||w.diveDepth>.01)clearWater()
      return
    }
    if(submerged&&h.playable)fitDepth(t)
  }
  function frame(dt:number,t:number){
    const camera=g.studio.camera.position
    updatePiers(city,piers,camera.x,camera.z,t)
    angler.frame(t)
    if(camera.y<WATER-.001&&w.swimming){
      lagoon??=new Lagoon(city)
      lagoon.update(w.pos,t,log.found)
    }else if(lagoon)lagoon.root.visible=false
  }
  return {tick,after,frame,leave,reset(){
    if(diving())rescue()
    leave()
  }}
}
