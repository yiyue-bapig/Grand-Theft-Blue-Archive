import {PI,TAU,abs,cos,max,min,mix,sin,smooth,vec} from './math'
import {ground,type Round,type Sport} from './sports-stage'
import {gap,heading} from './sports-ball'
import {sportsHall} from './sports-courts'

// Alternate hiding places require returning to the real neighbourhood.
// The initial marker is a landmark, not the location of the student.
export const hidingPlaces:[string,number,number,[number,number,string],[number,number,string]][]=[
  ['白虎公园',-21,-37.52,[-33.88,-42.37,'长凳旁的花架下'],[-22,-45.5,'晨练石屏前']],
  ['梅花园',-109,-13,[-102,-10.19,'双人秋千外侧'],[-115.68,-17.13,'彩虹滑梯后面']],
  ['西市长街',-73,-106,[-66.6,-110.39,'面馆门边'],[-79.95,-105.29,'南北小巷的路口']],
  ['玄武商会',35,-79,[39.74,-85.93,'集珍廊下'],[32.61,-78.82,'蜀香小馆外']],
  ['飞瀑水巷',99,-95,[103.71,-105.45,'垂钓处附近'],[104.02,-85.11,'打水漂的岸边']]
]
function hiding(r:Round){
  const {h}=r
  const friends=hidingPlaces.map(([label,x,z,a,b],i)=>{
    const [u,v,clue]=r.random()<.5?a:b
    const y=h.g.city.space.ground(u,v,.46,undefined,false).height
    const pos=r.player(i,vec(u,y,v))
    const door=vec(x,0,z)
    r.pin(i,pos,heading(pos,door),false,'watch')
    return {pos,label,clue,door,found:false,revealed:false}
  })
  const marker=r.mesh('pointer',vec())
  let count=0,cost=0,playback=0,cur=0,old=-1
  function finish(){
    const score=count*150+Math.floor(count===5?r.left*1.5:0)-cost
    r.end(count===5&&score>=795?3:count>=4?2:count>=1?1:0,'找到 '+count+' / 5 人 · 提示扣分 '+cost,score)
  }
  return (dt:number)=>{
    if(r.left<=0)return finish()
    if(old!==-1&&((playback-=dt)<=0)){r.remove(old);old=-1}
    if(count===friends.length){if(old===-1)finish();return}
    let distance=Infinity
    for(let i=0;i<friends.length;i++){
      const f=friends[i]
      if(f.found)continue
      const d=f.pos.distanceTo(r.p)
      if(d<distance){distance=d;cur=i}
    }
    const f=friends[cur],at=f.pos
    if(h.hit('KeyX')&&!f.revealed&&distance>3.1){
      f.revealed=true;cost+=24;h.cue('play:tick')
    }
    marker.visible=distance<7||f.revealed&&distance<48
    marker.position.set(at.x,at.y+1.98+.094*sin(r.clock*4),at.z)
    h.target(f.revealed||distance<7?at:f.door,f.revealed?'藏身处':f.label)
    const near=distance<2.16&&!h.g.active&&h.g.walker.grounded
    let visible=near
    if(near)for(let j=1;j<8;j++){
      const x=mix(r.p.x,at.x,j/8),z=mix(r.p.z,at.z,j/8)
      if(h.g.city.space.obstacle(x,at.y+.816,z,.054,.193)){visible=false;break}
    }
    if(visible)h.offer('找到这位同学',()=>{
      if(!r.active||f.found)return
      f.found=true;count++
      if(old!==-1)r.remove(old)
      old=cur;playback=.91
      r.pin(cur,at,heading(at,r.p),false,'cheer')
      r.w.greet('five',at)
      h.cue('play:chime')
      h.say('找到啦！  '+count+' / 5',940)
    },85)
    const hint=distance<7?h.g.active?'下车走近同学':visible?'打个招呼':'再靠近一点':
      f.revealed?'已标出藏身处':r.x+' 提示 −24'
    r.status(f.label+' · '+f.clue+' · '+Math.ceil(distance)+' 米 · '+hint,count/5,'全校捉迷藏 '+count+' / 5')
  }
}

