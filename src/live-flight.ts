import type {Vector3,Mesh} from 'three'
import type {Campus,Module,Page} from './campus-api'
import {abs,clamp,cos,hypot,max,min,sin,vec} from './math'
import {WATER} from './render'
import {Airframe} from './airframe'
import {Immersion} from './vehicle-immersion'
import {Flight,type AirMode,type Command,landing,skyLimit} from './flight-motion'
import {pad} from './flight-model'
import {FlightView} from './flight-view'

type Book={v:1;highest:number;distance:number;landings:number}
type Weather={wind?:Vector3}
const n=(v:unknown,maximum:number)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,0,maximum):0
const names={heli:'云舟直升机'}
const fields=[
  {name:'南埠停机坪',pos:vec(-128,0,118),yaw:0},
  {name:'南院起降点',pos:vec(122,.211,90),yaw:-1.28},
  {name:'银幕体育馆天台',pos:vec(155,18.623,-54),yaw:-1.79},
  {name:'星海照相馆天台',pos:vec(187,21.278,60),yaw:-1.41}
]

export default function flight(h:Campus):Module{
  const {g}=h,{city,walker:w,lens}=g
  const saved=h.read<Partial<Book>|null>('flight',null)
  const old=saved?.v===1?saved:null
  const book:Book={v:1,highest:n(old?.highest,skyLimit),distance:n(old?.distance,1e9),
    landings:Math.floor(n(old?.landings,1e7))}
  const visual=new FlightView(h)
  const controls:Command={yaw:0,side:0,forward:0,lift:0}
  const markers:(Mesh|undefined)[]=[]
  const out=vec(),last=vec()
  const key=(code:string)=>g.input.label(code)
  const survival=()=>h.task?.id==='rush:escape'||h.task?.id==='rush:wanted'||h.task?.id==='trial:flight'
  const available=()=>h.free||survival()
  let current:Flight|undefined
  let selected=-1,saveAt=0,splashAt=0,lastBump=0,noticeAt=0,low=0,alt=0,sustained=0
  let lastY=0,spent=0,uiTime=0,readout='',hint=''

  function choose(i:number){
    if(selected>=0)h.call('action:pin','flight:destination',null,'air')
    selected=i
    if(i>=0)h.call('action:pin','flight:destination',fields[i].pos,'air',fields[i].name)
  }
  function save(){
    if(current){
      book.highest=max(book.highest,current.high)
      book.distance=min(1e9,book.distance+max(0,current.distance-spent))
      spent=current.distance
    }
    h.save('flight',book)
  }
  function reason(){
    if(!available())return '结束当前活动后再起飞。'
    if(g.active||g.transferring)return '请先下车或下船。'
    if(h.call('venue:inside')||city.inside(w.pos)||w.pos.y>skyLimit)return '请先走出室内，再到开阔处起飞。'
    if(h.call('venue:portal'))return '先离开门口，等门关好再起飞。'
    if(h.call('object:held')||h.call('waters:fishing'))return '先放下手里的物品或收竿。'
    if(h.call('action:fallen')||h.call('wardrobe:fitting')||g.combat?.busy||g.combat?.guard||
      !w.canBoard||!w.grounded||w.swimming)return '请先在平稳的地面或屋顶站好。'
    return ''
  }
  let parked:Flight|undefined,water:Immersion|undefined
  let hull:Airframe|undefined
  const foot=vec(),bail=vec()
  let orbit=0
  function clearStand(){
    if(!hull)return
    if(g.damage)g.damage.removeAircraft(hull)
    else hull.detach()
    hull=undefined
  }
  function park(f:Flight){
    parked=f;f.pitch=f.roll=0;f.landing=f.abandoned=false
    f.velocity.setScalar(0);f.speed=0
    visual.staticPose(f,0)
    hull?.sync(true)
  }
  function doorstep(f:Flight){
    const p=f.position,s=sin(f.yaw),c=cos(f.yaw)
    for(const z of [.27,.02,.51]){
      const x=p.x-1.43*c+z*s,v=p.z+1.43*s+z*c
      const floor=landing(city.space,x,v,p.y,f.yaw,'foot')
      if(floor!==undefined&&abs(floor-p.y)<.36&&!city.space.obstacle(x,floor+.05,v,.31,1.62))
        return foot.set(x,floor,v)
    }
    return null
  }
  function mount(f:Flight,at:Vector3,fieldName=''){
    parked=undefined
    current=f;f.landing=f.abandoned=false
    f.distance=f.crossed=f.age=f.airTime=0
    orbit=0
    low=alt=spent=uiTime=sustained=lastBump=noticeAt=splashAt=0
    saveAt=16
    last.copy(f.position);lastY=f.position.y
    g.presentation?.restore()
    if(w.pos.distanceToSquared(at)>2.56||w.pos.distanceToSquared(f.position)<1.14){
      w.teleport(at.x,at.y,at.z,f.yaw+1.23)
    }
    lens.yaw=f.yaw
    w.motion={state:'idle',time:h.time,dt:1/60,yaw:w.yaw,speed:0,vy:0}
    visual.enter(f,at)
    if(!hull){
      hull=new Airframe(city.space,visual.root!)
      g.damage?.aircraft.push(hull)
    }
    hull.pilot=true;hull.sync(false)
    visual.motion(f,1/60,h.time)
    h.block();h.resume()
    h.cue('door',f.position,.67)
    h.call('friend:react',f.position,'watch',11)
    h.call('progress:discover','flight:heli')
    h.say(fieldName+'云舟直升机 · 登机中　'+key('KeyW')+' 升空　'+key('KeyB')+' 切换视角',2600)
    return true
  }
  function launch(mode:AirMode,fromMenu=false){
    if(mode!=='heli'||current)return false
    const why=reason()
    if(why){h.say(why);return false}
    if(water||parked?.abandoned){h.say('请等待上一架直升机落稳');return false}
    if(hull?.wear.burning){h.say('直升机起火，暂时无法登机');return false}
    if(hull?.wear.wrecked){
      if(hull.wear.blastAge<3.2){h.say('机体已损毁，请稍后重新呼叫');return false}
      clearStand();visual.remove();parked=undefined
    }
    const p=w.pos
    if(parked&&parked.position.distanceToSquared(p)<10){
      const at=doorstep(parked)
      if(at)return mount(parked,at)
    }
    function check(point:Vector3,yaw:number){
      const floor=landing(city.space,point.x,point.z,point.y,yaw,mode)
      if(floor===undefined||abs(floor-point.y)>.29)return
      const f=new Flight(city.space,mode,out.set(point.x,floor+.017,point.z),yaw)
      if(f.valid()&&doorstep(f))return f
    }
    const yaw=lens.yaw,s=sin(yaw),c=cos(yaw)
    const beside=vec(p.x+1.43*c-.27*s,p.y,p.z-1.43*s-.27*c)
    const pad=fields.find(site=>site.pos.distanceToSquared(p)<2.36**2)
    let f=(pad&&check(pad.pos,pad.yaw))??check(beside,yaw)??check(p,yaw),fieldName=''
    if(!f&&fromMenu&&h.free&&!h.pending&&!h.call('heat:state')?.level){
      for(const field of [...fields].sort((a,b)=>a.pos.distanceToSquared(p)-b.pos.distanceToSquared(p))){
        const candidate=check(field.pos,field.yaw)
        if(!candidate||!h.go(field.pos,field.yaw))continue
        f=candidate;fieldName=field.name+' · ';break
      }
    }
    if(!f){h.say('机身或舱门空间不足，请前往平坦空地或停机坪。');return false}
    return mount(f,foot,fieldName)
  }
  function cleanup(returned:boolean,keep=false){
    if(!current)return
    save()
    visual.leave(returned,keep)
    if(hull)hull.pilot=false
    if(!keep)clearStand()
    current=undefined
    choose(-1)
  }
  function leavePilot(f:Flight,point:Vector3,air=false){
    const yaw=f.yaw
    w.teleport(point.x,point.y,point.z,yaw+1.23)
    if(air){w.vel.copy(f.velocity);w.grounded=false}
    cleanup(true,true)
    if(!air)park(f)
    else {f.abandoned=true;f.landing=false;parked=f}
    lens.reset?.(w.yaw)
    h.cue('carOut',point,.56)
    h.block()
  }
  function stow(){
    const f=current
    if(!f)return true
    if(!f.grounded||visual.move){h.say('请先着陆并完成上下机动作');return false}
    const p=doorstep(f)
    if(!p){h.say('舱门外没有落脚点，请换个位置。');return false}
    leavePilot(f,p)
    return true
  }
  function request(){
    const f=current
    if(!f||visual.move)return
    if(!f.grounded){
      const p=f.position
      bail.set(p.x-1.66*cos(f.yaw),p.y+.5,p.z+1.66*sin(f.yaw))
      if(city.space.obstacle(bail.x,bail.y,bail.z,.28,1.5)){h.say('舱门外有遮挡');return}
      leavePilot(f,bail,true)
      return
    }
    const at=doorstep(f)
    if(!at){h.say('舱门外没有落脚点，请换个位置。');return}
    if(f.speed>.39){h.say('请等滑橇停稳后下机');return}
    visual.beginDoor(at,true)
    h.cue('door',f.position,.65)
  }
  function travel(i:number){
    if(!h.free||h.task||h.pending||g.transferring||h.call('heat:state')?.level)return
    const field=fields[i]
    const at=parked&&parked.position.distanceToSquared(field.pos)<5.6?doorstep(parked):field.pos
    if(!at||!h.go(at,field.yaw))return
    h.resume()
    h.say('已到'+field.name+' · 按 '+key('KeyE')+' 登机',1820)
  }
  function app(p:Page){
    const f=current
    p.title('空中漫游',f?names[f.mode]+' · '+(f.grounded?'已着陆':f.landing?'自动降落中':'飞行中'):
      '选择空地或屋顶起飞，俯瞰山海经学院')
    if(f){
      if(!visual.move)p.row([f.grounded?'下机':f.landing?'取消降落':'自动降落',()=>{
        if(f.grounded)request();else f.landing=!f.landing
        h.resume()
      },true],['返回飞行',()=>h.resume()])
      p.text('同行乘客 '+visual.passengers+' / 3')
    }else{
      const why=reason()
      if(why)p.text(why)
      p.item('登上直升机','附近优先登上已停放的云舟。重新呼叫会调来同一架直升机。',()=>launch('heli',true),'登机',!!why)
    }
    p.section('飞行操作')
    p.text(key('KeyW')+' 加大升力　'+key('KeyS')+' 下降　'+key('KeyA')+' / '+key('KeyD')+' 左右转向')
    p.text(key('ShiftLeft')+' 前倾　'+key('Space')+' 后仰　鼠标左键左倾　鼠标右键右倾')
    p.text('离地后按住 '+key('KeyW')+' 和 '+key('ShiftLeft')+' 加速，松开前倾再按 '+key('Space')+' 抬头刹车。转弯时配合同侧转向和侧倾。')
    p.text('移动鼠标环顾，按住 '+key('KeyY')+' 保持视角，'+key('KeyB')+' 或 '+key('KeyV')+' 切换驾驶舱。')
    p.text('低空减速后，留意仪表上的降落提示。按 '+key('KeyF')+' 上下机，飞行中按此键会跳机。自动降落保留驾驶位。')
    p.section('停机坪')
    const blocked=!h.free||!!h.pending||!!h.call('heat:state')?.level
    if(blocked&&!f)p.text('活动、预约或追逐中暂时无法直接前往。')
    for(let i=0;i<fields.length;i++){
      const field=fields[i]
      const label=field.pos.y>1?'屋顶 · 高 '+field.pos.y.toFixed(1)+' 米':'地面起降点'
      p.item(field.name,label+' · 距此 '+Math.round(h.pos.distanceTo(field.pos))+' 米',()=>{
        if(!current){travel(i);return}
        choose(selected===i?-1:i);h.resume()
      },f?selected===i?'取消指引':'设为航点':'前往',f?!!h.task||!!h.pending:blocked)
    }
    p.section('飞行记录')
    p.text('最高位置 '+max(book.highest,f?.high??0).toFixed(1)+' 米　飞行 '+Math.round(book.distance+(f?f.distance-spent:0))+' 米　着陆 '+book.landings+' 次')
  }

  h.app('flight','空中漫游','直升机、停机坪和屋顶起降',app)
  h.on('action:fly',()=>current?.mode??'')
  h.on('action:land',stow)
  h.on('flight:recover',()=>{
    if(!current||visual.move)return
    if(current.grounded)request()
    else current.landing=true
  })
  h.on('flight:start',launch)
  h.on('flight:parked',()=>parked&&!parked.abandoned?parked.position:null)
  // Keep the large city collision index out of snapshots shared with HUD,
  // pursuit and audio. Position and velocity remain live, read-only views.
  const state={
    get integrity(){return hull?.wear.integrity??1},get fireLeft(){return hull?.wear.fireLeft??0},
    get mode(){return current?.mode??''},
    get height(){return current?.height??0},
    get speed(){return current?.speed??0},
    get grounded(){return !!current?.grounded},
    get landing(){return !!current?.landing},
    get thrust(){return current?.thrust??0},
    get position(){return current?.position},
    get velocity(){return current?.velocity},
    get yaw(){return current?.yaw??0},
    get transfer(){return visual.move},get pitch(){return current?.pitch??0},
    get roll(){return current?.roll??0},get rpm(){return current?.rpm??0}
  }
  h.on('flight:state',()=>current?state:null)
  h.on('flight:mesh',()=>current?visual.root:undefined)
  h.on('flight:book',()=>({...book,highest:max(book.highest,current?.high??0),
    distance:min(1e9,book.distance+(current?max(0,current.distance-spent):0))}))
  h.on('action:save',()=>{if(current)save()})
  h.on('friend:left',()=>{if(current?.rotor)visual.release()})
  h.on('friend:aboard',()=>current?.rotor?visual.passengers:undefined)
  h.on('friend:seats',()=>current?.rotor?3-visual.passengers:undefined)
  h.on('heat:caught',()=>{if(current)h.call('flight:recover')})
  h.on('venue:cross',()=>{if(current)cleanup(false)})
  h.on('begin',()=>{if(current&&!survival())stow()})

  const board=()=>launch('heli')
  function atPad(){
    if(!h.playable||!available()||g.active||!w.grounded||!w.canBoard||g.transferring)return
    if(water||parked?.abandoned||hull?.wear.burning)return
    if(hull?.wear.wrecked){
      if(hull.wear.blastAge>=3.2&&fields.some(p=>p.pos.distanceToSquared(w.pos)<2.36**2)){
        if(h.hit('KeyF'))board()
        else h.offer('呼叫直升机',board,41)
      }
      return
    }
    if(parked&&parked.position.distanceToSquared(w.pos)<10&&!reason()){
      const point=doorstep(parked)
      if(point&&point.distanceToSquared(w.pos)<2.44){
        if(h.hit('KeyF')){board();return}
        h.offer('登上直升机 · '+key('KeyF'),board,55)
      }
      return
    }
    for(let i=0;i<fields.length;i++){
      if(fields[i].pos.distanceToSquared(w.pos)<2.36**2){
        if(h.hit('KeyF')){board();return}
        h.offer('登上直升机',board,41)
        return
      }
    }
  }
  function touch(f:Flight){
    book.landings=min(1e7,book.landings+1)
    const gentle=f.touchSpeed<2.47
    h.cue('flight:land',f.position,clamp(.27+.1*f.touchSpeed,.3,1))
    if(f.crossed>21||f.position.y-lastY>4.6){
      const value=Math.round(f.crossed),points=gentle?145:78
      h.call('action:score','fly',points,gentle?'平稳着陆':'完成着陆',f.position,value)
      h.call('progress:award','flight:'+f.mode,names[f.mode]+'航程',value,'单次飞行 · 米')
    }
    for(let i=0;i<fields.length;i++){
      const field=fields[i]
      if(f.position.distanceToSquared(field.pos)>2.69**2)continue
      if(i===selected)choose(-1)
      if(h.call('progress:discover','flight:pad'+i))h.call('action:notice','抵达'+field.name,'停机坪已记录')
      break
    }
    lastY=f.position.y;f.crossed=0
    uiTime=0
    save()
  }
  function feedback(f:Flight,dt:number){
    const p=f.position
    if(!f.grounded){
      const moved=hypot(p.x-last.x,p.z-last.z)
      if(f.height>.6&&f.height<3.8&&f.speed>9.3&&!f.blocked)low+=moved
      else low=max(0,low-dt*11)
      if(low>47){low=0;h.call('action:score','fly',123,'低空掠过',p,f.speed)}
      if(alt<2&&p.y>=(alt?72:34)){
        h.call('action:score','fly',alt?181:83,alt?'高空巡航':'越过屋脊',p,p.y)
        alt++
      }
      if(f.age>=splashAt&&f.floor===WATER&&f.height<5.3){
        g.studio.splash(p.x,p.z,.84)
        splashAt=f.age+.174
      }
    }
    last.copy(p)
    if(f.impact>3.6&&f.age>lastBump){
      h.cue('flight:bump',p,min(1,f.impact*.081))
      h.call('world:alert',p,min(.71,f.impact*.045))
      lastBump=f.age+.64
    }
    sustained=f.blocked?sustained+dt:0
    if(f.blocked&&f.landing&&f.velocity.y>=-.02){
      f.landing=false
      h.say('落点受阻，已悬停。请换一处平地或屋顶。',2070)
      uiTime=0
    }else if(f.blocked&&f.age>=noticeAt&&sustained>.08){
      h.say(p.y>=skyLimit-.01?'已到飞行高度上限':f.floor===WATER&&f.height<1?'水面无法着陆，请飞向岸边':'前方有遮挡，请调整方向或高度',1510)
      noticeAt=f.age+3
    }
    hull?.collision(f.impact)
    if(f.landed){hull?.collision(f.touchSpeed,true);touch(f)}
    if(f.landing&&f.grounded)f.landing=false
    if(f.age>=saveAt){save();saveAt=f.age+16}
    if(selected>=0&&!h.task&&!h.pending)h.target(fields[selected].pos,fields[selected].name)
    if(f.age>=uiTime){
      uiTime=f.age+.084
      readout=names[f.mode]+' · 离地 '+f.height.toFixed(1)+' 米 · '+Math.round(f.speed*3.6)+' 公里/时'
      if(!f.grounded&&f.height<16&&f.speed<8)readout+=visual.canLand?' · 可降落':' · 不宜降落'
      const F=key('KeyF'),up=key('KeyW')
      hint=f.grounded?up+' 升空　'+F+' 下机':f.landing?'自动降落中　'+up+' 取消':
        up+'/'+key('KeyS')+' 升降　'+key('KeyA')+'/'+key('KeyD')+' 转向　'+key('ShiftLeft')+'/'+key('Space')+' 前倾/后仰　鼠标左/右键侧倾'
    }
    h.status(readout,hint,f.rpm,53)
  }
  const idle:Command={yaw:0,forward:0,side:0,lift:0}
  const ripple=(x:number,z:number,k:number)=>g.studio.splash(x,z,k)
  function flood(f:Flight){
    const p=f.position
    if(current){
      w.teleport(p.x-1.62*cos(f.yaw),WATER-1.02,p.z+1.62*sin(f.yaw),f.yaw)
      cleanup(true,true)
      lens.reset?.(f.yaw)
      h.block()
    }
    clearStand();parked=undefined
    visual.staticPose(f,0)
    if(visual.root)water=new Immersion(visual.root,f.velocity,2.67)
    ripple(p.x,p.z,1);h.cue('splash',p,1)
  }
  h.on('flight:orbit',()=>{if(current&&!visual.move)orbit=1.36})
  h.on('care:clearAircraft',()=>{
    if(!current&&parked&&hull?.wear.disabled){
      clearStand();parked=undefined;visual.remove()
    }
  })
  h.on('flight:repair',()=>{
    if(!hull)return
    hull.wear.reset()
    visual.broken(false)
  })
  function tick(dt:number,t:number){
    if(hull?.wear.wrecked){
      visual.broken(true)
      if(current){
        const f=current,p=f.position
        const at=f.grounded&&doorstep(f)||bail.set(p.x-1.83*cos(f.yaw),p.y+.42,p.z+1.83*sin(f.yaw))
        leavePilot(f,at,!f.grounded)
        if(!h.task)h.call('care:injury',100,'飞行事故')
        h.say('直升机已损毁',2060)
        return
      }
    }
    if(water&&water.update(dt,ripple)){visual.remove();water=undefined}
    if(parked&&hull?.wear.wrecked&&hull.wear.blastAge>34&&parked.position.distanceToSquared(w.pos)>82**2){
      clearStand();parked=undefined;visual.remove()
    }
    if(parked){
      const p=parked
      if(p.abandoned){
        p.step(dt,idle)
        visual.staticPose(p,0);hull?.sync(false)
        hull?.collision(p.impact)
        if(p.landed)hull?.collision(p.touchSpeed,true)
        if(p.flooded){flood(p);return}
        if(p.grounded){h.cue('flight:land',p.position,.87);park(p)}
      }else p.rpm=max(0,p.rpm-dt*.387)
    }
    const f=current
    if(!f){atPad();return}
    if(g.active||g.transferring||h.call('venue:inside')){cleanup(false);return}
    if(!available()||h.call('editor:active')){
      if(f.grounded&&!visual.move){stow();return}
      f.landing=true
    }
    if(!h.playable)return
    if(survival())h.use('KeyF','ShiftLeft','Space','BankLeft','BankRight','ControlLeft','KeyZ','KeyY','KeyX','KeyO','Mouse0','KeyI')
    else h.block()
    if(h.hit('KeyF')&&!visual.move){request();if(!current)return}
    if(visual.move){
      const was=visual.phase
      const done=visual.advanceDoor(dt)
      if(done){
        const at=doorstep(f)
        if(at){leavePilot(f,at);return}
        visual.move=1
      }
      if(visual.move===1&&visual.phase>.51)f.rpm=min(.75,f.rpm+dt*.87)
      if(visual.move===-1)f.rpm=max(0,f.rpm-dt*.44)
      if(was<.6&&visual.phase>=.6)h.cue('flight:start',f.position,.92)
      if(was<.96&&visual.phase>=.96)h.cue('carIn',f.position,.68)
      h.status('云舟直升机',visual.move<0?'正在下机':'正在登机',visual.move<0?1-visual.phase:visual.phase,53)
      return
    }
    const down=(k:string)=>Number(h.down(k))
    controls.yaw=down('KeyA')-down('KeyD')
    controls.forward=down('ShiftLeft')-down('Space')
    controls.side=down('BankRight')-down('BankLeft')
    controls.lift=down('KeyW')-down('KeyS')
    controls.wind=h.call<Weather|undefined>('action:storm')?.wind
    controls.gravity=h.call<{gravity?:number}|undefined>('action:flags')?.gravity
    if(controls.lift>0||controls.forward||controls.side||controls.yaw)f.landing=false
    const prev=f.yaw
    f.step(dt,controls)
    if(f.flooded){flood(f);return}
    orbit=max(0,orbit-dt)
    visual.follow(f,dt,prev,orbit>0||h.down('KeyY'))
    feedback(f,dt)
  }
  function frame(dt:number){
    const camera=g.studio.camera
    if(current)visual.frame(current,dt)
    else if(parked)visual.staticPose(parked,dt)
    for(let i=0;i<fields.length;i++){
      const p=fields[i].pos,within=p.distanceToSquared(camera.position)<128**2
      let marker=markers[i]
      if(!marker&&within){
        marker=markers[i]=markers.find(Boolean)?.clone()??pad(city)
        marker.name=fields[i].name
        marker.position.copy(p);marker.position.y+=.055
        g.studio.scene.add(marker)
      }
      if(marker)marker.visible=within
    }
  }
  function leave(){
    if(!current)return
    const f=current
    cleanup(false,true)
    if(f.grounded)park(f)
    else {f.abandoned=true;f.landing=false;parked=f}
  }
  return {tick,
    after(dt,t){if(current){visual.place(current);hull?.sync(false);visual.motion(current,dt,t)}},
    pose(_dt,t){if(current)visual.pose(current,t)},
    frame,leave,reset(){cleanup(false);clearStand();parked=undefined;water=undefined;visual.remove()}
  }
}
