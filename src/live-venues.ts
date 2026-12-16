import type {Campus,Module,Page} from './campus-api'
import type {City} from './city'
import type {Vector3} from 'three'
import {PI,abs,cos,hypot,sin,smooth,vec,type Pt} from './math'
import {districts} from './districts'
import {registerVenues,venueAt,venueById,venueByTag,venues,type Venue} from './venue-plans'
import {shopfronts,VenueAtmosphere,type Interior,type Stop} from './venue-decor'
import {buildInterior} from './venue-rooms'
import {depth,across,through,turnDoor,doorHeight,doorWidth,ends,type DoorView,type DoorEnd} from './venue-door'
import type {Gate} from './venue-door-art'
export {registerVenues}

type Landing=[number,number,number,number]
// Objective queries may happen while an entirely different floor is visible
// through a doorway. They must never build or evict an interior.
const desks:Record<string,[number,number]>={
  clinic:[0,-1.65],station:[0,-1.65],impound:[0,-1.65],
  kitchen:[0,.2],alchemy:[0,1.23],mart:[0,-2.25],home:[-4.142,3.014],photo:[-3.784,2.577],
  clothes:[0,-2.392],furniture:[0,-3.329],gym:[4.127,10.338],arcade:[-3.228,-2.49],
  tea:[0,-3.453],dealer:[0,-3.738],workshop:[0,-3.738],garage:[3.51,9.852]
}
const at=(v:Venue,x:number,z:number):Pt=>[v.center[0]+x,v.center[1],v.center[2]+z]
function removeGroup<T>(all:T[],items:T[]){
  if(!items.length)return
  // Keep additions made by other systems, including the home decorator.
  const i=all.lastIndexOf(items[0])
  if(i>=0&&items.every((item,j)=>all[i+j]===item))all.splice(i,items.length)
  else for(const item of items){
    const j=all.lastIndexOf(item)
    if(j>=0)all.splice(j,1)
  }
}

/** Only the active floor participates in collision, room sounds, weather,
 * camera and seating. Index exactly the same bodies as the local space. */
function attach(city:City,r:Interior){
  const {v,space,props,group}=r
  const entry={tag:v.tag,w:v.w,d:v.d,h:v.h,g:r.g}
  city.interiors.push(entry)
  for(const b of space.all)b.name='venue:'+v.id
  city.space.all.push(...space.all)
  for(const [key,bodies] of space.grid){
    const cell=city.space.grid.get(key)
    if(cell)cell.push(...bodies)
    else city.space.grid.set(key,bodies.slice())
  }
  city.actions.push(...props.actions)
  city.interactives.add(group)
  return ()=>{
    group.removeFromParent()
    removeGroup(city.interiors,[entry])
    removeGroup(city.actions,props.actions)
    removeGroup(city.space.all,space.all)
    for(const [key,bodies] of space.grid){
      const cell=city.space.grid.get(key)
      if(!cell)continue
      removeGroup(cell,bodies)
      if(!cell.length)city.space.grid.delete(key)
    }
  }
}
function street(city:City,v:Pick<Venue,'door'|'yaw'>):Landing|undefined{
  const [x,y,z]=v.door,c=cos(v.yaw),s=sin(v.yaw)
  // Check both sides of a doorway in case a scooter, parked car or crate
  // was left on the usual landing. Never push the actor out into water.
  for(const forward of [0,.59,1.21,1.93]){
    for(const side of [0,.69,-.69,1.23,-1.23,1.93,-1.93]){
      const u=x+s*forward+c*side,w=z+c*forward-s*side
      const hit=city.space.ground(u,w,y+.276,undefined,false)
      if(!hit.body||abs(hit.height-y)>.311||hit.body.feature==='prop'||
        city.space.obstacle(u,hit.height+.011,w,.324,1.769))continue
      const focus=vec(u,hit.height+1.22,w),back=vec()
      let yaw=v.yaw,score=-Infinity
      // On the quays the wall is close behind and the water is immediately
      // ahead. Look along the pavement when a straight exit is unsafe.
      for(const angle of [0,1.16,-1.16,1.385,-1.385,PI/2,-PI/2]){
        const a=v.yaw+angle,i=sin(a),j=cos(a)
        const end=city.space.ground(u+i*2.41,w+j*2.41,hit.height+.26,undefined,false)
        if(!end.body||abs(end.height-hit.height)>.31)continue
        const ahead=city.space.cameraDistance(focus,back.set(i,0,j),3.33)
        const room=city.space.cameraDistance(focus,back.set(-i,.113,-j),3.33)
        const value=ahead+room-abs(angle)*.415
        if(value>score){score=value;yaw=a}
      }
      return [u,hit.height,w,yaw]
    }
  }
}