const garden=vec(24,.041,-46)
function balloons(r:Round){
  const {h}=r
  const pupils=[0,1].map((i)=>({
    p:r.player(i,ground(garden,(i?1:-1)*4.36,-3.85)),score:0,to:-1,wait:0
  }))
  const colors=[0,1,2,3,4,5,6,7,8,9].map(i=>{
    const rare=i%4===0
    const light=r.mesh(rare?'prize':'balloon',garden)
    return {rare,light,p:light.position,ring:r.mesh(rare?'gold':'blue',garden,.359),delay:0}
  })
  function place(i:number){
    const item=colors[i],p=item.p
    for(let a=0;a<16;a++){
      p.set(garden.x+(r.random()-.5)*12.68,garden.y,garden.z+(r.random()-.5)*11.58)
      if(gap(p,r.p)>1.6&&!colors.some((o,j)=>i!==j&&o.delay<=0&&gap(o.p,p)<1.8)&&
         !pupils.some(n=>gap(n.p,p)<1.51))break
    }
    item.ring.position.copy(p)
    item.ring.visible=item.light.visible=true
  }
  colors.forEach((_,i)=>place(i))
  if(!h.book)r.view(PI,.334,5.52)
  let score=0,collected=0,streak=0,bonus=0
  return (dt:number)=>{
    if(!r.left){
      const win=pupils.every(o=>score>o.score)
      return r.end(win&&score>=27?3:score>=17?2:score>=5?1:0,
        '抢到 '+collected+' 个 · 你 '+score+' 分 · 晴晴 '+pupils[0].score+' · 小菱 '+pupils[1].score,score)
    }
    bonus=max(0,bonus-dt)
    let closest=Infinity,to=-1
    for(let i=0;i<colors.length;i++){
      const o=colors[i]
      if(o.delay>0){
        o.delay-=dt
        if(o.delay<=0)place(i)
        continue
      }
      o.p.y=garden.y+(o.rare?2.14:1.2)+.073*sin(3*r.clock+i)
      o.light.rotation.z=.103*sin(r.clock*2+i*4)
      const d=gap(o.p,r.p),reach=d<.86&&r.p.y+1.669>=o.p.y&&r.p.y<o.p.y
      const npc=o.rare?-1:pupils.findIndex(q=>gap(o.p,q.p)<.63)
      if(reach||npc>=0){
        o.light.visible=o.ring.visible=false;o.delay=1.92+r.random()*1.31
        if(reach){
          streak=bonus>0?streak+1:1;bonus=1.68
          const value=(o.rare?3:1)+(streak>2?1:0)
          score+=value;collected++
          if(value>1)h.say((o.rare?'金气球':'连抢 '+streak+' 个')+' +'+value,770)
          h.cue(value>1?'play:chime':'play:tick')
        }else{
          pupils[npc].score++
          pupils[npc].wait=.26
          r.move(npc,pupils[npc].p,'cheer')
        }
        for(const q of pupils)if(q.to===i)q.to=-1
      }else if(d<closest){closest=d;to=i}
    }
    for(let i=0;i<pupils.length;i++){
      const q=pupils[i]
      if((q.wait-=dt)>0)continue
      q.wait=.32
      let best=Infinity,choice=-1
      for(let j=0;j<colors.length;j++){
        const o=colors[j]
        if(o.rare||o.delay>0)continue
        const d=gap(o.p,q.p)+(pupils[1-i].to===j?4:0)
        if(d<best){best=d;choice=j}
      }
      if(choice<0)continue
      q.to=choice
      r.move(i,colors[choice].ring.position)
    }
    if(to>=0)h.target(colors[to].p,colors[to].rare?'跳起抢金球':'蓝气球')
    r.status('金球跳起抢 +3 · 连抢加分　'+(bonus?'连抢 '+streak+' 个':'快追！'),bonus/1.68,
      '你 '+score+'　晴晴 '+pupils[0].score+'　小菱 '+pupils[1].score)
  }
}
export const hideGame:Sport={
  id:'hide',name:'全校捉迷藏',time:210,start:[-21,.065,-37.52],play:hiding,
  rules:'五位同学藏在校园各处。按线索寻找，靠近后打招呼。可乘车赶路，用提示扣 24 分。找齐且满 795 分获三星。'
}
export const balloonGame:Sport={
  id:'balloons',name:'气球争夺战',time:40,start:[24,.041,-40.38],play:balloons,
  rules:'和两名同学抢气球。蓝球 1 分，金球跳起拿 3 分。连续捡到第三个起每个多 1 分。独占第一且满 27 分获三星。'
}

