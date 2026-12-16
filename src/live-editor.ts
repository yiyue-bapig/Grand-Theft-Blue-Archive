import type {Campus,Module,Page} from './campus-api'
import {abs,cos,hypot,sin} from './math'
import {blank,course,History,kinds,kit,marker,nameOf,piece,signature,vehicles,watercraft,xyz,
  fileLimit,type Design,type Kind,type Piece,type Vehicle} from './editor-course'
import {pack,parseTape,unpack,type Chart,type Tape} from './editor-replay'
import {Trial,clock,type Opponent} from './editor-race'
import {Layout} from './editor-world'
import {Cursor} from './editor-cursor'

type Sheet={history:History<Chart>,records:Map<string,Tape>}
type Tab='main'|'parts'|'race'|'share'|'help'|'files'|'pieces'
const names=['甲','乙','丙']
const vehicleIds=Object.keys(vehicles) as Vehicle[]
const categories=[['赛道与机关',0,9],['场地与家具',9,18],['小物件',18,24],['球类与场地',24,30]] as const
function inputStyle(e:HTMLInputElement|HTMLTextAreaElement,title:string){
  e.setAttribute('aria-label',title)
  e.placeholder=title
  e.style.cssText='display:block;width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #a4d9f3;border-radius:9px;color:#163f66;background:#f7fcff;font:inherit;font-size:14px;resize:vertical'
  e.spellcheck=false
}

