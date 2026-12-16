// Simulation checks on the actual offline game. Isolated contexts only.
// Set up a stopped patrol on an open road, then use the regular F binding.
export async function patrolChecks(page){
  await page.evaluate(()=>{
    const {game:g}=lab,w=g.walker,f=g.fleet,h=g.live,life=g.life
    g.frame=()=>{};g.opt.remember=g.opt.autoCycle=false;h.resume();g.input.clear()
    g.opt.traffic=0;f.trafficLevel(0)
    const tick=(n=1)=>{for(let j=0;j<n;j++){g.simulate();g.lens.update(1/60,g.elapsed,w,g.view)}}
    const heat=n=>h.call('heat:set',n)
    const state=()=>h.call('heat:state')
    const check=(v,msg)=>{if(!v)throw Error(msg)}

    g.teleport(-35,.081,-62.18,Math.PI/2)
    tick(8)
    function stage(index){
      const c=f.patrol(index)
      c.place(-35,.081,-62.18,Math.PI/2)
      f.visible(c,true);c.halt();f.refreshDrivers()
      const b=c.body
      w.teleport(b.x+1.62*b.c,b.bottom,b.z-1.62*b.s,c.yaw)
      w.grounded=true
      const dist=f.canBoard(w)
      check(isFinite(dist)&&f.nearestCar===c,'patrol not selectable')
      return c
    }
    function take(c){
      const evt=(name)=>window.dispatchEvent(new KeyboardEvent(name,{code:'KeyF',bubbles:true,cancelable:true}))
      evt('keydown');tick();evt('keyup')
      check(f.transfer?.mode==='take','no takeover')
      let pulled=false,d=0
      for(let i=0;i<350&&f.transferring;i++){
        tick()
        d=Math.max(d,c.rig.root.userData.doorOpen)
        pulled||=c.rig.root.userData.driverExit>.3
      }
      check(f.active===c&&c.police===0&&f.claim?.officer&&pulled&&d>.85,'seating conflict')
      return f.claim.owner
    }
    heat(3)
    const c=stage(0),officer=take(c)
    let door=0,grab=0,climb=false
    for(let k=0;k<450&&f.claim;k++){
      tick();door=Math.max(door,c.rig.root.userData.doorOpen)
      grab=Math.max(grab,w.motion.transfer?.yanked||0)
      climb||=!!officer.doorAction?.boarding
    }
    check(c.police===1&&!f.active&&door>.88&&grab>.8&&climb,'failed to reclaim')
    heat(0);f.dismissPatrols();g.teleport(-35,.081,-62.18,Math.PI/2);tick(55)
    heat(3)
    const b=stage(0),failed=take(b)
    g.input.pressed.add('KeyW')
    for(let k=0;k<80&&f.claim;k++)tick()
    let responding=false
    for(let j=0;j<37;j++){tick();responding||=!!failed.angry}
    g.input.pressed.delete('KeyW')
    check(!responding&&!state().armed,'early retaliation after car theft')
    state().seconds=30-1/60
    tick()
    check(!state().armed&&!failed.relic,'escalation at exactly 30s')
    for(let j=0;j<12;j++){tick();responding||=!!(failed.angry&&failed.relic)}
    check(state().armed&&responding,'displaced patrol did not engage after 30s')
    const save=f.wearSnapshot(),stolen=save.cars.find(row=>row.id===save.active)
    check(stolen?.kind==='patrol'&&stolen.released,'patrol ownership not saved')
    check(!f.claim&&f.active===b&&b.police===0&&failed.company?.patrol&&!failed.fleeing,'no foot response')
    heat(0);tick(4)
    check(f.active===b&&b.body.active&&!b.police&&!failed.company,'dismissal')
    f.leave(w)
    g.teleport(144.85,.1,-12.15,Math.PI/2)
    tick(18)
    const home=life.visiblePeople.filter(q=>q.figure.look===2&&!q.company)
    const names=home.map(q=>q.figure.mesh.name)
    check(home.length>=2,'guard roster')
    heat(3)
    tick(10)
    check(home.every(q=>q.company?.patrol),'missing local')
    let active=false,arrest=0
    for(let i=0;i<230&&!g.care.active;i++){tick();active||=home.some(q=>q.angry);arrest=Math.max(arrest,state().arrest)}
    check(!active&&!state().armed&&arrest>0,'chase should allow arrest without attack')
    check(!life.visiblePeople.some(q=>q.figure.look!==2&&q.company?.patrol),'civilian recruited')
    heat(0);tick(3)
    check(home.every((q,i)=>!q.company&&!q.angry&&q.figure.mesh.name===names[i]),'duty not restored')
    const events=[],release=life.onRelic
    life.onRelic=(...args)=>{if(args[3])events.push(args[2]);return release(...args)}
    function expectResponse(label){
      const start=events.length
      let drawn=false
      for(let j=0;j<142&&events.length===start;j++){
        tick()
        drawn||=home.some(q=>q.company?.patrol&&q.angry&&q.relic>0)
      }
      check(drawn&&events.length>start,label+' did not produce an attack')
    }
    heat(5);tick(24)
    check(!state().armed&&home.every(q=>!q.angry&&!q.relic),'high stars bypassed chase')
    state().seconds=30-1/60
    heat(1);tick()
    check(!state().armed&&events.length===0,'early escalation')
    tick()
    check(state().armed,'timer reset on level change')
    expectResponse('one star timeout')
    heat(0);tick(8)
    check(!state().armed&&home.every(q=>!q.angry&&!q.relic),'response not cleared')
    const guard=home.find(q=>q.role==='guard'&&life.targets.includes(q)&&!q.motionLocked)
    g.opt.flow=f.freeResponse=true
    check(guard&&life.relicHit(guard,w.pos,4),'initial contact')
    check(state().level===1&&!state().armed&&!guard.relic,'opening hit escalated')
    // A second contact from the same simulation step is still one action.
    const other=home.find(q=>q!==guard&&life.targets.includes(q)&&!q.motionLocked)
    check(other&&life.relicHit(other,w.pos,4)&&!state().armed,'same action counted twice')
    tick(48)
    check(!state().armed&&!home.some(q=>q.relic),'roster bypassed initial pursuit')
    h.call('heat:incident','街头冲突',1,{down:false})
    check(!state().armed,'civilian conflict escalated response')
    check(life.relicHit(guard,w.pos,4)&&state().armed&&state().seconds<2,'follow-up hit ignored')
    expectResponse('follow-up')
    heat(5);tick(3)
    check(state().armed,'response lost on level change')
    heat(0);tick(3)
    check(!state().armed&&home.every(q=>!q.relic),'second dismissal')
    life.onRelic=release

  })
  console.log('Dispatch, recovery, 30s boundary, one-star response, repeat hit, crowd and reset OK')
  await page.reload({waitUntil:'commit',timeout:150000})
  await page.waitForFunction(()=>window.lab?.game&&lab.studio.frameId>2,null,{timeout:150000})
  await page.evaluate(()=>{
    const {game:g}=lab,w=g.walker,f=g.fleet,h=g.live,life=g.life
    g.frame=()=>{};g.opt.remember=g.opt.autoCycle=false;h.resume();g.input.clear()
    g.opt.traffic=0;f.trafficLevel(0)
    const tick=(n=1)=>{for(let j=0;j<n;j++){g.simulate();g.lens.update(1/60,g.elapsed,w,g.view)}}
    const check=(v,msg)=>{if(!v)throw Error(msg)}
    g.teleport(-35,.081,-62.18,Math.PI/2);tick(12)
    let c
    for(const path of f.roadMap.circuits){
      for(let m=0;m<180&&!c;m+=11)c=f.streetDriver('patrol',path,m,1,8)
      if(c)break
    }
    check(c,'service car')
    c.place(-35,.081,-62.18,Math.PI/2,0)
    c.traffic.pause=2;c.halt();f.refreshDrivers()
    const b=c.body
    w.teleport(b.x+1.62*b.c,b.bottom,b.z-1.62*b.s,c.yaw)
    w.grounded=true
    check(isFinite(f.canBoard(w))&&f.nearestCar===c,'cannot enter service car')
    const evt=(name)=>window.dispatchEvent(new KeyboardEvent(name,{code:'KeyF',bubbles:true,cancelable:true}))
    evt('keydown');tick();evt('keyup')
    check(f.transfer?.mode==='take','service F key')
    for(let j=0;j<350&&f.transferring;j++)tick()
    const owner=f.claim?.owner
    check(c===f.active&&owner?.figure.look===2&&f.claim?.officer&&!owner.fleeing,'no claim')
    for(let k=0;k<450&&f.claim;k++)tick()
    check(c.traffic&&!f.active&&!owner.company,'service car did not return')
    h.call('heat:set',0);tick(4)
    g.teleport(144.85,.1,-12.15,Math.PI/2)
    g.opt.invincible=true;g.combat.invincible=true
    tick(18)
    const home=life.visiblePeople.filter(q=>q.figure.look===2&&!q.company)
    h.call('heat:set',1)
    let escort,progress=0
    for(let j=0;j<600&&!g.care.active;j++){tick();progress=Math.max(progress,h.call('heat:state').arrest)}
    escort=g.care.custody?.actor
    check(g.care.event?.kind==='caught'&&home.includes(escort),'resident arrest')
    for(let j=0;j<300&&g.care.active;j++){
       const r=g.care.clock(1/60)
       if(r>0)g.simulate()
       g.care.pose()
    }
    tick(6)
    check(!home.some(q=>q.company?.patrol||q.angry),'did not release')

  })
  console.log('Street patrol, resident arrest and escort OK')
  await careChecks(page)
}

