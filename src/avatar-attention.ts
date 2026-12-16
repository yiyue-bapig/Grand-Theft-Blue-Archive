import {abs,clamp,cos,damp,max,sin,smooth,TAU} from './math'

// Keep the individual phases on their own clocks. The eyes lead the face,
// then the shoulders follow and the hand reaches its landmark last.
function window(t:number,a:number,b:number,c:number,d:number){
  return smooth(a,b,t)*(1-smooth(c,d,t))
}
function lid(t:number,at:number){
  return window(t,at-.072,at-.013,at+.018,at+.119)
}

export class Attention {
  private clock=0
  private layer=0
  private interrupted=0
  private change=0
  private previous=0
  private glanceBlink=0
  private balance=0
  private heading=0
  private elevation=0
  private shower=0
  private ashore=0
  private drying=0
  private exertion=0
  private eyeX=0
  private eyeY=0
  glance=0
  pitch=0
  bank=0
  shoulders=0
  shift=0
  hat=0
  brim=0
  bag=0
  strap=0
  smile=0
  blink=0
  breath=0
  inhale=0
  flick=0
  shake=0
  get gaze(){return this.eyeX}
  get tilt(){return this.eyeY}
  reset(){
    this.clock=this.layer=this.heading=this.elevation=this.eyeX=this.eyeY=0
    this.glance=this.pitch=this.bank=this.shoulders=this.shift=0
    this.hat=this.brim=this.bag=this.strap=this.smile=this.blink=0
    this.interrupted=this.change=this.previous=this.glanceBlink=this.balance=0
    this.breath=this.inhale=0
    this.shower=this.ashore=this.drying=this.flick=this.shake=this.exertion=0
  }
  update(time:number,dt:number,resting:boolean,look:number,pitch:number,turn:number,target:number,
    rain=0,soaked=false,effort=0){
    // Short social gestures used to restart the entire idle sequence. Keep
    // the rest clock through a collar adjustment or a passing greeting.
    if(resting)this.interrupted=0
    else this.interrupted+=dt
    if(resting||this.clock&&this.interrupted<1.92)this.clock+=dt
    else this.clock=0
    this.layer=damp(this.layer,resting?1:0,resting?4.8:17,dt)
    const w=this.layer,t=this.clock%25.7,cycleNo=Math.floor(this.clock/25.7)
    const drift=sin(time*.768+.5)+.31*cos(time*1.477)
    // The chest expands a little faster than it settles. A second rhythm
    // slowly shifts the pause between breaths without accumulating a drift.
    const breath=time*1.936+.237*sin(time*.753)
    this.exertion=damp(this.exertion,effort,effort>this.exertion?.83:.49,dt)
    const recovery=w*this.exertion
    this.inhale=sin(breath)+.158*sin(2*breath+.731)-.043*cos(3*breath)+.45*recovery*sin(time*3.72)
    this.breath=.5+.476*this.inhale
    // After a swim, flick the sleeve once if there is a pause on shore.
    // Keep walking if the player never stops. The gesture never owns input.
    if(soaked){this.ashore=4;this.drying=0}
    else if(this.ashore>0){
      this.ashore-=dt
      if(resting){this.ashore=0;this.drying=.001}
    }
    if(this.drying>0){
      this.drying+=dt
      if(this.drying>1.81||!resting)this.drying=0
    }
    this.flick=damp(this.flick,window(this.drying,.18,.58,1.12,1.61),17,dt)
    const shake=this.shake=damp(this.shake,sin(18*this.drying)*this.flick,41,dt)
    this.shower=damp(this.shower,rain>.22?1:0,8,dt)
    const shield=w*this.shower*window(t,15.46,16.25,18.38,19.16)
    const near=window(t,1.74,2.19,3.13,3.92)
    const far=window(t,3.37,3.94,4.58,5.36)
    const curious=window(t,16.15,16.95,18.37,19.49)
    const returnLook=window(t,20.04,20.66,21.45,22.52)
    const hatLook=window(t,5.78,6.32,7.33,8.18)
    const bagLook=window(t,10.66,11.19,12.21,13.26)
    const reverse=cycleNo%2?-.84:1
    const notice=reverse*window(t,8.93,9.373,9.82,10.411)
    const nod=window(t,13.461,13.984,14.327,15.094)
    const settle=window(t,22.419,23.121,24.171,25.537)
    this.hat=w*window(t,5.88,6.54,7.37,8.11)+shield
    this.brim=w*window(t,6.38,6.79,7.18,7.67)+shield*(.8+.164*sin(3.3*t))
    this.bag=w*window(t,10.87,11.47,12.43,13.24)
    this.strap=w*window(t,11.41,11.86,12.12,12.57)
    this.smile=w*(.46*hatLook+.31*curious+.18*near+.26*returnLook+.133*nod+.179*settle)
    const load=.012*sin(t*TAU*3/25.7)+reverse*(.021*near-.026*far+.031*curious-.024*returnLook)+
      .023*hatLook-.027*bagLook+.019*notice-.018*settle
    this.balance=damp(this.balance,load,4.72,dt)
    this.shift=w*this.balance
    this.shoulders=w*(reverse*(.093*near-.119*far+.159*curious-.117*returnLook)-.069*hatLook+
      .087*bagLook+.083*notice-.076*settle)*(1-shield)-.068*shield-.097*this.flick+.021*shake
    this.bank=w*(-.035*near+.031*hatLook-.049*bagLook-.068*curious+.024*returnLook-.041*notice+.039*nod)
    const gaze=w*(reverse*(.368*near-.391*far+.418*curious-.302*returnLook)-.087*hatLook+
      .248*bagLook+.224*notice-.151*settle+.042*drift)*(1-shield)-.083*shield-.245*this.flick
    const tilt=w*(-.077*near+.053*far+.092*hatLook+.253*bagLook-.133*curious+.038*returnLook)
      +w*(.12*nod-.084*notice-.057*settle)+.283*shield+.221*this.flick+.098*recovery
    const camera=clamp(.55*look,-.595,.595)*(1-.63*target)*(1-.79*shield)
    const focus=clamp(camera+gaze+.046*turn,-.924,.924)
    const rate=abs(focus-this.previous)
    this.previous=focus
    if(rate>.147&&this.change<=0){
      this.glanceBlink=.19
      this.change=1.069
    }
    this.change=max(0,this.change-dt)
    this.glanceBlink=max(0,this.glanceBlink-dt)
    this.heading=damp(this.heading,focus,10.7,dt)
    this.elevation=damp(this.elevation,.36*clamp(pitch,-.9,.95)+tilt,9.8,dt)
    this.glance=this.heading
    this.pitch=this.elevation
    const micro=sin(time*1.72+.84*sin(time*.83))
    const scan=window(t,1.618,1.719,2.161,2.538)-window(t,3.246,3.351,3.841,4.171)+
      window(t,16.017,16.12,16.73,17.146)-window(t,19.915,20.037,20.493,20.969)
    const snap=clamp(near-far+curious-returnLook+1.91*scan,-1.96,1.96)*.037*w*reverse
    this.eyeX=damp(this.eyeX,clamp((camera+gaze-this.heading)*.68+.19*camera+.107*gaze+snap+.017*micro,-.163,.163),31,dt)
    this.eyeY=damp(this.eyeY,clamp((tilt-this.elevation)*.36+.052*pitch+.127*tilt+.009*drift,-.109,.106),27,dt)
    const cycle=(time+.61)%15.74
    this.blink=max(lid(cycle,1.68),lid(cycle,5.36),.74*lid(cycle,5.64),lid(cycle,8.72),lid(cycle,13.24),
      w*lid(t,3.44),w*lid(t,6.78),w*lid(t,11.04),w*.77*lid(t,19.74),.61*lid(.19-this.glanceBlink,.069))
  }
}
