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
  await page.reload({waitUntil:'domcontentloaded',timeout:60000})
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
}
