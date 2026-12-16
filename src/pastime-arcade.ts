import {clamp,random} from './math'

// Fixed 120 Hz physics, 360 × 384 table. The ball moves less than its
// radius per step even at maximum speed.
export type Rail=[number,number,number,number]
export const rails:Rail[]=[
  [9,80,45,19],[45,19,315,19],[315,19,351,80],[351,80,351,266],[9,80,9,266],
  [9,266,95,321],[351,266,265,321],[88,189,65,231],[272,189,295,231]
]
abstract class BallGame{
  protected rnd
  abstract kind:'pin'|'brick'
  x=180;y=310;vx=0;vy=0
  lives=3
  score=0
  time=100
  ready=true
  ended=''
  left=false
  right=false
  readonly buttons=['左','发射','右']
  constructor(seed:number){this.rnd=random(seed)}
  protected lost(){
    if(--this.lives===0)this.ended='三颗球已用完'
    this.ready=true
  }
  protected velocity(lo:number,hi:number){
    const v=Math.hypot(this.vx,this.vy)||1
    const f=clamp(v,lo,hi)/v
    this.vx*=f;this.vy*=f
  }
  protected elapsed(dt:number){
    if(this.ended)return false
    this.time=Math.max(0,this.time-dt)
    if(!this.time){this.ended='本局时间到';return false}
    return true
  }
  get detail(){return this.lives+' 球 · '+this.score+' 分 · '+Math.ceil(this.time)+' 秒'}
}
export class Pinball extends BallGame{
  readonly kind='pin'
  bumpers:{x:number,y:number,r:number,pulse:number}[]
  readonly flippers:Rail[]=[[95,321,166,350],[265,321,194,350]]
  readonly angles=[.43,.43]
  readonly lamps=[false,false,false]
  lit=0
  nudge=0
  boost=0
  saves=0
  constructor(seed:number){
    super(seed)
    this.rack()
    this.lit=Math.floor(this.rnd()*3)
    this.bumpers=[[91,102,20],[269,102,20],[180,174,26]].map(([x,y,r])=>({x:x+this.rnd()*22-11,y:y+this.rnd()*22-11,r,pulse:0}))
  }
  get stars(){return !this.saves?0:this.score>=4000?3:this.score>=1900?2:this.score>=750?1:0}
  get info(){
    if(this.ready)return '按空格或发射开始'
    return this.boost>0?'三灯齐亮 · 双倍 '+Math.ceil(this.boost)+' 秒':
      '金色弹柱高分 · '+(this.nudge>0?'轻推冷却 '+Math.ceil(this.nudge)+' 秒':'空格轻推')
  }
  private rack(){this.x=324;this.y=261;this.vx=this.vy=0}
  key(code:string){
    if(this.ended||code!=='Space')return
    if(this.ready){
      this.vx=-42-this.rnd()*53;this.vy=-608
      this.ready=false
    }else if(this.nudge<=0){
      this.vx+=this.x<180?67:-67
      this.vy=Math.min(this.vy-113,-119)
      this.nudge=2
    }
  }
  // Resolve the normal relative to the surface velocity at the closest
  // point. Contact near the tip of a rising flipper has the largest kick.
  private bounce(x:number,y:number,r:number,bx=0,by=0,elastic=.83){
    const dx=this.x-x,dy=this.y-y,d=Math.hypot(dx,dy)
    if(d>=r)return false
    const nx=d?dx/d:0,ny=d?dy/d:-1
    this.x+=nx*(r-d+.001)
    this.y+=ny*(r-d+.001)
    const approach=(this.vx-bx)*nx+(this.vy-by)*ny
    if(approach>=0)return false
    this.vx-=(1+elastic)*nx*approach
    this.vy-=(1+elastic)*ny*approach
    return true
  }
  private line([ax,ay,bx,by]:Rail,r:number,omega=0){
    const dx=bx-ax,dy=by-ay
    const t=clamp(((this.x-ax)*dx+(this.y-ay)*dy)/(dx*dx+dy*dy),0,1)
    return this.bounce(ax+t*dx,ay+t*dy,r,-omega*dy*t,omega*dx*t)
  }
  step(dt:number){
    if(!this.elapsed(dt))return
    this.nudge=Math.max(0,this.nudge-dt)
    this.boost=Math.max(0,this.boost-dt)
    if(!this.ready){
      this.vy+=584*dt
      this.x+=this.vx*dt;this.y+=this.vy*dt
      for(const rail of rails)this.line(rail,10)
    }
    for(let i=0;i<2;i++){
      const on=i?this.right:this.left
      const angle=this.angles[i],side=i?-1:1
      const next=this.angles[i]=clamp(angle+(on?-11:7)*dt,-.56,.43)
      const rail=this.flippers[i]
      rail[2]=rail[0]+side*76*Math.cos(next)
      rail[3]=rail[1]+76*Math.sin(next)
      if(!this.ready&&this.line(rail,13,side*(next-angle)/dt)&&on&&this.vy<0)this.saves++
    }
    if(this.ready)return
    for(let i=0;i<3;i++){
      const b=this.bumpers[i]
      b.pulse=Math.max(0,b.pulse-dt)
      if(this.bounce(b.x,b.y,b.r+7,0,0,1.12)){
        if(!b.pulse){
          this.score+=(i===this.lit?145:50)*(this.boost?2:1)
          if(i===this.lit)this.lit=(i+1+Math.floor(this.rnd()*2))%3
        }
        b.pulse=.17
        this.velocity(295,675)
      }
      if(!this.lamps[i]&&Math.hypot(this.x-122-58*i,this.y-49)<17){
        this.score+=65;this.lamps[i]=true
        if(this.lamps.every(Boolean)){this.lamps.fill(false);this.boost=10}
      }
    }
    this.velocity(0,680)
    if(this.y>395){this.lost();this.rack()}
  }
}

