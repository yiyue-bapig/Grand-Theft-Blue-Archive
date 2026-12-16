import type {RushSession} from './rush-api'
import type {Mesh} from 'three'
import {K} from './geometry'
import {abs,clamp,cos,hypot,max,min,PI,sin,smooth,TAU,vec} from './math'
import {ArenaDrive,type Racer} from './rush-arena-drive'
import {type Court,gold,ice,jade,navy,stripe} from './rush-arena-stage'

export class LastCar extends ArenaDrive{
  readonly center=vec()
  private ring
  private middle
  private cells:{x:number;z:number;ready:number;node:Mesh}[]=[]
  radius=0
  remaining=12
  knockouts=0
  launches=0
  private notice=0
  constructor(s:RushSession,q:Court){
    super(s,q,12)
    this.center.set(q.x,q.y+.04,q.z)
    this.radius=q.w-.85
    this.ring=this.stage.mesh(g=>{
      stripe(g,1,0,ice,.014,80)
      stripe(g,.979,.005,gold,.014,48,.18)
      for(let i=0;i<24;i++){
        const f=g.at(0,0,0,i*TAU/24)
        f.box(0,0,1,.009,.65,.009,ice,K.lamp)
        f.box(0,.65,1,.012,.19,.012,gold,K.lamp)
      }
    })
    this.ring.position.copy(this.center);this.ring.scale.set(this.radius,1,this.radius)
    this.middle=this.stage.mesh(g=>{
      stripe(g,1.64,.03,jade,.14,20,.3)
      for(let i=0;i<4;i++)g.at(0,0,0,i*PI/2).flat(0,.052,.56,.19,.63,ice,K.lamp)
    })
    if(q.id==='last')for(const side of [-1,1]){
      const node=this.stage.mesh(g=>{
        g.post(0,.02,0,1.62,.018,navy,24,K.rubber)
        stripe(g,1.65,.06,gold,.13,24)
        for(let i=0;i<3;i++)g.post(0,.26+i*.34,0,.375,.28,i===1?ice:gold,8,K.lamp)
        g.post(0,1.28,0,.24,.13,navy,8,K.enamel)
      })
      node.position.x+=side*9.3
      this.cells.push({x:node.position.x,z:q.z,ready:0,node})
    }
    for(const d of this.drivers){
      const a=d.id*TAU/12,r=q.w*.77
      this.setCar(d,sin(a)*r,cos(a)*r,a+PI)
    }
    this.pin('circle',this.center,'安全圈')
  }
  protected think(d:Racer){
    const p=d.pos,c=this.center,r=this.radius
    const gap=hypot(c.x-p.x,c.z-p.z),risk=gap>r*.79||d.outside>.12
    const a=d.id*2.4+this.time*(d.id%2?.51:-.57)
    const drift=min(r*.45,5.3)
    let x=c.x+drift*sin(a),z=c.z+drift*cos(a),speed=9+d.id%4
    if(!risk&&this.time>1.35){
      let mark:Racer|undefined,near=Infinity
      for(const b of this.drivers){
        if(b===d||!b.alive)continue
        const dx=b.pos.x-p.x,dz=b.pos.z-p.z
        if(hypot(b.pos.x-c.x,b.pos.z-c.z)>r+.6)continue
        const bias=dx*d.car.body.s+dz*d.car.body.c<0?31:0
        const value=dx*dx+dz*dz+bias
        if(value<near){near=value;mark=b}
      }
      if(mark){
        x=mark.pos.x+mark.car.vel.x*.22
        z=mark.pos.z+mark.car.vel.z*.22
        speed=near<13?6.6:11+d.id%3
      }
    }else if(risk){
      x=c.x+(x-c.x)*.32;z=c.z+(z-c.z)*.32
      speed=gap>r?12:8
    }
    if(this.time-d.struck<.42&&abs(d.car.speed)<1.9)d.retreat=.32
    d.aim(x,z,speed)
  }
  private pads(d:Racer){
    const {car:a,pos:p}=d,q=this.site
    if(q.id==='last-tea'&&!d.leap&&abs(a.speed)>6&&a.grounded){
      const x=abs(p.x-q.x),z=abs(p.z-q.z)
      if(min(hypot(x-11.8,z),hypot(x,z-11.8))<2.52&&a.jump(1.2+min(.82,abs(a.speed)*.051))){
        this.launches++;d.leap=1.15
        this.h.cue('spring',p,.62)
      }
    }
    if(q.id!=='last')return
    for(const cell of this.cells)if(cell.ready<=this.time&&a.grounded&&hypot(p.x-cell.x,p.z-cell.z)<2.04){
      cell.ready=this.time+9
      if(d===this.player){
        this.h.g.nitro.readyRace();this.reward('collect',65,'莲台补能')
        this.h.say('氮气已充满',1200)
      }else d.leap=.62
      this.h.cue('play:hit',p)
    }
    if(d!==this.player)a.nitro=d.leap>0?.48:0
  }
  protected rules(dt:number){
    const q=this.site,t=this.time
    const shrink=.26*smooth(4,14,t)+.26*smooth(19,30,t)+.27*smooth(34,47,t)+.21*smooth(48,62,t)
    this.radius=max(.01,(q.w-.85)*(1-shrink))
    const drift=(q.id==='last-tower'?6.35:q.id==='last-tea'?4.2:2.8)*smooth(5,19,t)
    const phase=t*(q.id==='last-tower'?.255:.147)
    this.center.set(q.x+drift*sin(phase),q.y+.048,q.z+drift*cos(phase))
    this.ring.position.copy(this.center)
    this.ring.scale.set(this.radius,1,this.radius)
    this.middle.position.copy(this.center)
    for(const cell of this.cells)cell.node.visible=cell.ready<=t
    const before=this.remaining
    for(const d of this.drivers){
      if(!d.alive)continue
      this.pads(d)
      const p=d.pos,edge=hypot(p.x-q.x,p.z-q.z),dist=hypot(p.x-this.center.x,p.z-this.center.z)
      d.outside=dist>this.radius?d.outside+dt:max(0,d.outside-dt*2.5)
      const fall=p.y<q.y-.44||edge>q.w+.2
      if(!fall&&!d.car.wear.disabled&&d.outside<1.85)continue
      if(d===this.player){
        const cause=fall?'跌出赛台':d.outside>=1.85?'未及时回圈':'车辆失去动力'
        const stars=before<=3?2:before<=6?1:0
        return this.finish(stars,(12-before)*135+this.knockouts*185+2*t,cause+' · 第 '+before+' 名 · 淘汰 '+this.knockouts+' 辆')
      }
      if(d.hitter===0&&t-d.struck<3.25){
        this.knockouts++
        this.reward('smash',170,'赛台淘汰')
      }
      this.shutdown(d);this.remaining--
    }
    if(this.remaining===1){
      this.finish(3,1900+this.knockouts*185+max(0,65-t)*7,'最后一辆车 · 淘汰 '+this.knockouts+' 辆')
    }else if(this.remaining!==before&&t>this.notice){
      this.notice=t+1.1
      this.h.say('剩余 '+this.remaining+' 辆 · 小心圈边',1050)
    }
  }
  protected status(){
    const d=this.player
    const warning=d.outside>0?'圈外 · '+max(0,1.85-d.outside).toFixed(1)+' 秒内回圈':
      this.site.id==='last'?'金色电池补充氮气':this.site.id==='last-tea'?'绿垫可腾空':'沿蓝圈移动，外墙反弹'
    this.s.status(warning+' · 淘汰 '+this.knockouts+' 辆',d.outside>0?clamp(1-d.outside/1.85,0,1):d.car.wear.integrity,
      '剩余 '+this.remaining+' 辆 · 圈半径 '+Math.ceil(this.radius)+' 米')
    if(d.outside>.05)this.s.target(this.center,'回到安全圈')
  }
}
