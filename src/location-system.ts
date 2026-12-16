import type * as T from 'three'
import type {City} from './city'
import type {LocalGame} from './challenges'
import type {JobDirector} from './job-director'
import type {LocalPlay} from './local-play'
import type {Hud} from './hud'
import type {Walker} from './walker'
import type {GameCue} from './contracts'
import {allStations,permitDesk} from './districts'
import {clamp,vec,hypot,type Pt} from './math'

const diff=(p:T.Vector3,q:Pt)=>hypot(p.x-q[0],p.y-q[1],p.z-q[2])
const arrow='<svg width="28" height="28" viewBox="-14 -14 28 28"><path d="M0 -11 10 9 0 5 -10 9Z" fill="currentColor" stroke="#151d24" stroke-width="1.6"/></svg>'
export class CampusLife{
  private display=document.createElement('div')
  private title:HTMLElement
  private bearing:HTMLElement
  private projected=vec()
  private wheel?:T.Object3D
  private nearDesk=false
  private smelled=false
  private offered?:LocalGame
  private spin=0
  permit=false
  prompt=''
  constructor(private city:City,private hud:Hud,private cue:GameCue,private games:LocalPlay,private jobs:JobDirector){
    this.wheel=city.interactives.getObjectByName('fair-wheel')
    this.display.className='guide-site'
    this.display.innerHTML='<i>'+arrow+'</i><span></span>'
    this.display.hidden=true
    this.title=this.display.querySelector('span')!
    this.bearing=this.display.querySelector('i')!
    document.body.append(this.display)
  }
  approve(announce=true){
    this.permit=true
    if(!announce){return}
    this.hud.notify('玄龙门　来访登记完成',3380)
    this.cue('play:chime')
  }
  private clear(p:T.Vector3,target:Pt){
    const gap=diff(p,target)
    for(let t=.18;t<gap-.13;t+=.18){
      const u=t/gap,b=this.city.space.obstacle(p.x+(target[0]-p.x)*u,p.y+.49,p.z+(target[2]-p.z)*u,.19,.98)
      if(b&&b.feature!=='stairs')return false
    }
    return true
  }
  prepare(dt:number,_t:number,w:Walker,walk:boolean){
    this.spin+=dt*(this.games.site?.zone===4?.91:.38)
    if(this.wheel)this.wheel.rotation.z=this.spin
    const p=w.pos
    this.prompt=''
    this.offered=undefined
    this.nearDesk=false
    if(this.jobs.run||this.games.site||!walk)return
    if(!this.permit){
      this.nearDesk=permitDesk.some(q=>diff(p,q)<1.88)
      if(this.nearDesk){this.prompt='来访登记';return}
    }
    const odor=diff(p,[-116.2,.19,114.65])
    if(odor<4.6&&!this.smelled){
      this.hud.notify('一阵刺鼻的药味从研究所门缝里飘出来。',2810)
      this.smelled=true
    }else if(odor>16)this.smelled=false
    for(const a of allStations){
      if(diff(p,a.pos)>a.radius||Math.abs(p.y-a.pos[1])>.55||!this.clear(p,a.pos))continue
      this.offered=a
      this.prompt=a.title+(a.zone===1?(this.city.studio.hour>=6&&this.city.studio.hour<9?' · 加入晨练':' · 单人练习'):'')
      return
    }
  }
  use(start:(site:LocalGame)=>void){
    if(this.nearDesk){this.approve();this.prompt='';return true}
    if(!this.offered)return false
    start(this.offered)
    return true
  }
  // A nearby booth gets one small label, not a blanket of markers across town.
  // A running course instead points at the next ordered stop, even behind the camera.
  guide(p:T.Vector3,show:boolean){
    const d=this.display
    if(!show||this.games.site||this.prompt||this.jobs.prompt){d.hidden=true;return}
    const run=this.jobs.run
    let target=run?.target.pos,title='',distance=Infinity
    if(run&&target){
      if(run.phase==='ready'||run.distance<3){d.hidden=true;return}
      distance=run.distance
      title=Math.round(distance)+' m'
    }else{
      for(const game of allStations){
        const m=diff(p,game.pos)
        if(m<distance&&m<15.5&&Math.abs(p.y-game.pos[1])<2.36){
          target=game.pos;title=game.title;distance=m
        }
      }
    }
    if(!target){d.hidden=true;return}
    const camera=this.city.studio.camera
    const v=this.projected.set(target[0],target[1]+(run?2.78:1.99),target[2])
    v.applyMatrix4(camera.matrixWorldInverse)
    const behind=v.z>-.05
    const dx=v.x,dy=-v.y
    v.applyMatrix4(camera.projectionMatrix)
    const outside=behind||Math.abs(v.x)>.82||Math.abs(v.y)>.74
    if(!run&&outside){d.hidden=true;return}
    const width=innerWidth,height=innerHeight
    const x=outside?(behind?dx>=0?.94:.06:clamp(.5+v.x*.5,.06,.94)):.5+v.x*.5
    const y=outside?(behind?.59:clamp(.5-v.y*.5,.17,.75)):.5-v.y*.5
    d.style.left=clamp(x*width,58,width-58)+'px';d.style.top=clamp(y*height,70,height-97)+'px'
    d.classList.toggle('guide-run',!!run)
    this.bearing.style.transform='rotate('+(outside?behind?(dx<0?-2.39:2.39):Math.atan2(dx,-dy):Math.PI)+'rad)'
    if(this.title.textContent!==title)this.title.textContent=title
    d.hidden=false
  }
}
