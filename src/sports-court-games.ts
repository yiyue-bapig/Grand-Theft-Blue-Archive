import {abs,clamp,cos,hypot,max,min,PI,sin,smooth,vec} from './math'
import {airtime,basketTarget,Contact,flight,gap,heading,keyPower,launch,localPoint,powerHint,strike} from './sports-ball'
import {market,park,sportsHall} from './sports-courts'
import {grade,ground,type Round,type Sport} from './sports-stage'

// Six attempts each. All three trajectories are resolved in the same world
// and finish on their own clocks, including the last ball after the buzzer.
function shooting(r:Round){
  const {h}=r
  const hoop=vec(park.x,park.y+3.05,park.z+.95)
  const shooters=[r.p,r.player(0,ground(park,-2.92,5.52)),r.player(1,ground(park,2.92,5.52))]
  const players=shooters.map((pos,i)=>{
    const mesh=r.ball('basketball',pos)
    if(i)r.move(i-1,pos,'watch',hoop)
    return {pos,i,mesh,p:mesh.position,v:vec(),old:vec(),shots:0,score:0,
      delay:i===1?1.42:i===2?2.31:0,flying:0,charge:0,value:0,scored:false}
  })
  const me=players[0],destination=vec(),q=vec(),hand=vec()
  let charging=false,over=0,lastPower=0
  function shoot(s:typeof me,power:number){
    const d=gap(s.pos,hoop),yaw=heading(s.pos,hoop)
    localPoint(s.p,s.pos,yaw,0,1.481,.38)
    const spread=s.i?(r.random()-.5)*.168:0
    basketTarget(destination,s.p,hoop,power,spread)
    launch(s.v,s.p,destination,airtime(s.p,destination))
    s.value=d>=6?3:2;s.shots++;s.scored=false;s.flying=.001
    if(s.i)r.move(s.i-1,s.pos,'cheer',hoop)
    else{lastPower=power;h.cue('ball',s.p,.4)}
  }
  r.view(PI,.058,5.46)
  r.after=()=>{
    if(me.shots>=6&&!me.flying)return
    const yaw=heading(r.p,hoop)
    if(me.flying>0){
      if(me.flying<.31){
        localPoint(hand,r.p,yaw,0,1.5,.38)
        r.hold(hand,yaw,1-smooth(.1,.31,me.flying))
      }
    }else if(!me.delay){
      localPoint(me.p,r.p,yaw,0,1.03+.42*smooth(0,.56,me.charge),.37)
      r.hold(me.p,yaw)
    }
  }
  return (dt:number)=>{
    const d=gap(me.pos,hoop),allowed=d>=1.75&&d<=8.8&&me.pos.z>=park.z+1.63&&abs(me.pos.x-park.x)<5.17
    for(const s of players){
      if(s.flying){
        s.flying+=dt;s.old.subVectors(s.p,park)
        flight(s.p,s.v,dt)
        s.mesh.rotation.x+=dt*5
        const hit=strike('basketball',s.old,q.subVectors(s.p,park),s.v)
        if(hit===Contact.Score&&!s.scored){
          s.scored=true;s.score+=s.value
          if(!s.i){h.cue('play:chime');h.say(s.value===3?'三分命中！':'投中两分！',900)}
        }else if(hit===Contact.Rebound)h.cue('ball',s.p,.58)
        if(s.p.y<=park.y+.12||s.flying>2.64){
          if(!s.i&&!s.scored){h.cue('play:miss');h.say(lastPower<.54?'力道偏小':lastPower>.74?'力道偏大':'擦框而过',800)}
          s.flying=0;s.delay=s.i?.61+r.random()*.69:.28
          s.mesh.visible=false
          if(s.i&&s.shots<6){
            const z=(s.shots+s.i)%2?6.79:4.95
            r.move(s.i-1,ground(park,s.i===1?-3.15:3.15,z),'watch',hoop)
          }
        }
        continue
      }
      if(s.shots>=6||!r.left)continue
      s.delay=max(0,s.delay-dt)
      s.mesh.visible=s.delay<.67
      if(s.i){
        localPoint(s.p,s.pos,heading(s.pos,hoop),0,.974+.295*smooth(.45,.02,s.delay),.321)
        if(!s.delay)shoot(s,.645+(r.random()-.5)*(s.i===1?.46:.59))
      }else if(!s.delay){
        if(allowed&&(h.hit('KeyX')||h.down('KeyX')))charging=true
        if(!allowed)charging=false
        if(charging&&!h.down('KeyX')){shoot(s,keyPower(s.charge));charging=false}
        s.charge=charging?s.charge+dt:0
      }
    }
    if(!players.some(s=>s.flying||(s.shots<6&&r.left>0))){
      over+=dt
      if(over>.52){
        const rank=1+players.filter(s=>s.score>me.score).length
        const stars=me.score>=12&&rank===1?3:me.score>=8?2:me.score>0?1:0
        return r.end(stars,'你 '+me.score+' 分 · 晴晴 '+players[1].score+' · 小菱 '+players[2].score+' · 第 '+rank+' 名',me.score)
      }
    }
    const p=keyPower(me.charge)
    const hint=me.flying?'看篮圈':me.shots===6?'等待终场':me.delay?'回球中':!allowed?'退回半场蓝线内':charging?powerHint(p):r.x+' 蓄力 · '+(d>=6?'三分':'两分')+' · 54%～74%'
    if(!allowed)h.target(ground(park,0,5.77),'回到半场')
    r.status(hint+'　已投 '+me.shots+'/6',charging?p:me.shots/6,'你 '+me.score+'　晴晴 '+players[1].score+'　小菱 '+players[2].score)
  }
}