// A skipped trip to the clinic and a full trip to the station must both
// restore the entire map, including streets beyond the previous 100 m limit.
export async function careChecks(page){
  for(const kind of ['down','caught']){
   await page.evaluate(kind=>{
     const {game:g}=lab,h=g.live,w=g.walker,f=g.fleet,care=g.care
     g.frame=()=>{};h.resume();g.input.clear();g.opt.remember=false;g.opt.traffic=0;f.trafficLevel(0)
     g.opt.invincible=g.combat.invincible=false
     const tick=n=>{for(let i=0;i<n;i++)g.simulate()}
     const go=()=>{g.teleport(-35,.081,-62.18,Math.PI/2);tick(12)}
     go()
     const source=w.pos.clone(),near=(p)=>p.distanceToSquared(source)<65**2
     const car=(id,x)=>{
      const c=f.reserve(id);c.place(x,.081,-62.18,Math.PI/2);f.visible(c,true);c.halt()
      if(!c.wear.wrecked)f.wreckNow(c)
      return c
     }
     const c=car('sedan',-28),other=car('mini',103)
     const poles=g.props.stands.filter(st=>st.pole&&near(st.home)&&!st.changed&&st.home.distanceTo(source)>10)
     const pole=poles[0]
     const distant=g.props.stands.find(st=>st.pole&&!st.changed&&st.home.distanceTo(source)>165)
     for(const st of [pole,distant])st.pole.body.giveWay(1,0,17,4,0)
     const state=()=>h.call('world:state').sites
     const sites=state().filter(o=>!o.temporary)
     const distance=o=>Math.hypot(o.x-source.x,o.z-source.z)
     const localSites=sites.filter(o=>distance(o)<50).slice(0,7)
     const remoteSites=sites.filter(o=>distance(o)>165).slice(0,5)
     for(const o of [...localSites,...remoteSites])h.call('world:break',[o.x,o.y+.35,o.z],2.7,1,false)
     const damaged=list=>state().some(o=>o.damage>0&&list.some(s=>s.id===o.id))
     const obj=g.life.objects.find(o=>near(o.pos))
     if(obj){obj.pos.x+=2;obj.toppled=true}
     const check=(ok,what)=>{if(!ok)throw Error(kind+' recovery: '+what)}
     check(c.wear.wrecked&&other.wear.wrecked&&pole.changed&&distant.changed&&damaged(localSites)&&damaged(remoteSites),'fixture setup')
     const marks=g.fx.contacts.marks.marks
     const track=(m,x)=>Object.assign(m,{x,z:-62.18,life:22,age:0})
     const local=track(marks.at(-1),-36),far=track(marks.at(-2),105)
     if(kind==='down')g.combat.hp=0
     else h.call('heat:caught',12,3,false)
     care.after()
     if(care.event?.kind!==kind)throw Error('no outcome '+kind)
     let restoredBefore=false
     for(let i=0;i<345&&care.active;i++){
       if(kind==='down'&&i===16)care.key('Space')
       const r=care.clock(1/60)
       if(r>0)g.simulate()
       care.pose()
       if(care.event&&!care.event.moved&&(!c.body.active||!c.wear.wrecked||!other.wear.wrecked))restoredBefore=true
     }
     check(!care.active&&!restoredBefore&&g.combat.hp===100,'transition')
     check(local.life===0&&far.life===0,'tyre tracks')
     const validate=()=>{
       check(!c.body.active&&!c.wear.wrecked&&!other.body.active&&!other.wear.wrecked,'near and distant wrecks')
       check(!pole.changed&&pole.pole.body.active&&!damaged(localSites)&&!obj?.changed,'street fixtures')
       check(!distant.changed&&distant.pole.body.active&&!damaged(remoteSites),'distant fixtures')
     }
     validate()
     go()
     validate()
   },kind)
  }
  console.log('Map-wide recovery on defeat and arrest OK')
}
