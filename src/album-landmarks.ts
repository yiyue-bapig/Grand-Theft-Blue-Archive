import type {Campus} from './campus-api'
import type {Scenic} from './city'
import type {Vector3} from 'three'
import {abs,atan2,cos,hypot,max,min,sin,vec} from './math'
import {available,condition,frames} from './album-book'

type Spot={index:number;view:Scenic;eye:Vector3;at:Vector3;target:Vector3}
export function places(h:Campus){
  const {space,scenes}=h.g.city,list:Spot[]=[]
  for(const [index,[name]] of frames.entries()){
    const view=scenes.find(v=>v.name===name)
    if(!view)continue
    const eye=vec(...view.eye),target=vec(...view.target)
    // A saved view may be a metre above a slope, or directly over a bench.
    // Find nearby ground with room for a full-height pedestrian, not a prop.
    let at:Vector3|undefined
    for(const r of [0,.65,1.35,2.25,3.2,4.1]){
      for(let i=0;i<(r?12:1);i++){
        const x=eye.x+sin(i*Math.PI/6)*r,z=eye.z+cos(i*Math.PI/6)*r
        const {height:y,body}=space.ground(x,z,eye.y-.46,undefined,false)
        if(!body||y< -1||eye.y-y>4.35||body.feature==='prop'||body.feature==='rail'||body.feature==='tree'||
          space.obstacle(x,y+.16,z,.34,1.5))continue
        at=vec(x,y,z)
        break
      }
      if(at)break
    }
    if(at)list.push({index,view,eye,at,target})
  }
  return list
}

const rel=vec(),ray=vec()
export function judge(h:Campus,s:Spot){
  const {studio,city,climate}=h.g,cam=studio.camera
  const eye=s.eye,d=eye.distanceTo(cam.position)
  if(!available(s.index,studio.hour,climate.mode))return {score:0,hint:'等待'+condition(s.index)}
  cam.updateMatrixWorld()
  if(d>8){
    rel.copy(eye).applyMatrix4(cam.matrixWorldInverse)
    const hint=abs(rel.y)>max(abs(rel.x),abs(rel.z))?(rel.y>0?'升高':'下降'):
      abs(rel.x)>abs(rel.z)?(rel.x>0?'向右平移':'向左平移'):rel.z>0?'后退':'向前'
    return {score:0,hint:'靠近机位 · '+hint+' '+Math.ceil(d)+' 米'}
  }
  rel.copy(s.target).applyMatrix4(cam.matrixWorldInverse)
  if(rel.z>=-.1)return {score:0,hint:rel.x<0?'向左回头':'向右回头'}
  rel.applyMatrix4(cam.projectionMatrix)
  const off=hypot(rel.x,rel.y)
  if(off>.48){
    const hint=abs(rel.y)>abs(rel.x)?(rel.y>0?'抬高镜头':'压低镜头'):(rel.x>0?'向右转':'向左转')
    return {score:0,hint:'对准主体 · '+hint}
  }
  const delta=cam.fov-s.view.fov
  if(abs(delta)>24)return {score:0,hint:delta>0?'拉近镜头':'拉远镜头'}
  ray.subVectors(s.target,cam.position)
  const depth=ray.length()
  if(depth<.85)return {score:0,hint:'往后退几步'}
  const reach=min(depth*.62,9)
  if(city.space.cameraDistance(cam.position,ray.normalize(),reach)<reach-.36)return {score:0,hint:'前方有遮挡 · 平移找空隙'}
  const score=Math.round(100-16*d/8-27*off/.48-9*abs(delta)/24)
  return {score,hint:'构图就绪 · '+score+' 分 · 按快门收集'}
}

export class Landmarks{
  private entries?:Spot[]
  private focus?:Spot
  private marker?:HTMLElement
  private update=0
  private label=''
  private report=''
  private notice=0
  constructor(private h:Campus){}
  get all(){return this.entries??=places(this.h)}
  get selected(){return this.focus?.index}
  stop(){
    if(this.focus)this.h.call('guide:clear',this.focus.view.name)
    this.focus=undefined
  }
  visit(index:number,travel:boolean){
    if(!this.h.free)return false
    this.stop()
    const set=places(this.h),s=set.find(x=>x.index===index)
    if(!s){this.h.say('机位被占用，请稍后再试');return false}
    this.entries=set
    if(travel){
      const a=s.at,q=s.target,yaw=atan2(q.x-a.x,q.z-a.z)
      if(!this.h.go(a,yaw))return false
      this.h.g.lens.reset(yaw,-atan2(q.y-a.y-1.36,hypot(q.x-a.x,q.z-a.z)))
    }else this.h.call('guide',s.at,s.view.name)
    this.focus=s
    this.h.resume()
    return true
  }
  private near(){
    const {h}=this
    let best=12**2,current:Spot|undefined
    for(const s of this.all){
      const d=h.pos.distanceToSquared(s.at)
      if(d<best){current=s;best=d}
    }
    return current
  }
  private current(){return this.focus??this.near()}
  tick(){
    const h=this.h,s=this.focus
    if(!s||!h.free||!h.playable)return
    const near=s.at.distanceToSquared(h.pos)<10**2
    h.target(s.at,s.view.name)
    if(near){
      h.status('取景 · '+s.view.name,condition(s.index)+' · '+h.g.input.label('KeyP')+' 打开摄影',undefined,36)
      if(!h.g.active)h.offer('取景 · '+s.view.name,()=>h.g.mode('photo'),33)
    }
  }
  shot(){
    const selected=this.current()
    if(!selected)return
    const grade=judge(this.h,selected)
    if(!grade.score)return
    if(selected===this.focus)this.stop()
    return {title:selected.view.name,index:selected.index,score:grade.score}
  }
  feedback(text:string){
    this.report=text;this.notice=performance.now()+2800;this.update=0
  }
  frame(){
    const h=this.h
    if(!h.g.lens.photo||h.task||h.g.jobs.run){
      if(this.marker&&!this.marker.hidden)this.marker.hidden=true
      this.update=this.notice=0
      return
    }
    const now=performance.now(),report=now<this.notice
    if(now<this.update)return
    this.update=now+120
    const s=this.current()
    if(!s&&!report){if(this.marker&&!this.marker.hidden)this.marker.hidden=true;return}
    if(!this.marker){
      const host=document.getElementById('cameraUI')
      if(!host)return
      const node=this.marker=document.createElement('div')
      node.className='photo-hints'
      node.style.cssText='position:absolute;top:calc(var(--edge) + 52px);left:50%;transform:translateX(-50%);pointer-events:none;text-align:center;width:max-content;max-width:84vw;white-space:normal'
      host.append(node)
    }
    const result=s?judge(h,s):undefined
    const text=report?this.report:s!.view.name+' · '+result!.hint
    if(this.marker.hidden)this.marker.hidden=false
    if(text!==this.label){
      this.marker.textContent=this.label=text
      this.marker.style.background=result?.score?'#087f7be8':'#19538fe8'
    }
  }
  reset(){this.stop();this.marker?.remove();this.marker=undefined;this.label=''}
}