export default function(h:Campus):Module{
  const {g}=h,{city}=g
  registerVenues(city)
  g.life?.staff?.shopsReady()
  const {front,gates,leaves}=shopfronts(city,venues)
  const legacy=city.interiors.slice()
  let active:Interior|undefined,prepared:Interior|undefined,viewing:Interior|undefined
  let detach:(()=>void)|undefined
  let air:VenueAtmosphere|undefined
  let near:Venue|undefined,spot:Stop|undefined
  let chosen:string|undefined
  let outdoorFar:number|undefined
  let portal:{r:Interior;view:DoorView;street:Gate;opening:boolean;phase:number}|undefined
  const point=vec(),ray=vec()
  let nextNotice=0
  // Cull the island below the room. While the door is open, the renderer
  // applies the range for each side independently and restores this lens.
  function clipping(v?:Venue){
    const camera=g.studio.camera
    if(!camera?.isPerspectiveCamera)return
    if(v){
      outdoorFar??=camera.far
      camera.far=Math.min(outdoorFar,hypot(v.w,v.d,v.h)+4)
    }else{
      if(outdoorFar===undefined)return
      camera.far=outdoorFar
      outdoorFar=undefined
    }
    camera.updateProjectionMatrix()
  }
  function load(v:Venue){
    if(active?.v===v)return active
    if(portal?.r.v===v)return portal.r
    if(prepared?.v===v)return prepared
    if(prepared!==portal?.r)prepared?.dispose()
    return prepared=buildInterior(city,v)
  }
  function show(r:Interior,inside:boolean){
    g.life?.staff?.view(r,inside)
    if(!r.group.parent)city.interactives.add(r.group)
    r.group.visible=inside
    if(!portal)leaves.show(r.group,r.gate)
    air??=new VenueAtmosphere(city)
    if(air.group.parent!==r.group)r.group.add(air.group)
    air.draw(r,h.time)
  }
  function preview(r?:Interior){
    if(viewing===r)return
    if(viewing)h.call('venue:hide',viewing.v.id)
    viewing=r
    if(r)h.call('venue:view',r.v.id,r.group)
  }
  function hide(r:Interior){
    g.life?.staff?.hide(r)
    if(viewing===r)preview()
    air?.group.removeFromParent()
    leaves.hide()
    r.group.removeFromParent()
    if(prepared&&prepared!==r)r.dispose()
    else prepared=r
  }
  function changeFloor(next:Interior|undefined,crossing:boolean){
    const old=active
    if(next===old){
      if(next&&outdoorFar===undefined)clipping(next.v)
      return
    }
    if(crossing&&next)preview()
    if(old){
      h.call('venue:leave',old.v.id,crossing)
      detach?.()
      detach=undefined
      if(!crossing)hide(old)
    }
    active=next
    if(portal)portal.view.inside=!!active
    clipping(next?.v)
    front.visible=!active
    near=spot=undefined
    if(old&&crossing){
      show(old,false)
      preview(old)
    }
    if(next){
      if(prepared===next)prepared=undefined
      show(next,true)
      detach=attach(city,next)
      h.call('venue:enter',next.v.id,crossing)
    }
  }
  function fraction(phase:number){
    if(!portal)return
    const {view,street,r}=portal
    portal.phase=phase
    view.fraction=smooth(0,1,phase)
    leaves.move(street,r.gate,view.fraction)
    if(!phase&&!portal.opening){
      if(!active)hide(r)
      portal=undefined
    }
  }
  function closeNow(){
    if(!portal)return
    portal.opening=false
    fraction(0)
  }
  function beginOpen(v:Venue){
    if(portal?.r.v===v){portal.opening=true;return}
    closeNow()
    const r=load(v),street=gates[venues.indexOf(v)]
    if(!active)show(r,false)
    portal={r,street,opening:true,phase:0,view:{
      outside:street.end,room:r.gate.end,inside:!!active,width:doorWidth,
      height:doorHeight,fraction:0,id:v.id,group:r.group,front
    }}
    if(!active)preview(r)
  }
  function prepare(x:number,y:number,z:number){
    const v=venueAt(x,y,z)
    point.set(x,y,z)
    // Restore a save made while straddling the open sill without closing a
    // panel through the capsule. Ordinary arrivals use the closed doors.
    const inGate=(end:DoorEnd)=>abs(y-end.floor[1])<1.35&&abs(depth(end,point))<.341&&
      abs(across(end,point))<doorWidth/2-.174
    const opening=v?inGate(ends(v).room)?v:undefined:venues.find((_,i)=>inGate(gates[i].end))
    closeNow()
    changeFloor(v?load(v):undefined,false)
    if(opening){beginOpen(opening);fraction(1)}
  }
  function landing(v:Venue,x=v.id==='photo'?1.98:0,z=v.d/2-3.5,yaw=PI):Landing|undefined{
    if(!Number.isFinite(x+z+yaw)||abs(x)>v.w/2||abs(z)>v.d/2)return
    const room=load(v)
    for(const dz of [0,-.56,.56,-1.13,1.13]){
      for(const dx of [0,.57,-.57,1.14,-1.14]){
        if(abs(x+dx)>v.w/2-.532||abs(z+dz)>v.d/2-.532)continue
        const [u,y,w]=at(v,x+dx,z+dz)
        const hit=room.space.ground(u,w,y+.278)
        if(!hit.body||hit.body.feature!=='ground'||abs(hit.height-y)>.255)continue
        if(room.space.obstacle(u,hit.height+.012,w,.35,1.777)||
          city.space.obstacle(u,hit.height+.012,w,.35,1.777))continue
        return [u,hit.height,w,yaw]
      }
    }
  }
  function jump(p:Landing|undefined){
    if(!p||!h.go([p[0],p[1],p[2]],p[3]))return false
    h.cue('door',h.pos)
    return true
  }
  function go(id:string,x?:number,z?:number,yaw?:number){
    const v=venueById(id)
    return !!v&&jump(landing(v,x,z,yaw))
  }
  function exit(){
    if(!active)return false
    if(jump(street(city,active.v)))return true
    h.say('门外暂时被占用，可以从地图前往其他地点')
    return false
  }
  h.on('venue:inside',()=>active?.v.id??'')
  h.on('venue:door',(id:string)=>venueById(id)?.door.slice())
  h.on('venue:center',(id:string)=>venueById(id)?.center.slice())
  h.on('venue:desk',(id:string)=>{
    const v=venueById(id)
    if(!v)return
    const desk=desks[id]
    if(desk)return at(v,...desk)
  })
  h.on('venue:portal',()=>portal?.view)
  h.on('venue:ray',(source:DoorEnd,origin:Vector3,dir:Vector3,length:number)=>{
    if(!portal||length<=0)return length
    const a=source.yaw,d=-(dir.x*sin(a)+dir.z*cos(a))
    if(d<1e-6)return length
    const start=Math.max(0,depth(source,origin)/d)
    if(start>=length)return length
    const {view,r}=portal
    const outside=source===view.outside||source.floor[1]<80
    const target=outside?view.room:view.outside,space=outside?r.space:city.space
    through(point.copy(origin).addScaledVector(dir,start),source,target)
    turnDoor(ray.copy(dir),source,target)
    return Math.min(length,start+space.cameraDistance(point,ray,length-start))
  })
  h.on('venue:prepare',prepare)
  h.on('venue:landing',(name:string)=>{
    const v=venueByTag(name)
    if(v)return landing(v)
  })
  h.on('venue:go',go)
  h.on('venue:exit',exit)

  function held(view:DoorView){
    const p=g.walker.pos,end=view.inside?view.room:view.outside
    const nearSill=abs(depth(end,p))<.508&&abs(across(end,p))<doorWidth/2+.213&&
      abs(p.y-end.floor[1])<doorHeight
    return nearSill||!!h.call('venue:hold-camera')||!!h.call('venue:hold-company')
  }
  function toggle(){
    if(!near)return
    if(portal?.r.v===near&&portal.opening){
      if(held(portal.view)){h.say('先离开门槛，再关门');return}
      portal.opening=false
    }else beginOpen(near)
    h.cue('door',h.pos)
  }
  function animate(dt:number){
    if(!portal)return
    const {view,phase}=portal,p=g.walker.pos
    const end=view.inside?view.room:view.outside
    if(portal.opening){
      const [x,y,z]=end.floor
      if((x-p.x)**2+(z-p.z)**2+(y-p.y)**2>36&&!held(view))portal.opening=false
    }else if(held(view))portal.opening=true
    const n=portal.opening?Math.min(1,phase+dt*2.28):Math.max(0,phase-dt*1.82)
    if(n!==phase||!n)fraction(n)
  }
  function cross(){
    if(!portal||!portal.view.fraction||g.active||g.transferring)return
    const {view,r}=portal,entering=!view.inside
    const from=entering?view.outside:view.room,to=entering?view.room:view.outside
    const w=g.walker,p=w.pos,z=depth(from,p)
    if(z>=0||z<-.58||abs(across(from,p))>=doorWidth/2||
      p.y<from.floor[1]-.26||p.y>from.floor[1]+doorHeight)return
    // A blocked destination is a wall for this tick, never a search for a
    // substitute landing. Carry sub-frame overshoot through on success.
    const target=through(point.copy(p),from,to)
    const space=entering?r.space:city.space
    const blocked=abs(across(from,p))+.244>doorWidth*view.fraction/2||
      space.obstacle(target.x,target.y+.017,target.z,.243,1.549)
    if(blocked){
      p.x+=sin(from.yaw)*(.007-z);p.z+=cos(from.yaw)*(.007-z)
      if(h.time>nextNotice&&view.fraction===1){
        nextNotice=h.time+3
        h.say('门口被挡住了，往旁边让一让')
      }
      return
    }
    p.copy(target)
    changeFloor(entering?r:undefined,true)
    h.call('venue:cross',from,to,view)
  }
  function portrait(){
    if(!go('photo',0,-2.4,0)||!active)return
    const {x,y,z}=active.g,camera=g.studio.camera
    camera.position.set(x,y+1.316,z+.64)
    camera.lookAt(x,y+.983,z-2.4)
    g.mode('photo')
  }
  function use(stop?:Stop){
    if(!active)return
    const {id}=active.v
    if(g.life?.staff?.closed?.(id)){
      h.say(active.v.tag+' · 暂停营业')
      return
    }
    if(id==='clinic'||id==='station'||id==='impound'){
      h.call('care:service',id)
      return
    }
    if(stop?.key==='portrait'){portrait();return}
    if(stop?.key==='rest'){
      h.hour(7)
      if(!h.call('care:service','rest'))h.say('休息好了，早上七点了')
      return
    }
    if(id==='gym'){h.open('sports');return}
    h.call('venue:use',id,stop?.key??'main')
  }
  const useNearest=()=>use(spot)
  const entryNames:Record<string,string>={
    '六和阁大厅':'推开六和阁大门','六和阁观景层':'推开六和阁大门',
    '丹鼎观测室':'推开研究所北门','炼丹术研究所':'推开研究所北门',
    '鱼跃面馆':'推开面馆门','梅花园教室':'推开教室门','玄武珍藏馆':'推开玄武珍藏馆大门'
  }
  function openCard(tag:string,p:Page){chosen=chosen===tag?undefined:tag;p.refresh()}
  function draw(p:Page){
    const v=active?.v,free=h.free
    p.title('校园场馆','共 '+(legacy.length+venues.length)+' 处室内。靠近按 '+g.input.label('KeyE')+' 开门，走过门槛即可进出。点选地点可查看路线。')
    if(!free)p.text('结束当前活动后就可以自由前往。')
    if(v){
      p.section('你在'+v.tag)
      const closed=g.life?.staff?.closed?.(v.id)
      p.text(closed?'店员已暂停服务，暂时无法办理业务。':v.hint)
      p.row([closed?'暂停营业':v.service,()=>use(),false,!free||closed],['快速到门外',()=>{if(exit())h.resume()},false,!free])
    }
    const origin=v?.door??h.pos.toArray()
    const dist=(a:Venue)=>hypot(origin[0]-a.door[0],origin[2]-a.door[2])
    p.section('店铺和场馆 · 由近到远')
    for(const item of venues.slice().sort((a,b)=>dist(a)-dist(b))){
      if(v===item)continue
      const chosenNow=chosen===item.tag
      p.item(item.tag,item.district+' · '+item.service,()=>openCard(item.tag,p),Math.round(dist(item))+' 米')
      if(!chosenNow)continue
      p.text(item.hint)
      const guided=g.map.guide.same({at:item.door,name:item.tag})
      p.row(['快速传送',()=>{
        if(go(item.id)){g.map.guide.clear();h.resume();h.say(item.tag+'　'+item.hint,3200)}
      },false,!free],['到门口',()=>{
        const dest=street(city,item)
        if(dest){
          dest[3]=item.yaw+PI
          if(jump(dest)){g.map.guide.clear();h.resume();return}
        }
        h.say('门外有人或车辆停靠，请稍后再来')
      },false,!free],[guided?'取消导航':'步行导航',()=>{
        if(guided){g.map.guide.clear();p.refresh();return}
        h.call('guide',item.door,item.tag)
        h.resume()
      },guided,!free])
    }
    p.section('学院建筑')
    for(const room of legacy){
      const {tag}=room,index=Math.max(0,districts.findIndex(d=>d.rooms.includes(tag)))
      p.item(tag,city.spots[index].name,()=>openCard(tag,p),city.inside(h.pos)===room?'所在位置':'路线')
      if(chosen!==tag)continue
      const name=tag,target=room.g.p(0,0,0)
      const guided=g.map.guide.same({at:target,name})
      p.text(
        tag==='六和阁观景层'?'从正门入阁，绕过浑天仪到后厅。开电梯门走进轿厢，再按 '+g.input.label('KeyE')+' 上楼。':
        tag==='丹鼎观测室'?'从研究所北门进入，穿过大厅到临水门一侧，沿木楼梯上楼，到平台左转开门。':
        tag==='六和阁大厅'?'沿正阶登上平台，推开两扇朱门后进入大厅。':
        tag==='炼丹术研究所'?'从北门、西门或临水门步行进出。':
        tag==='梅花园教室'?'东侧和庭院各有一扇门，均通往教室中间的过道。':
        tag==='鱼跃面馆'?'面馆前后两扇木门均可通行。':'沿台阶上到正厅，正中和两侧都能通行。')
      p.row(['快速传送',()=>g.travel(index,tag),false,!free],['到门口',()=>{
        const entry=city.actions.find(a=>a.kind==='door'&&a.name===entryNames[tag])
        if(!entry)return
        const {pos,yaw}=entry
        const dest=street(city,{door:[pos.x+sin(yaw)*1.56,pos.y,pos.z+cos(yaw)*1.56],yaw})
        if(dest&&jump([dest[0],dest[1],dest[2],yaw+PI])){
          g.map.guide.clear();h.resume()
          if(tag==='丹鼎观测室'||tag==='六和阁观景层')h.call('guide',target,name)
        }else h.say('门口暂时被占用，可用步行导航')
      },false,!free],[guided?'取消导航':'步行导航',()=>{
        if(guided){g.map.guide.clear();p.refresh();return}
        h.call('guide',target,name);h.resume()
      },guided,!free])
    }
  }
  h.app('venues','校园场馆','店铺、医务室、执勤所、保管场与室内导览',draw)

  function tick(dt:number){
    animate(dt)
    g.life?.staff?.conditions?.(h.call<{level:number}|undefined>('heat:state')?.level??0,
      !!g.studio.u?.blackout?.value)
    if(!h.playable||g.active||!g.walker.canBoard||h.task&&!h.task.travel)return
    const p=h.pos
    near=spot=undefined
    if(!active){
      if(p.y<-.36||p.y>1.05)return
      for(let i=0;i<venues.length;i++){
        const v=venues[i],end=gates[i].end
        const dx=p.x-end.floor[0],dz=p.z-end.floor[2]
        if(dx*dx+dz*dz>2.344**2||abs(p.y-end.floor[1])>.407)continue
        if(depth(end,p)<-.085||abs(across(end,p))>1.615)continue
        near=v
        h.offer(portal?.r.v===v&&portal.opening?'关门 · '+v.tag:'开门 · '+v.tag,toggle,61)
        break
      }
      return
    }
    const {v,stops}=active
    if(abs(p.y-v.center[1])>1.19)return
    const dx=p.x-v.center[0],dz=p.z-active.gate.end.floor[2]
    if(dx*dx+dz*dz<2.213**2&&abs(dx)<1.615){
      near=v
      h.offer(portal?.opening?'关门 · '+v.tag:'开门 · 通往'+v.district,toggle,61)
      return
    }
    if(g.map.guide.goal&&!h.task){
      h.target(at(v,0,v.d/2-.731),'出门后继续导航')
    }
    let best=Infinity
    for(const s of stops){
      const d=(s.x-p.x)**2+(s.z-p.z)**2
      if(d<=s.radius*s.radius&&d<best){best=d;spot=s}
    }
    if(spot)h.offer(g.life?.staff?.closed?.(v.id)?'暂停营业':spot.text,useNearest,best<.93?56:45)
  }
  return {tick,
    frame(_dt,t){
      const r=active??portal?.r
      r?.animate(t)
      if(r&&(r.props.particles.length||r.v.id==='arcade'))air?.draw(r,t)
    },
    after(){
      cross()
      // Walker can also recover directly to a previous outdoor foothold.
      if(active&&h.pos.y<80)prepare(h.pos.x,h.pos.y,h.pos.z)
    },
    reset(){
      // Resetting props preserves the room and its stable floor.
      if(portal&&!held(portal.view))closeNow()
      clipping()
      chosen=undefined
    }
  }
}
