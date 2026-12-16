import type {Game} from './game'
import type {Goal} from './campus-api'
import {vec,clamp,type Pt} from './math'

// One live HUD card, one projected goal. All apps compete by action priority
// and never allocate or attach their own label on every simulation step.
const write=(el:HTMLElement,s:string)=>{if(el.textContent!==s)el.textContent=s}
export class CampusDisplay{
  private panel=document.createElement('section')
  private badge=document.createElement('kbd')
  private head=document.createElement('b')
  private detail=document.createElement('span')
  private fill=document.createElement('i')
  private track=document.createElement('div')
  private mark=document.createElement('aside')
  private tag=document.createElement('span')
  private pointer=document.createElement('b')
  private title=''
  private text=''
  private progress=-1
  private progressShown=-2
  private priority=-Infinity
  private targetAt=vec()
  private mapPoint:Pt=[0,0,0]
  private view=vec()
  private targetName=''
  private lastX=NaN
  private lastY=NaN
  private lastEdge=false
  private lastHeading=0
  private distance=-1
  private lastLabel=''
  constructor(){
    this.panel.className='activity-strip'
    this.mark.className='activity-mark'
    this.track.append(this.fill)
    this.panel.append(this.badge,this.head,this.detail,this.track)
    this.mark.append(this.pointer,this.tag)
    this.hide()
    document.body.append(this.panel,this.mark)
  }
  hide(){this.panel.hidden=true;this.mark.hidden=true}
  reset(){this.priority=-Infinity;this.targetName='';this.title=''}
  status(title:string,text:string,fraction:number|undefined,priority:number){
    if(priority<this.priority)return
    this.title=title;this.text=text;this.priority=priority
    this.progress=fraction!==undefined&&Number.isFinite(fraction)?Math.round(clamp(fraction,0,1)*1000):-1
  }
  target(p:Goal,label:string){
    if(Array.isArray(p))this.targetAt.fromArray(p)
    else this.targetAt.copy(p)
    this.targetName=label
  }
  goal(){return this.targetName?{at:this.targetAt.toArray(),name:this.targetName}:undefined}
  get mapTarget(){
    if(!this.targetName||this.targetAt.y>=86)return undefined
    this.targetAt.toArray(this.mapPoint)
    return this.mapPoint
  }
  frame(g:Game){
    const show=g.input.panel==='play'&&!g.hud.isHidden&&!g.input.wheeling&&!g.games.site&&!g.leisure.active&&!g.jobs.run
    const task=g.live.task
    const vis=show&&!!(this.title||task)
    if(vis===this.panel.hidden)this.panel.hidden=!vis
    if(vis){
      write(this.head,this.title||task!.title)
      write(this.detail,this.title?this.text:'活动页可重试或结束')
      write(this.badge,g.input.label(g.live.editing?'KeyK':task||g.live.pending?'KeyJ':'KeyN'))
      const amount=this.title?this.progress:-1
      if(amount!==this.progressShown){
        this.progressShown=amount
        this.track.hidden=amount<0
        if(amount>=0)this.fill.style.transform='scaleX('+amount*.001+')'
      }
    }
    const wanted=show&&this.targetName&&this.targetName!==g.map.guide.goal?.name
    if(!wanted){if(!this.mark.hidden)this.mark.hidden=true;return}
    const camera=g.studio.camera
    camera.updateMatrixWorld()
    const dist=(g.active?.pos??g.walker.pos).distanceTo(this.targetAt)
    const v=this.view.copy(this.targetAt)
    v.y+=1.35
    v.applyMatrix4(camera.matrixWorldInverse)
    const behind=v.z>=-.01
    if(behind){v.x=(v.x||.001)*2;v.y=-Math.max(.35,v.z);v.z=-.01}
    v.applyMatrix4(camera.projectionMatrix)
    let x=v.x*innerWidth*.5,y=-v.y*innerHeight*.5
    const h=Math.max(65,innerHeight*.5-102),w=Math.max(75,innerWidth*.5-96)
    const k=Math.max(1,Math.abs(x)/w,Math.abs(y)/h),edge=k>1
    if(!Number.isFinite(k+dist)){this.mark.hidden=true;return}
    if(this.mark.hidden)this.mark.hidden=false
    if(edge!==this.lastEdge){
      this.lastEdge=edge
      this.mark.classList.toggle('out',edge)
      if(!edge)this.pointer.style.transform=''
      this.lastHeading=NaN
    }
    if(edge){
      const deg=Math.round(Math.atan2(y,x)*180/Math.PI)
      if(this.lastHeading!==deg){this.pointer.style.transform='rotate('+deg+'deg)';this.lastHeading=deg}
    }
    const metres=Math.round(dist)
    if(metres!==this.distance||this.lastLabel!==this.targetName){
      this.distance=metres;this.lastLabel=this.targetName
      this.tag.textContent=this.targetName+'　'+metres+' m'
    }
    x=Math.round(x/k);y=Math.round(y/k)
    if(x===this.lastX&&y===this.lastY)return
    this.lastX=x;this.lastY=y
    this.mark.style.transform='translate(calc(-50% + '+x+'px),calc(-50% + '+y+'px))'
  }
}