function chairs(r:Round){
  const {h}=r,c=sportsHall,rounds=3
  const seats=Array.from({length:rounds},()=>r.mesh('stool',c))
  const turns=Array.from({length:rounds+1},(_,i)=>{
    const pos=ground(c,0,2.45)
    if(i)r.player(i-1,pos)
    return {pos,from:vec(),yaw:0,chair:-1,reach:0,react:0,moving:true}
  })
  const aim=r.mesh('gold',c,.625)
  const tune=['do','mi','sol','la','sol','mi','re','mi']
  let pass=0,count=rounds,phase=0,delay=0,score=0,age=0,finish=-1,sound=0,note=0,direction=1,rotation=0
  let result=0,misses=0,circle=2.45,speed=1.14
  function line(){
    count=rounds-pass;phase=age=delay=sound=0;finish=-1
    rotation=0;direction=pass%2?-1:1
    result=2.97+r.random()*2.66
    for(let j=0;j<rounds;j++){
      const mesh=seats[j],angle=TAU*j/count,radius=count===1?0:count===2?.87:1.32
      mesh.position.set(c.x+radius*sin(angle),c.y,c.z+radius*cos(angle))
      mesh.visible=j<count
    }
    for(let i=0;i<turns.length;i++){
      const q=turns[i]
      q.chair=-1;q.reach=0;q.moving=true
      q.react=.42+.38*r.random()+.132*(count-1)
    }
    aim.visible=false
  }
  function claim(i:number){
    let id=-1,best=Infinity
    const q=turns[i]
    for(let j=0;j<count;j++){
      if(turns.some(o=>o.chair===j))continue
      const d=gap(q.pos,seats[j].position)
      if(d<best){best=d;id=j}
    }
    if(id===-1)return false
    q.chair=id;q.from.copy(q.pos)
    q.yaw=id===0&&count===1?q.yaw:heading(c,seats[id].position)
    if(!i){
      h.cue('sit',r.p)
      score+=Math.round(max(24,320-age*260-best*18))-12*misses
      h.say('坐稳！反应 '+Math.round(age*1000)+' 毫秒',980)
    }
    return true
  }
  function show(i:number){
    const q=turns[i],seated=q.reach>=.98
    const pace=q.moving?speed*circle:0
    if(i)r.pin(i-1,q.pos,q.yaw,seated,q.moving?undefined:'watch',pace)
    else{
      r.place(q.pos,q.yaw,seated?'sit':q.moving?'move':'idle',pace)
      if(q.reach>0)r.w.motion.seatWeight=smooth(.47,1,q.reach)
    }
  }
  line()
  r.view(PI,.57,6.56)
  r.after=()=>show(0)
  return (dt:number)=>{
    h.block()
    if(!r.left||pass===rounds)return r.end(pass,'抢到 '+pass+' 次座位 · '+max(0,score)+' 分',score)
    age+=dt;delay=max(0,delay-dt)
    let hint=''
    if(phase===0){
      const target=h.down('KeyW')?1.62:h.down('KeyS')?.64:1.11
      speed=mix(speed,target,.129)
      circle=mix(circle,count===1?1.42:2.33,.083)
      rotation+=direction*dt*speed
      for(let i=0;i<turns.length;i++){
        const a=rotation+i*TAU/turns.length,q=turns[i]
        q.pos.set(c.x+sin(a)*circle,c.y,c.z+cos(a)*circle)
        q.yaw=a+direction*PI/2
      }
      if((sound-=dt)<=0){
        h.cue('play:'+tune[note++%tune.length],undefined,.52)
        sound=.321-.037*pass
      }
      if(h.hit('KeyX')){delay=.704;misses++;h.cue('play:miss')}
      if(age>=result){
        phase=1;age=0;h.cue('play:start')
        for(const q of turns)q.moving=false
        aim.visible=true
      }
      hint=delay>0?'抢早了，稍等':'跟着音乐走 · '+r.key('W')+' 快 / '+r.key('S')+' 慢 · 乐停按 '+r.x
    }else{
      if(phase===1){
        if(h.hit('KeyX')&&!delay&&turns[0].chair<0)claim(0)
        for(let i=1;i<turns.length;i++)if(age>=turns[i].react&&turns[i].chair<0)claim(i)
        let best=Infinity,open=0
        for(let j=0;j<count;j++)if(!turns.some(o=>o.chair===j)){
          const d=gap(turns[0].pos,seats[j].position)
          if(d<best){best=d;aim.position.copy(seats[j].position)}
          open++
        }
        aim.visible=!!open&&turns[0].chair<0
        if(!open){
          phase=2;age=0
          finish=turns.findIndex(o=>o.chair<0)
          if(finish===0)h.cue('play:miss')
        }
      }
      for(let i=0;i<turns.length;i++){
        const q=turns[i]
        if(q.chair<0)continue
        q.reach=min(1,q.reach+dt*2.83)
        q.pos.lerpVectors(q.from,seats[q.chair].position,smooth(0,1,q.reach))
        q.pos.y+=smooth(.49,1,q.reach)*(i?.478:.255)
      }
      hint=turns[0].chair>=0?'已占座':phase===2?'慢了一步':delay>0?'抢早了，稍等':'乐停！现在按 '+r.x+' 抢座！'
      if(phase===2&&age>.986){
        if(!finish)return r.end(pass,'抢到 '+pass+' 次座位 · 第 '+(count+1)+' 名',score)
        pass++
        if(pass===rounds)return r.end(3,'三轮全胜！反应得分 '+max(0,score),score)
        r.remove(finish-1)
        turns.splice(finish,1);r.guests.splice(finish-1,1)
        line()
      }
    }
    for(let i=1;i<turns.length;i++)show(i)
    r.status(hint,phase===1?1:pass/rounds,'抢椅子 · 第 '+(pass+1)+' 轮')
  }
}