export default function editor(h:Campus):Module{
  const g=h.g,field=new Layout(h),slots=new Map<number,Sheet>()
  const cursor=new Cursor(h,field,changed,undo,quickTest)
  let slot=0,tab:Tab='main',trial:Trial|undefined,rival:Opponent='best',loaded=false
  let focus:Piece|undefined,unsaved=false,notice='',pageNo=0
  let readyStart:Piece|undefined
  const label=(key:string)=>g.input.label(key)
  const ok=()=>cursor.active||h.free
  function load(n:number):Sheet{
    const cached=slots.get(n)
    if(cached)return cached
    const key='editor-'+n,raw=h.read<unknown>(key,null)
    let chart:Chart={design:blank()}
    if(raw!==null){
      try{
        if(typeof raw!=='string')throw Error()
        chart=unpack(raw)
      }catch{notice='本机图纸损坏，已打开空白页。可从分享文件恢复。'}
    }
    const sheet:Sheet={history:new History(chart),records:new Map()}
    const best=h.read<{id:string,tape:Tape}|null>(key+'-best',null)
    if(best?.id===signature(chart.design)){
      try{sheet.records.set(best.id,parseTape(best.tape,chart.design))}catch{notice='已略过损坏的个人轨迹。'}
    }
    slots.set(n,sheet)
    return sheet
  }
  function init(){
    if(loaded)return
    loaded=true
    const n=h.read('editor-slot',0)
    if(Number.isInteger(n)&&n>=0&&n<names.length)slot=n
    selectSlot(slot)
  }
  const sheet=()=>load(slot),history=()=>sheet().history,chart=()=>history().now
  const design=()=>chart().design
  const best=()=>sheet().records.get(signature(design()))
  function selectSlot(n:number){
    const was=cursor.active
    cursor.close();field.clear();cursor.forget()
    slot=n
    const {design:d,friend}=chart()
    focus=d.items.find(p=>p.kind==='start')??d.items[0]
    rival=friend?'friend':'best'
    cursor.select(focus?'gate':'start')
    if(was)notice='已保存上一张图纸'
    h.save('editor-slot',slot)
    tab='main'
  }
  function save(){
    const key='editor-'+slot,d=design()
    const saved=h.save(key,pack(d,chart().friend))
    const prior=best()
    const record=!prior||h.save(key+'-best',{id:signature(d),tape:prior})
    if((!saved||!record)&&!unsaved)h.say('本机存储不可用，请在分享页导出图纸',3100)
    unsaved=!saved||!record
    return !unsaved
  }
  function award(tape:Tape){
    const data=sheet().records,d=design(),id=signature(d)
    let valid:Tape
    try{valid=parseTape(tape,d)}catch{valid={ms:tape.ms}}
    data.delete(id)
    if(data.size>=8)data.delete(data.keys().next().value!)
    data.set(id,valid)
    return save()
  }
  function refresh(){
    if(field.enabled)field.clear()
    cursor.refresh(design().items)
    focus=undefined
    save()
  }
  function change(d:Design,friend?:Tape){
    history().set({design:d,friend})
    if(!friend&&rival==='friend')rival='best'
    refresh()
  }
  function changed(items:Piece[]){change({...design(),items})}
  function undo(redo:boolean){
    if(!history().step(redo)){h.say(redo?'没有可重做的操作':'没有可撤销的操作',890);return}
    refresh()
    rival=chart().friend?'friend':'best'
    h.say(redo?'已重做':'已撤销',720)
  }
  function enter(k?:Kind,p?:Piece,here=false){
    if(!ok()){h.say('请先结束当前活动');return}
    if(h.call('venue:inside')&&!h.call('venue:exit'))return
    if(k)cursor.select(k)
    cursor.enter(design().items,p??(here?undefined:focus),here)
    focus=undefined
    tab='main'
  }
  function roam(){
    if(!ok())return
    if(h.call('venue:inside')&&!h.call('venue:exit'))return
    const d=design(),path=course(d)
    cursor.close()
    if(!d.items.length){h.resume();return}
    const failed=field.deploy(d.items)
    readyStart=typeof path==='string'?undefined:path.start
    const a=readyStart??d.items.at(-1)!
    // Leave enough room to approach a ramp or a parked vehicle. If a
    // distant build site lacks a safe landing, keep the player in place.
    if(!g.active&&hypot(h.pos.x-a.x,h.pos.z-a.z)>12){
      for(const d of a.kind==='start'?[0,-3,-5]:[-4,-6,3,0]){
        const x=a.x+d*sin(a.yaw),z=a.z+d*cos(a.yaw),space=g.city.space
        const f=space.ground(x,z,a.y+.32)
        if(!f.body||!['platform','ground','stairs'].includes(f.body.feature)||f.height< -2.98||
          space.obstacle(x,f.height+.06,z,.4,1.72))continue
        if(h.go([x,f.height,z],a.yaw))break
      }
    }
    h.resume()
    h.say('场地已启用'+(failed?' · '+failed+' 件因空间不足未放下':'')+' · '+label('KeyK')+' 返回编辑',2500)
    tab='main'
  }
  function fail(msg:string){
    if(trial)h.cancel()
    h.open('editor')
    h.say(msg,3300)
  }
  function race(){
    const d=design(),path=course(d)
    if(typeof path==='string'){h.say(path);return}
    if(!ok()){h.say('请先结束当前活动');return}
    const {start,points}=path
    cursor.close()
    field.clear()
    tab='main'
    const a=new Trial(h,field,d.vehicle,points,rival,best(),chart().friend,award)
    const traffic=g.fleet.density,flow=g.fleet.freeResponse
    const cancel=()=>{
      if(trial!==a)return
      a.stop();trial=undefined;field.clear()
      g.fleet.freeResponse=flow
      g.fleet.trafficLevel(traffic)
    }
    const runSlot=slot,key=signature(d)
    const retry=()=>{
      if(trial===a)h.cancel()
      if(slot!==runSlot||signature(design())!==key){h.open('editor');h.say('图纸已改变，请重新选择路线');return}
      race()
    }
    if(!h.begin({id:'editor:'+key,title:d.name,cancel,retry}))return
    trial=a
    if(!h.go(xyz(start),start.yaw)){fail('请将起点移到可到达的位置');return}
    g.fleet.trafficLevel(0);g.fleet.freeResponse=false
    const missed=field.deploy(d.items)
    if(missed){fail(missed+' 件物品无法放下，请检查车位是否被占用或减少物件');return}
    if(!a.grid(start)){
      fail(watercraft(d.vehicle)?'请把起点移到开阔水面，并打开地面吸附':'起点无法容纳'+vehicles[d.vehicle]+'，请移到平坦空地并留出车身长度')
      return
    }
    field.hide(start)
  }
  function quickTest(){
    const path=course(design())
    if(typeof path==='string'){
      if(design().items.some(p=>p.kind==='start')&&design().items.some(p=>p.kind==='end'))h.say(path)
      else roam()
    }else race()
  }
  function setChart(next:Chart,page:Page){
    if(!ok())return
    const was=cursor.active
    cursor.close();cursor.forget()
    change(next.design,next.friend)
    focus=next.design.items.find(p=>p.kind==='start')??next.design.items[0]
    rival=next.friend?'friend':'best'
    tab='main'
    page.refresh(true)
    h.say('已载入'+next.design.name+' · 可撤销'+(was?'，点「开始摆放」回到场地':''),2300)
  }
  function template(page:Page){
    const items:Piece[]=[]
    for(const [kind,x,z] of [
      ['start',0,-46],['boost',0,-32],['gate',0,-26],['ramp',0,-14],['gate',0,24],
      ['barrier',-2.65,31],['barrier',2.65,31],['target',0,34],['end',0,47]
    ] as [Kind,number,number][]){
      items.push(piece(kind,x,g.city.space.ground(x,z,.42,undefined,false).height,z,0))
    }
    setChart({design:{v:1,name:'莲心桥 · 迎风一跃',vehicle:'mini',items}},page)
  }

  function share(p:Page){
    const d=design(),b=best(),friend=chart().friend
    const text=pack(d,b??friend)
    p.title('离线分享','把 JSON 文件或文本发给朋友。对方在此页导入后可直接试跑。')
    p.text(b?'附自己的最佳成绩 '+clock(b.ms)+(b.frames?' 和影子轨迹。':'。'):
      friend?'转发原好友的挑战。先跑出自己的纪录，就能附上自己的成绩。':'当前导出只含场景与路线。完赛后再导出会带上个人最佳成绩。')
    const area=document.createElement('textarea')
    inputStyle(area,'在此粘贴朋友的 JSON')
    area.rows=4;area.maxLength=fileLimit+1
    const replace=(raw:string)=>{
      try{setChart(unpack(raw),p)}
      catch(e){h.say('导入失败 · '+(e instanceof SyntaxError||!(e instanceof Error)?'请检查 JSON 格式':e.message),3000)}
    }
    const download=()=>{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([text],{type:'application/json;charset=utf-8'}))
      a.download='GTA：山海经-'+d.name+'.json'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),15000)
    }
    const copy=async()=>{
      area.value=text;area.focus();area.select()
      try{await navigator.clipboard.writeText(text);h.say('挑战已复制')}
      catch{h.say('已选中文本，请按 Ctrl+C 复制',2400)}
    }
    const choose=()=>{
      const input=document.createElement('input')
      input.type='file';input.accept='.json,application/json'
      input.onchange=async()=>{
        const f=input.files?.[0]
        if(!f)return
        if(f.size>fileLimit){h.say('文件不能超过 96 KB');return}
        try{
          const raw=await f.text()
          if(d===design()&&tab==='share'&&area.isConnected)replace(raw)
        }catch{h.say('无法读取该文件')}
      }
      input.click()
    }
    p.row(['导出 JSON',download,true],['复制分享文本',copy])
    p.section('导入到当前图纸')
    p.text('最多 96 KB，导入后可撤销。好友成绩与自己的纪录分开，修改赛道或载具后重新计时。')
    p.node(area)
    p.row(['导入粘贴内容',()=>replace(area.value.trim())],['选择文件',choose])
  }
  function menu(p:Page){
    init()
    const d=design(),items=d.items,b=best(),f=chart().friend,route=course(d)
    const show=(id:Tab)=>()=>{tab=id;pageNo=0;p.refresh(true)}
    const main=show('main')
    const controls=()=>p.row(['撤销',()=>{undo(false);p.refresh()},false,!history().past.length],
      ['重做',()=>{undo(true);p.refresh()},false,!history().future.length],
      ['清空',()=>{changed([]);p.refresh()},false,!items.length])
    if(trial){
      p.title(d.name,'正在试跑 · '+vehicles[d.vehicle])
      p.row(['继续比赛',()=>h.resume(),true],['重新出发',()=>{h.cancel();race()}])
      p.button('结束比赛并编辑',()=>{h.cancel();enter(undefined,items.find(p=>p.kind==='start'))})
      return
    }
    if(!ok()){
      p.title('场景编辑器','结束当前活动或换乘后，即可编辑和试跑。')
      return
    }
    if(tab!=='main')p.button('‹ 返回图纸',main)
    if(tab==='share'){share(p);return}
    if(tab==='help'){
      p.title('摆放操作','每次放置、移动或删除后自动保存在当前图纸。')
      p.text(['KeyW','KeyA','KeyS','KeyD'].map(label).join('')+' 移动光标 · 鼠标转视角 · 滚轮缩放')
      p.text(label('ShiftLeft')+' 加速 · '+label('AltLeft')+' 微调 · '+label('KeyQ')+' / '+label('KeyE')+' 旋转。单按转 15°，微调转 1°。')
      p.text(label('Space')+' 升高 · '+label('ControlLeft')+' 降低 · '+label('KeyF')+' 切换贴地。抬高后自动锁住高度，微调每次 1 厘米。')
      p.text('左键或回车放置 · 右键或 '+label('KeyI')+' 移动最近物件，再按一次取消 · '+label('KeyU')+' 删除')
      p.text(label('KeyX')+' 换下一件，按住 '+label('ShiftLeft')+' 反向 · '+label('KeyZ')+' 撤销 · '+label('KeyY')+' 重做')
      p.text(label('KeyK')+' 选物件或管理图纸 · '+label('KeyH')+' 试跑。未放齐起终点时进入自由体验。')
      p.section('搭一条能跑的赛道')
      p.text('金色小箭头指示出发和弹射方向。先放起点，再按经过顺序放计时点，最后放终点。相邻赛点相距至少 4 米。')
      p.text('球架配同类球使用。扔物命中靶心加 200 分，外圈 100 分，直接碰靶 50 分。重新启用场地可复位。')
      p.button('回到场地',()=>enter(),true)
      return
    }
    if(tab==='files'){
      p.title('本机图纸','切换图纸会收起当前场地。每张图纸单独保存。')
      names.forEach((name,i)=>{
        const d=load(i).history.now.design
        p.item(name+' · '+d.name,vehicles[d.vehicle]+' · '+d.items.length+' 件',()=>{selectSlot(i);p.refresh(true)},i===slot?'当前':'打开')
      })
      const name=document.createElement('input')
      inputStyle(name,'图纸名称')
      name.value=d.name;name.maxLength=24
      p.node(name)
      p.button('修改当前名称',()=>{
        const s=nameOf(name.value)
        if(!s){h.say('请输入名称');return}
        if(s!==d.name)change({...d,name:s},f)
        p.refresh()
      })
      p.item('载入示例 · 莲心桥','内含跳台、加速带、计分靶和路障。替换当前图纸，可撤销。',()=>template(p),'载入')
      return
    }
    if(tab==='parts'){
      p.title('选择物件','选好后进入场地，左键或回车放置。')
      for(const [name,from,to] of categories){
        p.section(name)
        for(let i=from;i<to;i+=3)p.row(...kinds.slice(i,Math.min(to,i+3)).map(k=>
          [kit[k],()=>enter(k),k===cursor.kind] as [string,()=>void,boolean]))
      }
      return
    }
    if(tab==='pieces'){
      p.title('已放置 · '+items.length+' 件','选择一件可定位、移动或删除。')
      const pages=Math.max(1,Math.ceil(items.length/8))
      pageNo=Math.min(pageNo,pages-1)
      for(const a of items.slice(pageNo*8,pageNo*8+8)){
        const n=items.indexOf(a)
        p.section((n+1)+' · '+kit[a.kind]+'　 '+[a.x,a.y,a.z].join(' / '))
        p.row(['定位',()=>enter(a.kind,a)],['移动',()=>{enter(a.kind,a);cursor.move(a)}],
          ['删除',()=>{changed(items.filter(p=>p!==a));p.refresh()}])
      }
      if(pages>1)p.row(['上一页',()=>{pageNo--;p.refresh(true)},false,pageNo===0],['下一页',()=>{pageNo++;p.refresh(true)},false,pageNo+1===pages])
      controls()
      return
    }
    if(tab==='race'){
      p.title('路线与载具','按计时点排列顺序通过，最后抵达终点。限时 5 分钟。')
      p.section('指定出行方式 · '+vehicles[d.vehicle])
      for(let i=0;i<vehicleIds.length;i+=3)p.row(...vehicleIds.slice(i,i+3).map(v=>
        [vehicles[v],()=>{if(v!==d.vehicle)change({...d,vehicle:v});p.refresh()},v===d.vehicle] as [string,()=>void,boolean]))
      p.text(watercraft(d.vehicle)?'请将路线放在开阔水面。':'起点要有足够空间放下载具，跳台高端朝前。')
      p.section('影子对手')
      p.row(['个人最佳',()=>{rival='best';p.refresh()},rival==='best',!b],['好友',()=>{rival='friend';p.refresh()},rival==='friend',!f],
        ['关闭',()=>{rival='off';p.refresh()},rival==='off'])
      if(!g.opt.ghost)p.text('全局影子回放已关闭，比赛中仅显示目标时间。')
      p.section('按顺序设置赛点')
      p.row(...(['start','gate','end'] as Kind[]).map(k=>['放'+kit[k],()=>enter(k)] as [string,()=>void]))
      const gates=items.filter(a=>a.kind==='gate')
      for(const a of items.filter(p=>marker(p.kind)).sort((a,b)=>['start','gate','end'].indexOf(a.kind)-['start','gate','end'].indexOf(b.kind))){
        const i=gates.indexOf(a)
        const swap=(j:number)=>{
          const next=items.slice(),from=items.indexOf(a),to=items.indexOf(gates[j])
          next[from]=gates[j];next[to]=a
          changed(next);p.refresh()
        }
        p.item(kit[a.kind]+(i<0?'':' '+(i+1)),[a.x,a.y,a.z].join(' / '),()=>{enter(a.kind,a);cursor.move(a)},'移动')
        if(i>=0&&gates.length>1)p.row(['提前',()=>swap(i-1),false,i===0],['后移',()=>swap(i+1),false,i===gates.length-1])
      }
      if(typeof route==='string')p.text(route)
      p.button('开始试跑',race,true,typeof route==='string')
      return
    }
    p.title(names[slot]+' · '+d.name,items.length+' / 96 件 · '+vehicles[d.vehicle]+' · '+(unsaved?'仅本次可用，请导出备份':'自动保存到本机'))
    if(notice){p.text(notice);notice=''}
    if(h.call('venue:inside'))p.text('场地建在室外，开始摆放或体验会先回到校园。')
    if(cursor.active)p.item('继续摆放 · '+kit[cursor.kind],'返回上次光标位置',()=>enter(),'继续')
    else p.item('开始摆放',['KeyW','KeyA','KeyS','KeyD'].map(label).join('')+' 移动 · '+label('KeyQ')+' / '+label('KeyE')+' 旋转 · 左键放置 · '+label('KeyK')+' 菜单',()=>enter(),'进入')
    p.row(['选择物件',show('parts'),true],['已放置',show('pieces'),false,!items.length],['从身边摆放',()=>enter(undefined,undefined,true)])
    controls()
    p.section('游玩')
    p.item('路线与载具',typeof route==='string'?route:vehicles[d.vehicle]+' · '+(route.points.length-1)+' 个计时点',show('race'),'设置')
    p.row(['自由体验',roam,false,!items.length],['开始试跑',race,true,typeof route==='string'])
    if(b||f)p.text([b?'个人最佳 '+clock(b.ms):'',f?'好友 '+clock(f.ms):''].filter(Boolean).join('　'))
    if(!items.length)p.item('试试示例赛道','莲心桥 · 用敞篷小车跃过跳台，撞靶冲线',()=>template(p),'载入')
    if(cursor.active||field.enabled)p.button('收起场地并返回漫游',()=>{cursor.close();field.clear();h.resume()})
    p.section('图纸')
    p.row(['切换或改名',show('files')],['导入与分享',show('share')],['操作说明',show('help')])
  }
  h.app('editor','场景编辑器','摆放物件、设计赛道，与朋友分享挑战',menu)
  h.on('begin',()=>{if(field.enabled&&!trial)field.clear()})
  return {
    tick(dt){
      if(cursor.active){cursor.tick(dt);return}
      if(field.enabled&&!trial){
        if(h.task||g.jobs.run)field.clear()
        else if(h.playable&&h.free){
          const a=readyStart
          if(a&&abs(h.pos.y-a.y)<1.5&&hypot(h.pos.x-a.x,h.pos.z-a.z)<3.1)
            h.offer('试跑 · '+design().name,race,51)
        }
      }
      field.before(dt)
      trial?.tick()
    },
    after(dt,t){
      if(cursor.active)return
      if(trial)trial.after(dt,t)
      else field.after(dt,t)
    },
    frame(dt){
      if(cursor.active)cursor.frame(dt)
      else trial?.frame()
    },
    leave(){
      if(trial)trial.leave()
      else if(cursor.active)cursor.close()
    },
    reset(){
      if(trial)h.cancel()
      cursor.close();field.clear()
    }
  }
}