// Slalom follows the main market alley and turns north at the produce court.
// A gate needs the ball itself. Passing on the wrong side never auto-advances.
export const slalom=[
  [-62,-105.9],[-69,-107.54],[-76.5,-105.51],[-84.2,-107.68],
  [-90.7,-105.97],[-97.8,-107.39],[-102.78,-108.56]
]
function alley(r:Round){
  const {h}=r
  const mesh=r.ball('football',vec(r.p.x-.68,.139,r.p.z))
  const p=mesh.position,v=vec(),old=vec(),q=vec(),aim=vec(),toe=vec()
  const keeper=vec(market.x,0,market.z+.63)
  r.player(0,keeper)
  const gates=slalom.map(([x,z],i)=>{
    const gate=r.mesh('gate',vec(x,0,z))
    gate.rotation.y=i<slalom.length-1?PI/2:0
    return gate
  })
  const glow=r.mesh('gold',gates[0].position,1.29)
  const dot=r.mesh('spot',keeper),goal=r.mesh('blue',market,.55)
  const target=vec(),active=vec()
  let count=0,lost=0,tries=0,charge=0,held=false,flying=0,won=0,paused=0,save=false,auto=0
  const reset=()=>{
    if(r.p.y>.82||r.p.y<-.09)return
    localPoint(p,r.p,r.w.yaw,0,.137,.585)
    if(h.g.city.space.obstacle(p.x,p.y-.08,p.z,.13,.16))p.set(r.p.x,.137,r.p.z)
    lost++;v.set(0,0,0);auto=0
    h.cue('ball',p,.24)
  }
  if(!h.book)r.view(-PI/2,.256,4.88)
  r.after=()=>{
    if(count===gates.length&&!flying){
      r.face(heading(r.p,market))
      h.g.lens.yaw+=Math.atan2(sin(heading(r.p,market)-h.g.lens.yaw),cos(heading(r.p,market)-h.g.lens.yaw))*.089
    }
  }
  function firstTouch(dt:number){
    const w=r.w,speed=hypot(w.vel.x,w.vel.z),d=gap(p,w.pos)
    if(d<1.52&&abs(w.pos.y)<.57&&w.grounded){
      const a=count===gates.length?heading(w.pos,market):speed>.24?Math.atan2(w.vel.x,w.vel.z):w.yaw
      localPoint(toe,w.pos,a,0,0,speed>.45?.65:.507)
      const f=1-Math.exp(-dt*20)
      v.x+=(w.vel.x+(toe.x-p.x)*12-v.x)*f
      v.z+=(w.vel.z+(toe.z-p.z)*12-v.z)*f
      if(count<gates.length){
        // Short controlled touches on the approach to a gate.
        const next=gates[count].position,dist=gap(next,w.pos)
        if(dist<2.03){v.z+=clamp(next.z-p.z,-.74,.74)*f*3.6}
      }
      auto=0
    }else{v.multiplyScalar(Math.exp(-dt*3.75));auto+=dt}
    const x=p.x,z=p.z
    h.g.city.space.move(p,v.x*dt,v.z*dt,.112,.158,.072)
    p.y=.129+min(.079,speed*.013)*abs(sin(10*r.clock))
    mesh.rotation.z-=(p.x-x)/.111;mesh.rotation.x+=(p.z-z)/.111
    if(auto>2.48&&d>3.5)reset()
  }
  return (dt:number)=>{
    if(!r.left&&!won&&!flying)return r.end(count>=5?1:0,'已过 '+count+' 道门 · 射门 '+tries+' 次',count*45)
    const all=count===gates.length
    if(all)h.block()
    if(won){
      if((won+=dt)>.7){
        const score=Math.max(340,Math.round(1100-r.clock*10-(tries-1)*45-lost*22))
        return r.end(grade(score,1,620,835),'进球！用时 '+r.clock.toFixed(1)+' 秒 · '+tries+' 次射门 · 找回 '+lost+' 次',score)
      }
      p.z=max(market.z-.53,p.z-dt*2);p.y=max(.12,p.y-dt*.72)
      r.status('射门成功！',1,'西市球门')
      return
    }
    keeper.x=market.x+1.46*sin(r.clock*2.1)*(save?.25:1)
    r.pin(0,keeper,heading(keeper,p),false,save?'cheer':'watch',save?0:abs(3.066*cos(2.1*r.clock)))
    if(!all){
      firstTouch(dt)
      const gate=gates[count]
      glow.position.copy(gate.position)
      h.target(gate.position,'带球穿门 '+(count+1)+' / '+gates.length)
      const x=abs(p.x-gate.position.x),z=abs(p.z-gate.position.z)
      if((count===gates.length-1?z<.61&&x<1.39:x<.58&&z<1.39)&&gap(p,r.p)<1.7){
        gate.visible=false;count++
        h.cue('play:tick')
        if(count===gates.length){glow.visible=false;h.say('调整射门方向，避开守门员！',1750)}
      }
      if(gap(r.p,p)>1.7)h.offer('找回足球 · 扣 22 分',reset,85)
      r.status('穿门 '+count+'/7 · 跑近足球自动带球，跟着金圈走',count/7)
      dot.visible=goal.visible=false
      return
    }
    if(paused>0){
      paused-=dt
      r.status('调整站位 · 准备第 '+(tries+1)+' 脚',1-paused/.68,'西市球门')
      if(paused<=0){
        p.set(market.x,.14,market.z+4.14);v.set(0,0,0);save=false
        if(gap(p,r.p)>1.41)r.w.teleport(market.x,0,market.z+4.84,PI)
      }
      return
    }
    if(flying){
      flying+=dt;mesh.rotation.x-=dt*11
      r.status(save?'守门员扑到了！':'第 '+tries+' 次射门',1,'西市球门')
      old.subVectors(p,market)
      flight(p,v,dt)
      const hit=strike('football',old,q.subVectors(p,market),v)
      if(!save&&gap(p,keeper)<.565&&p.y<1.81){
        save=true;v.set((p.x-keeper.x)*4,2.12,4.18)
      }
      if(hit===Contact.Score&&!save){won=.001;h.cue('play:chime')}
      else if(flying>1.34||p.y<.104||save&&v.y<0||p.z<market.z-.75){
        flying=0;paused=.68;h.say(save?'被扑出，再试另一侧！':'偏了，再来一脚',880);h.cue('play:miss')
      }
      return
    }
    // Aim with A/D or time the default shot while the keeper moves.
    localPoint(toe,r.p,heading(r.p,market),-.094,.142,.575)
    p.lerp(toe,1-Math.exp(-dt*19))
    const s=Number(h.down('KeyD'))-Number(h.down('KeyA'))
    active.x=clamp(active.x+s*2.96*dt,-1.758,1.758)
    if(!s)active.x*=Math.exp(-dt*.32)
    if(h.hit('KeyX')||h.down('KeyX'))held=true
    if(held)charge+=dt
    const power=keyPower(charge)
    target.set(market.x+active.x,1.025+(held?power-.64:0)*3.38,market.z)
    dot.visible=goal.visible=true
    dot.position.copy(target);goal.position.copy(keeper);goal.position.y=.02
    if(held&&!h.down('KeyX')){
      held=false;tries++;charge=0;flying=.001
      launch(v,p,aim.copy(target),.576-.226*power)
      h.cue('ball',p,.85);r.act('kick',1.219,.469)
    }
    r.status(held?powerHint(power):r.key('A')+' / '+r.key('D')+' 调方向 · '+r.x+' 蓄力射门 · 54%～74%',power,'西市球门')
  }
}