function food(r:Round){
  const {h}=r,table=vec(-75.8,0,-111.4)
  r.place(ground(table,0,.83),PI,'idle')
  r.mesh('snacks',table)
  const diners=[ground(table,-1.48,.83),ground(table,1.48,.83)]
  const trays=[-1.48,0,1.48].map((x,i)=>{
    const at=ground(table,x,.83)
    if(i!==1){const id=i===0?0:1;r.player(id,at);r.pin(id,at,PI,false,'watch')}
    return r.mesh('plate',vec(at.x-.13,table.y+.746,table.z))
  })
  const cursor=r.mesh('pointer',table)
  const anchor=r.mesh('safe',table,.137)
  anchor.position.y=.747
  const pattern=Array.from({length:14},(_,i)=>i%4===3||i>1&&r.random()<.27)
  const rivals=[0,0]
  let pos=0,elapsed=0,score=0,hits=0,perfect=0,combo=0,done=false,report='',signal=false
  r.view(PI+.71,.254,3.4)
  return (dt:number)=>{
    h.block()
    if(!r.left||pos===pattern.length){
      const high=Math.max(...rivals)
      return r.end(score>=high&&score>=1100?3:score>=720?2:score>=280?1:0,'成功 '+hits+' 口 · 精准 '+perfect+' 次 · 你 '+score+' 分 · 同学最高 '+high,score)
    }
    const drink=pattern[pos],span=1.8-pos*.034,progress=(elapsed+=dt)/span
    cursor.position.set(table.x+(progress-.6)*1.369,.816,table.z-.012)
    cursor.rotation.y=r.clock*2
    const error=abs(progress-.6)
    if(progress>=.493&&!signal){
      h.cue('play:'+(drink?'la':'do'));signal=true
    }
    const tap=h.hit('KeyX'),sip=h.hit('KeyE')
    if(!done&&(tap||sip||progress>.794)){
      const hit=error<=.18&&tap!==sip&&sip===drink
      const exact=hit&&error<=.089
      if(hit){
        combo++;hits++;if(exact)perfect++
        const add=(exact?100:64)+min(combo-1,5)*5
        score+=add
        report=(exact?'精准':'接上了')+' +'+add+' · '+combo+' 连'
        h.cue('play:'+(exact?'chime':'tick'),undefined,.37)
        r.act(drink?'sip':'sample',drink?2.45:2.14,0,1.94)
      }else{
        report=progress>.794?'错过节拍':sip===drink?'提前了':'拿错了'
        combo=0;h.cue('play:miss')
      }
      done=true
    }
    if(progress>=.391&&progress-dt/span<.391)for(let i=0;i<2;i++)r.pin(i,diners[i],PI,false,'snack')
    const scale=done&&combo>0?1-.74*smooth(.68,.98,progress):1
    trays[1].scale.setScalar(scale)
    trays[0].scale.setScalar(1-.65*smooth(.64,.99,progress))
    trays[2].scale.setScalar(1-.65*smooth(.597,.96,progress))
    const hint=done?report:((drink?r.key('E')+' 喝茶':r.x+' 点心')+(error<.18?' · 现在按！':' · 等指针到青圈'))
    const next=pos+1<pattern.length?' · 下口 '+(pattern[pos+1]?'茶':'点心'):''
    r.status(hint+next,progress,'第 '+(pos+1)+' / 14 口 · '+score+' 分')
    if(progress>=1){
      for(let i=0;i<2;i++){
        const n=r.random()
        rivals[i]+=n<.16?0:n<.68?64:100
        r.pin(i,diners[i],PI,false,'watch')
      }
      elapsed=0;done=signal=false;pos++
    }
  }
}
export const chairsGame:Sport={
  id:'chairs',name:'抢椅子大赛',time:32,start:[-9,0,2.45],indoor:true,play:chairs,
  rules:'随音乐自动绕圈。乐声停下、金圈亮起时抢座。提前按会短暂失去机会。连赢三轮获三星。'
}
export const foodGame:Sport={
  id:'food',name:'大胃王挑战',time:26,start:[-75.8,0,-110.57],play:food,
  rules:'跟着 14 拍点心和茶的顺序，指针移到青圈时按对应键。连击有奖励。超过两位同学并满 1100 分获三星。'
}
