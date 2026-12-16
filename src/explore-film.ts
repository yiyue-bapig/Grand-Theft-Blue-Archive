import type {Campus} from './campus-api'
import type {Scenic} from './city'
import {abs,atan2,max,vec} from './math'

// These are the existing photographer's frames, ordered along a single
// flight from the park to the upper gallery and out over the main court.
export class Flight{
  readonly shots:Scenic[]
  readonly origin=vec()
  private local=vec()
  private panel?:HTMLElement
  private last=''
  private ready=false
  private quality=0
  private instruction=''
  count=0
  score=0
  constructor(private h:Campus){
    this.shots=['白虎石屏','玄武商会门楼','飞檐临桥','商会正厅'].map(name=>h.g.city.scenes.find(s=>s.name===name)!)
    this.origin.fromArray(this.shots[0].eye).setY(.075)
  }
  get yaw(){
    const {eye,target}=this.shots[0]
    return atan2(target[0]-eye[0],target[2]-eye[2])
  }
  clear(){
    this.panel?.remove()
    this.panel=undefined
  }
  exit(){
    if(!this.count)return
    this.h.say('已退出连续摄影。重新进入，从白虎石屏开始。')
    this.score=this.count=0
  }
  frame(){
    const {g}=this.h
    if(!g.lens.photo||this.count===this.shots.length)return
    const cam=g.studio.camera,shot=this.shots[this.count]
    cam.updateMatrixWorld()
    const p=this.local.fromArray(shot.eye)
    const dy=p.y-cam.position.y,dist=p.distanceTo(cam.position)
    p.applyMatrix4(cam.matrixWorldInverse)
    const key=(k:string)=>g.input.label(k)
    this.ready=false
    let guide:string
    if(dist>4.25){
      const direction=abs(dy)>dist*.58?(dy>0?key('KeyE')+' 上升':key('KeyQ')+' 下降'):
        abs(p.x)>abs(p.z)?(p.x<0?key('KeyA')+' 左移':key('KeyD')+' 右移'):
          (p.z<0?key('KeyW')+' 前飞':key('KeyS')+' 后退')
      guide='找机位 · '+direction+' '+Math.ceil(dist)+' 米'
    }else{
      p.fromArray(shot.target).applyMatrix4(cam.matrixWorldInverse)
      const left=p.x<0,above=p.y>0
      if(p.z>=-.1)guide=left?'转向左后方':'转向右后方'
      else{
        p.applyMatrix4(cam.projectionMatrix)
        const off=max(abs(p.x),abs(p.y))
        const fov=cam.fov-shot.fov
        if(off>.38)guide='对准主体 · '+(abs(p.x)>abs(p.y)?(left?'向左转':'向右转'):(above?'抬高镜头':'压低镜头'))
        else if(abs(fov)>25)guide=fov<0?'拉远镜头':'拉近镜头'
        else{
          this.ready=true
          this.quality=Math.round(250-32*dist/4.25-69*off/.38-24*abs(fov)/25)
          guide='构图 '+this.quality+' 分 · '+key('Enter')+' 拍摄'
        }
      }
    }
    this.instruction=guide
    if(typeof document==='undefined')return
    if(!this.panel){
      const parent=document.getElementById('cameraUI')
      if(!parent)return
      this.panel=document.createElement('div')
      this.panel.className='photo-hints'
      this.panel.style.cssText='position:absolute;top:calc(var(--edge) + 51px);left:50%;transform:translateX(-50%);width:max-content;max-width:90%;text-align:center;pointer-events:none'
      parent.append(this.panel)
    }
    const text=(this.count+1)+' / '+this.shots.length+'　'+shot.name+'　'+guide
    if(text!==this.last){
      this.panel.textContent=this.last=text
      this.panel.style.background=this.ready?'#087c72ed':''
    }
  }
  take(){
    this.frame()
    if(!this.ready){this.h.say(this.instruction,1150);return false}
    this.ready=false
    const {camera}=this.h.g.studio
    const ray=this.local.fromArray(this.shots[this.count].target).sub(camera.position)
    const near=Math.min(ray.length()*.6,6)
    if(this.h.g.city.space.cameraDistance(camera.position,ray.normalize(),near)<near-.09){
      this.h.say('镜头前有遮挡，稍微移动机位。',1400)
      return false
    }
    this.count++
    this.score+=this.quality
    if(this.count===this.shots.length)return true
    this.h.say('收录「'+this.shots[this.count-1].name+'」 · '+this.quality+' 分',1150)
    this.frame()
    return false
  }
}