export type Brick={x:number,y:number,lives:number,bonus:number,row:number}
export class Breakers extends BallGame{
  readonly kind='brick'
  readonly bricks:Brick[]=[]
  aim=-1
  pad=180
  chain=0
  wide=0
  shield=false
  round=1
  saves=0
  constructor(seed:number){
    super(seed)
    this.time=120
    this.stage()
  }
  get half(){return this.wide?58:38}
  get stars(){return !this.saves?0:this.score>=1800?3:this.score>=880?2:this.score>=320?1:0}
  get info(){
    return '第 '+this.round+' 关 · '+(this.ready?'按空格或发射开始':this.wide?'宽板 '+Math.ceil(this.wide)+' 秒':
      this.shield?'底线保护':this.chain>1?'连破 × '+this.chain:'击中球拍边缘可变向')
  }
  private stage(){
    this.bricks.length=0
    this.chain=0
    for(let row=0;row<5;row++)for(let col=0;col<8;col++){
      if(this.round===2&&col%4===row%4||this.round===3&&(col+row)%5===0)continue
      const lives=1+Number(row<this.round&&this.rnd()<.55)
      const bonus=row===2&&col===1?1:row===3&&col===6?2:0
      this.bricks.push({x:12+42*col,y:41+23*row,lives,bonus,row})
    }
    this.ready=true
    this.x=this.pad;this.y=333
  }
  key(code:string){
    if(!this.ready||this.ended||code!=='Space')return
    this.ready=false
    this.vx=(this.rnd()>.5?1:-1)*(94+this.rnd()*55)
    this.vy=-230-21*this.round
  }
  step(dt:number){
    if(!this.elapsed(dt))return
    this.wide=Math.max(0,this.wide-dt)
    const axis=Number(this.right)-Number(this.left)
    if(axis)this.aim=-1
    this.pad=clamp(this.pad+(this.aim<0?axis*375*dt:clamp(this.aim-this.pad,-520*dt,520*dt)),10+this.half,350-this.half)
    if(this.ready){this.x=this.pad;this.y=333;return}
    const x0=this.x,y0=this.y
    this.x+=this.vx*dt;this.y+=this.vy*dt
    if(this.x<=15||this.x>=345){this.x=clamp(this.x,15,345);this.vx*=-1}
    if(this.y<17){this.y=17;this.vy=Math.abs(this.vy)}
    if(this.vy>0&&y0<=333&&this.y>=333&&Math.abs(this.x-this.pad)<=this.half+6){
      this.saves++
      const dir=clamp((this.x-this.pad)/this.half,-1,1)
      const angle=dir*1.08+axis*.09
      const v=Math.min(402,Math.hypot(this.vx,this.vy)+3)
      this.vx=v*Math.sin(angle)
      if(Math.abs(this.vx)<30)this.vx=dir<0?-30:30
      this.vy=-Math.sqrt(v*v-this.vx*this.vx)
      this.y=333;this.chain=0
    }
    if(this.shield&&this.y>=363){this.shield=false;this.vy=-Math.abs(this.vy)}
    if(this.y>394){this.lost();this.chain=0;return}
    if(this.y>170)return
    for(const b of this.bricks){
      if(!b.lives||this.x<b.x-7||this.x>b.x+45||this.y<b.y-7||this.y>b.y+26)continue
      if(y0<b.y-7||y0>b.y+26){this.y=y0;this.vy*=-1}
      else if(x0<b.x-7||x0>b.x+45){this.x=x0;this.vx*=-1}
      else continue
      if(--b.lives===0){
        this.score+=24+Math.min(8,this.chain++)*6
        if(b.bonus===1)this.wide=14
        if(b.bonus===2)this.shield=true
        if(this.bricks.every(o=>!o.lives)){
          this.score+=200*this.round
          if(this.round===3)this.ended='云海三关全破'
          else{this.round++;this.stage()}
        }
      }else this.score+=8
      break
    }
  }
}