export const shootingGame:Sport={
  id:'basket',name:'白虎公园篮球赛',start:[-49,.041,-47.25],time:36,play:shooting,
  rules:'三人同场，各投六球。近投 2 分、六米外 3 分。拿到 12 分并列第一即可三星。'
}
export const soccerGame:Sport={
  id:'soccer',name:'西市足球挑战',start:[-56.82,0,-106.64],yaw:-PI/2,time:65,play:alley,
  rules:'沿街带球穿过七道门，再调方向避开守门员。速度和控球都会影响得分，835 分获三星。'
}

// A throw shows its landing lane before leaving the other player's hands.
// Sprinting, jumping over a low pass and catching at arm's reach all count.
function dodge(r:Round){
  const {h}=r,centre=sportsHall,n=14
  const opponents=[-2.15,2.15].map((x,i)=>{
    const at=ground(centre,x,-4.32)
    r.player(i,at)
    return at
  })
  const ball=r.ball('volleyball',opponents[0]),p=ball.position,v=vec(),target=vec(),hand=vec()
  const zone=r.mesh('red',r.p,.61),ready=r.mesh('safe',r.p,.94)
  const shadow=r.mesh('blue',r.p,.245)
  let wait=1.55,round=0,lives=4,caught=0,passed=0,guard=0,cool=0,air=0,returning=false,last=0,caughtAt=0
  let index=0
  r.view(PI,.302,5.16)
  r.after=()=>{
    r.w.pos.x=clamp(r.w.pos.x,centre.x-3.32,centre.x+3.32)
    r.w.pos.z=clamp(r.w.pos.z,centre.z+.91,centre.z+5.7)
    const a=heading(r.p,opponents[index])
    if(guard>0||caughtAt>0){
      localPoint(hand,r.p,a,0,.998,.383)
      r.hold(hand,a)
      if(caughtAt>0)p.copy(hand)
    }
  }
  function next(){
    wait=.98+(.2*r.random())-.018*round;air=0;returning=false;round++
    index=r.random()<.5?0:1
    last=0;zone.visible=ready.visible=shadow.visible=false
  }
  return (dt:number)=>{
    if(!lives||round===n||!r.left){
      const score=passed+3*caught
      return r.end(grade(score,5,11,19),'闪过 '+passed+' 球 · 接住 '+caught+' 球 · 余 '+lives+' 次机会',score)
    }
    const thrower=opponents[index]
    guard=max(0,guard-dt);cool=max(0,cool-dt)
    if(h.hit('KeyX')&&cool<=0&&!returning){
      guard=.32;cool=.79
    }
    ready.visible=guard>0
    ready.position.set(r.p.x,centre.y,r.p.z)
    if(wait>0){
      ball.visible=true
      wait-=dt
      for(let i=0;i<opponents.length;i++){
        const at=opponents[i]
        at.x=centre.x+(i?1.98:-1.98)+.858*sin(2.13*r.clock+i*2.72)
        r.pin(i,at,heading(at,r.p),false,i===index&&wait<.268?'wave':'watch',abs(1.827*cos(2.13*r.clock+i*2.72)))
      }
      localPoint(p,thrower,heading(thrower,r.p),0,1.01+.298*smooth(.34,0,wait),.33)
      if(wait>.35||!zone.visible){
        target.set(clamp(r.p.x+.114*r.w.vel.x,centre.x-3.31,centre.x+3.31),centre.y+(round%3===1?.26:.887),r.p.z)
        zone.position.copy(target);zone.position.y=centre.y
        zone.visible=true
      }
      if(wait<=0){
        air=.001
        launch(v,p,target,clamp(gap(p,target)/(8.27+round*.264),.54,1.036))
        h.cue('ball',p,.61)
      }
    }else if(caughtAt>0){
      caughtAt-=dt
      if(caughtAt<=0){
        launch(v,p,localPoint(target,thrower,0,0,1.22,.32),.69)
        air=.001;h.cue('ball',p,.64)
      }
    }else{
      air+=dt;flight(p,v,dt);ball.rotation.x+=dt*12
      shadow.visible=true;shadow.position.set(p.x,centre.y,p.z)
      if(returning){
        if(air>.68){r.pin(index,thrower,0,false,'cheer');next()}
      }else{
        const range=gap(r.p,p),height=p.y-r.p.y
        if(guard>0&&range<1.23&&height>.076&&height<1.834){
          caught++;returning=true;caughtAt=.204;zone.visible=shadow.visible=false
          h.cue('play:chime');h.say('接稳了！加 3 分',690)
        }else if(range<.429&&height>-.045&&height<1.571){
          lives--;h.cue('play:miss');h.say('碰到球了，还能失误 '+lives+' 次',680)
          next()
        }else if(p.z>centre.z+6||p.y<centre.y+.109||air>1.43){
          passed++;h.cue('play:tick');next()
        }else if(range<1.96&&last===0){h.cue('play:count',undefined,.53);last=1}
      }
    }
    const hint=guard>0?'双手接球':returning?'回传 +3':cool>0?'收手中 · 移动闪开':last?'现在按 '+r.x+'！':'横移或跳起闪开 · '+r.x+' 接球'
    r.status(hint+' · '+(passed+3*caught)+' 分',round/n,'第 '+min(n,round+1)+' 球 / 14 · 余 '+lives+' 次')
  }
}
export const dodgeGame:Sport={
  id:'dodge',name:'校园躲避球',start:[-9,0,4.07],indoor:true,time:45,play:dodge,
  rules:'两位同学轮流传 14 球，闪开得 1 分，迎球接住得 3 分。四次失误结束，19 分获三星。'
}
