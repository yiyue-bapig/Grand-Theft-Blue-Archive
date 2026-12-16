import type {ActionKey,ActivityHost,MiniRound,MiniPose,Tone} from './activity-spec'
import {Paper,cream,dim,gold,tau} from './activity-south-art'

const keys:ActionKey[]=['left','up','down','right','ok']
const bounds=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v))
const points=(v:number)=>bounds(Math.round(v),0,100)
function shuffle<T>(values:T[]){
  for(let i=values.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[values[i],values[j]]=[values[j],values[i]]
  }
  return values
}
function step(cell:number,key:ActionKey){
  const x=cell%4,y=Math.floor(cell/4)
  return key==='left'?(x+3)%4+y*4:key==='right'?(x+1)%4+y*4:
    key==='up'?x+(y+2)%3*4:x+(y+1)%3*4
}

abstract class Round implements MiniRound {
  readonly p:Paper
  t=0
  protected earned=0
  protected passed=0
  private summary=''
  private finishAt=Infinity
  private settled=false
  private releasePose=Infinity
  constructor(readonly h:ActivityHost,title:string,readonly total:number){
    this.p=new Paper(h.stage,title)
    h.score(0,0,total)
  }
  start(){this.paint();return this}
  get over(){return this.finishAt<Infinity}
  protected report(n:number,s:number){
    this.passed=n
    this.earned=points(s)
    this.h.score(this.earned,n,this.total)
  }
  protected act(what:MiniPose,seconds=.35){
    this.h.pose(what);this.releasePose=this.t+seconds
  }
  protected complete(text:string){
    if(this.over||this.passed<this.total)return
    this.h.say(text,'ok')
    this.h.cue('chime')
    this.finishAt=this.t+.55;this.summary=text
  }
  update(dt:number,age:number){
    if(this.settled)return
    this.t=age
    if(this.t>=this.releasePose){this.h.pose('');this.releasePose=Infinity}
    if(!this.over)this.tick(dt)
    this.paint()
    if(this.t>=this.finishAt){
      this.settled=true
      this.h.pose('')
      this.h.done(this.earned,this.earned>=88?3:this.earned>=66?2:1,this.summary)
    }
  }
  press(key:ActionKey){
    if(this.over)return
    this.input(key);this.paint()
  }
  protected abstract paint():void
  protected abstract input(key:ActionKey):void
  protected tick(_dt:number){}
}

// A suspended stamp has a small pendulum motion. The handle marks the
// controllable origin. The face marks where the impression will actually land.
class SealRound extends Round {
  private x=181
  private y=128
  private targets=[[64,105],[185,62],[295,117]]
  private held=new Map<ActionKey,number>()
  private last=-1
  private error=-1
  private fine=0
  private penalty=0
  private marks:{x:number;y:number}[]=[]
  private sum=0
  constructor(h:ActivityHost){
    super(h,'六和钤印',3)
    h.hint(keys,'四向移印　空格落印')
    h.say('把红印移向金框，印心变绿时按空格。')
  }
  private get ink(){
    const a=this.t*2.88
    return {x:this.x+Math.sin(a)*11,y:this.y+Math.sin(a*2)*5}
  }
  private shift(k:ActionKey,n:number){
    this.x=bounds(this.x+(k==='left'?-n:k==='right'?n:0),24,336)
    this.y=bounds(this.y+(k==='up'?-n:k==='down'?n:0),51,162)
  }
  release(k:ActionKey){this.held.delete(k)}
  protected tick(dt:number){
    for(const [key,start] of this.held)if(this.t-start>.123)this.shift(key,dt*94)
  }
  protected input(k:ActionKey){
    if(k!=='ok'){
      this.held.set(k,this.t);this.shift(k,7);return
    }
    if(this.t-this.last<.42||this.t-this.error<.24)return
    this.act('turn')
    const {x,y}=this.ink,[u,v]=this.targets[this.passed]
    const gap=Math.hypot(x-u,y-v)
    if(gap>16){
      this.error=this.t;this.penalty+=3;this.h.cue('miss')
      this.h.say('还没对准，靠近金框再落印。','bad');return
    }
    this.last=this.t;this.marks.push({x,y});this.h.cue('hit')
    const centered=gap<6.5
    if(centered)this.fine++
    this.sum+=100/3-Math.max(0,gap-6.5)*1.08
    this.report(this.passed+1,Math.max(this.marks.length*12,this.sum-this.penalty))
    if(this.passed===3){this.complete('三枚印记齐备，正中 '+this.fine+' 枚');return}
    this.h.say((centered?'正中印心':'落印成功')+'，移向下一枚。','ok')
  }
  private seal(x:number,y:number,i:number,col:string){
    const p=this.p
    p.at(x,y,-.065+.049*i)
    p.box(-21,-21,42,42,col,3);p.box(-18,-18,36,36,'',1,'#fff4cfce',1.26)
    p.text('六和阁'[i],0,-.3,27,'#fff4cf','center',true)
    p.end()
  }
  protected paint(){
    const p=this.p,t=this.t
    p.wash('#282e35','#171e26')
    p.box(15,15,330,176,'#040c124f',6)
    p.box(15,13,330,176,p.gradient(0,16,0,190,'#d4b580','#fff1d7','#ead4ac'),2)
    for(const x of [14,346]){
      p.box(x-6,6,12,190,'#9a6c39',4)
      p.box(x-5,15,10,173,p.gradient(x-5,0,x+5,0,'#784527','#ca9b54','#f7d791','#915932'),2)
      for(const y of [12,187])p.box(x-7,y,14,7,'#5b4030',2,'#e1b96f')
    }
    p.hills(166,'#af937335');p.hills(179,'#6e8f7a40',30)
    p.box(0,189,360,17,'#181f26')
    for(let j=0;j<18;j++)p.rule(28+j*18,34,28+j*18,163,'#90613115')
    p.box(27,23,306,149,'',1,'#84592a66')
    p.text('习 印 笺',40,37,14,'#624624','left',true)
    p.text('练习专用',320,37,11,'#775334','right')
    this.targets.forEach(([x,y],i)=>{
      if(i<this.marks.length){
        const m=this.marks[i]
        this.seal(m.x,m.y,i,'#b43d30')
        if(i===this.marks.length-1)p.sparkle(m.x,m.y,t-this.last,'#fff8c2',1.16)
      }else{
        const active=this.passed===i
        p.box(x-23,y-23,46,46,active?'#f8c75052':'#a56f4210',2,active?'#94610c':'#b69771',1.4)
        p.text('六和阁'[i],x,y,26,active?'#a5671e':'#b99a74','center',true)
        if(active){
          p.corners(x,y,50,50,'#724617',4)
          p.corners(x,y,50,50,gold,2.2)
        }
      }
    })
    if(!this.over){
      const {x,y}=this.ink,[u,v]=this.targets[this.passed]
      const d=Math.hypot(x-u,y-v),on=d<=16
      p.oval(this.x,this.y,2.5,2.5,'#45331e')
      p.rule(this.x,this.y,x,y,'#593b1580')
      p.box(x-20,y-18,42,43,'#6c311440',3)
      this.seal(x,y,this.passed,'#ce3d2dcc')
      p.oval(x,y,4.2,4.2,on?'#1fba88':'#a02320','#fffadc',1.7)
      p.corners(x,y,45,45,on?'#52eeb0':'#9c2d28')
      p.box(131,175,98,24,dim,4)
      p.text(t-this.error<.26?'偏离印框':on?'对准 · 落印':'移动红印',180,187,12,on?'#7cfdcf':cream)
    }
  }
}

class PairsRound extends Round {
  private deck=shuffle([0,0,1,1,2,2,3,3,4,4,5,5])
  private flip=Array<number>(12).fill(1)
  private open:number[]=[]
  private matched=new Set<number>()
  private selected=0
  private preview=true
  private hideAt=Infinity
  private last=-1
  private misses=0
  constructor(h:ActivityHost){
    super(h,'梅花识物',6)
    h.pose('study');h.hint(keys,'四向选牌　空格翻面')
    h.say('记住花卡背后的图画，找出六对相同图案。')
  }
  private hide(){
    this.preview=false
    this.h.say('翻开两张相同的牌。')
    this.h.cue('flip')
  }
  protected tick(dt:number){
    if(this.preview&&this.t>=2.15)this.hide()
    if(this.t>=this.hideAt){
      this.open=[];this.hideAt=Infinity
      this.h.cue('flip')
    }
    for(let i=0;i<12;i++){
      const front=this.preview||this.matched.has(i)||this.open.includes(i)
      this.flip[i]=bounds(this.flip[i]+(front?1:-1)*dt*5.8,0,1)
    }
  }
  protected input(k:ActionKey){
    if(k!=='ok'){this.selected=step(this.selected,k);this.h.cue('tick');return}
    if(this.preview)this.hide()
    const i=this.selected
    if(this.matched.has(i)||this.open.includes(i)||this.t<this.hideAt&&this.open.length===2)return
    this.h.cue('flip');this.open.push(i)
    if(this.open.length<2)return
    const [j]=this.open
    if(this.deck[i]!==this.deck[j]){
      this.misses++;this.hideAt=this.t+.78;this.h.say('图案不同，记住它们的位置。','bad')
      this.h.cue('miss')
    }else{
      this.last=this.t
      this.matched.add(i);this.matched.add(j);this.open=[]
      this.report(this.passed+1,Math.max(this.matched.size*3,100*this.matched.size/12-this.misses*4))
      this.h.cue('hit')
      if(this.passed===6)this.complete('配齐六对，一共翻牌 '+(12+2*this.misses)+' 次')
      else this.h.say('配对成功，还差 '+(6-this.passed)+' 对。','ok')
    }
  }
  protected paint(){
    const p=this.p
    p.wash('#432d44','#5b3a54','#332b41')
    p.path('M0 125L11 98L21 50L7 -6M16 72L-8 52M332 214L347 174L350 109L362 84','','#c5848b77',3)
    for(const [x,y] of [[9,88],[14,36],[353,164],[339,190]])p.blossom(x,y,9,'#f9a4af99','#fadc85c2')
    this.deck.forEach((kind,i)=>{
      const f=this.flip[i],found=this.matched.has(i),selected=this.selected===i
      const x=65+(i%4)*77,y=43+Math.floor(i/4)*60
      const wrong=this.open.length>1&&this.open.includes(i)
      p.at(x,y,0,Math.max(.022,Math.abs(Math.cos(f*Math.PI))),1)
      p.box(-33,-24,66,52,'#20456bc9',6)
      p.box(-33,-26,66,51,f>=.5?found?'#cfe9d6':'#fff2dd':'#aa5069',6,wrong?'#ff725c':found?'#84d5b9':'#efa3a8',1.2)
      if(f>=.5){
        p.subject(kind)
        if(found){
          p.oval(23,-16,6.3,6.3,'#397664')
          p.path('M20 -16L22 -14L26 -18','',cream,1.7)
        }
      }else{
        p.box(-29,-22,58,43,'',4,'#f7c995aa')
        p.blossom(0,0,14,'#e48792','#ffdfa6',i*.06)
        for(const a of [-1,1])p.oval(a*22,0,1.4,1.4,cream)
      }
      p.end()
      if(selected){
        p.corners(x,y,71,55,'#342129',4)
        p.corners(x,y,71,55,gold,2.6,10)
        if(found)p.sparkle(x,y,this.t-this.last,cream)
      }
    })
    if(this.preview)p.box(30,198,300*(1-this.t/2.15),3,gold)
  }
}

class FurnaceRound extends Round {
  private heat=36
  private air=2
  private pulsing=false
  private charge=0
  private lock=0
  private waste=0
  private last=-1
  private busy=false
  private tapped=0
  private readonly zones=[56,76,48]
  constructor(h:ActivityHost){
    super(h,'灵炉候火',3)
    h.hint(['left','right','ok'],'左右调风门　按住空格升温')
    h.say('按住空格升温，松开降温。每段在金区内保持三秒。')
  }
  private get goal(){return this.zones[Math.min(2,this.passed)]+2*Math.sin(this.t*1.77)}
  private get good(){return Math.abs(this.heat-this.goal)<9}
  protected input(k:ActionKey){
    if(k==='ok'){
      this.busy=true;this.pulsing=true;this.tapped=.14
      this.act('turn',.49);this.h.cue('tick')
    }else if(k==='left'||k==='right'){
      this.air=bounds(this.air+(k==='left'?-1:1),0,4)
      this.h.cue('tick');this.act('turn')
    }
  }
  release(k:ActionKey){if(k==='ok')this.pulsing=false}
  protected tick(dt:number){
    if(!this.busy)return
    this.lock-=dt
    const fire=this.pulsing||this.tapped>0
    this.tapped-=dt
    const rate=fire?14+5*this.air:-23+4.1*this.air
    this.heat=bounds(this.heat+rate*dt,6,98)
    if(!this.good){
      this.waste+=dt
      return
    }
    if(this.lock>0)return
    this.charge+=dt
    if(this.charge>=3-.00001){
      this.h.cue('hit');this.charge=0;this.last=this.t
      const step=this.passed+1
      this.report(step,100*step/3-bounds((this.waste-4.5)*4,0,step*20))
      this.lock=.3
      if(step===3)this.complete('三段炉火稳定，灵珠凝成。')
      else this.h.say(step===1?'下一段升温，金区上移。':'末段降温，向左调小风门降温更快。','ok')
    }
  }
  protected paint(){
    const p=this.p,hot=this.heat*.01,z=this.goal,t=this.t
    const fire=this.pulsing||this.tapped>0,flame=6+hot*7+(fire?8:0)
    p.wash('#171c26','#34222c','#603632')
    for(let i=0;i<3;i++){
      p.at(2,48+i*39,0,.84)
      p.path('M-9 2H44C68 3 56 -23 41 -12C28 -1 47 5 46 -8M-5 -8H25C25 -35 53 -39 64 -18H92','','#cb98712d',2)
      p.end()
    }
    p.oval(106,171,84,9,'#1e1722aa')
    p.glow(102,112,93,'#feb03647')
    p.glow(102,140,39+hot*17,'#ff8229ab')
    for(let j=-2;j<=2;j++){
      const q=Math.cos(t*6+j)
      p.at(103+11*j,160,0,10,flame+q*4)
      p.path('M0 0Q-1 -.4 -.2 -1.2L-.1 -.6Q.8 -1.23 .5 -1.94Q1.6 -.42 0 0','#ef6831')
      p.path('M0 0Q-.6 -.47 .4 -1Q.8 -.58 0 0','#ffdd71')
      p.end()
    }
    const bronze=p.gradient(43,44,163,44,'#775231','#deb37f','#fff1a0','#d9924d','#824229')
    for(const s of [-1,1]){
      p.at(102,120,0,s,1)
      p.path('M28 0L40 44H57L45 2Z','#684129','#bf8755',2)
      p.path('M46 -18C84 -22 88 -62 57 -55Q47 -49 55 -42L69 -46Q70 -34 45 -32Z','#75472e','#dfae66',2.6)
      p.end()
    }
    p.path('M50 81Q50 98 46 109Q44 142 102 143Q161 142 159 109Q154 96 154 81Z',p.gradient(48,110,154,110,'#1d3137','#34726a','#275956','#142c35'),bronze,3)
    p.oval(102,80,56,12,bronze)
    p.oval(102,80,48,8,'#5e2925')
    p.oval(102,80,43,6,fire?'#ffeb91':'#ff994e')
    p.path('M51 110Q102 125 154 110M57 127Q104 141 147 127','',bronze,1.5)
    p.oval(102,116,19,19,'#3a3436','#f4c27b',2)
    p.text('灵',102,116,22,cream,'center',true)
    for(let j=0;j<16;j++){
      const f=(t*(fire?.79:.49)+j*.617)%1
      const x=102+Math.sin(j*22.52+t+f)*35*(1-.5*f)
      p.oval(x,78-f*55,1.1-f,.88+f,'#ffe18e')
    }
    for(let i=0;i<3;i++){
      const x=60+i*42
      const y=27+Math.sin(t*2.4+i)*2
      if(i<this.passed)p.glow(x,y,24,'#ffbf4088')
      p.oval(x,y,11,11,i<this.passed?'#ffbc59':'#232836','#d59c60',1.4)
      p.text('初转成'[i],x,y,12,i<this.passed?dim:cream,'center',true)
      if(i===this.passed-1)p.sparkle(x,y,t-this.last)
    }
    p.box(197,10,151,185,'#19385ce8',6,'#85e6ff9b')
    const pos=(v:number)=>176-v*1.45
    p.box(217,25,12,156,'#0f151d',5,'#696362')
    p.box(220,pos(this.heat),6,177-pos(this.heat),'#f18452',3)
    for(let v=0;v<=100;v+=5)p.rule(v%20?212:207,pos(v),215,pos(v),'#b2976f')
    p.box(207,pos(z+9),32,26.1,'#ffd65e55',2,gold)
    p.rule(213,pos(this.heat),238,pos(this.heat),'#fffdf2',3)
    p.text('灵焰',295,32,12,'#ecd1a6')
    p.text(''+Math.round(this.heat),295,55,29,this.good?'#82eddc':cream)
    const state=this.over?'凝成':this.good?'稳住':this.heat>z?'降温':'升温'
    p.text(state,295,82,15,this.good?'#87ead4':'#ffcf77')
    p.text('蓄火 '+this.charge.toFixed(1)+' s',295,110,12,cream)
    p.box(255,122,80,6,'#483637',2)
    if(this.charge||this.over)p.box(255,122,this.over?80:80*this.charge/3,6,gold,2)
    p.text('风门 '+(this.air+1)+' 档',295,150,12,cream)
    for(let j=0;j<5;j++)p.box(254+j*17,171-j*2,12,6+j*2,j<=this.air?'#e8c574':'#4d4848',1)
    p.text('左右调节升降速度',102,190,12,'#ecd1a6')
  }
}

const pipes=['宫','商','角','徵','羽']
const tone:Tone[]=['do','re','mi','sol','la']
const arrows=['←','↑','↓','→','空格']
class ChimeRound extends Round {
  private notes:number[]=[]
  private played=0
  private heard=0
  private playAt=.67
  private hold=-1
  private mode:'play'|'repeat'|'wait'|'miss'='play'
  private faults=0
  private faultsHere=0
  private last=Array<number>(5).fill(-2)
  constructor(h:ActivityHost){
    super(h,'竹林听风',3)
    h.hint(keys,'照竹管上的符号按键复奏')
    this.phrase()
  }
  private phrase(){
    this.notes=shuffle([0,1,2,3,4]).slice(0,3+this.passed)
    this.faultsHere=0
    this.listen()
  }
  private listen(){
    this.h.say('听一听，记住亮起的竹管。')
    this.h.pose('listen');this.played=this.heard=0
    this.playAt=this.t+.59;this.mode='play'
  }
  private sound(i:number){
    this.last[i]=this.t
    this.h.cue(tone[i])
  }
  protected tick(){
    if(this.mode==='miss'){if(this.t>=this.hold)this.listen();return}
    if(this.mode==='wait'){if(this.t>=this.hold)this.phrase();return}
    if(this.mode!=='play'||this.t<this.playAt)return
    if(this.heard<this.notes.length){
      this.sound(this.notes[this.heard++]);this.playAt+=.61
    }else{
      this.mode='repeat';this.h.pose('')
      this.h.say('轮到你了，按亮起的顺序复奏。')
    }
  }
  protected input(k:ActionKey){
    if(this.mode!=='repeat')return
    const i=keys.indexOf(k)
    this.sound(i)
    if(this.notes[this.played]!==i){
      this.faults++;this.faultsHere++;this.h.say('音序不同，请再听一遍。','bad')
      this.mode='miss';this.hold=this.t+.75
      return
    }
    this.played++
    if(this.played===this.notes.length){
      const n=this.passed+1
      this.report(n,Math.max(n*12,n*100/3-this.faults*6))
      this.mode='wait';this.hold=this.t+.9
      if(n===3)this.complete('三句合奏完成，已奏出十二个音。')
      else this.h.say('旋律正确，准备下一句。','ok')
    }
  }
  protected paint(){
    const p=this.p
    p.wash('#214450','#538c89','#ecda9d')
    p.glow(264,62,82,'#ffffbb60');p.oval(264,61,24,24,'#fff0baa1')
    p.hills(105,'#31586371');p.hills(128,'#254b557d',28);p.hills(158,'#142e3cc2',-47)
    for(let j=0;j<5;j++){
      const x=j<3?j*31:322+(j-3)*29
      p.at(x,0,j%2?.12:-.13)
      p.box(0,-20,5,242,'#234d4892')
      for(let k=0;k<5;k++){
        p.rule(-1,k*46+11,6,k*46+11,'#92b28b96')
        p.leaf(3,k*46+9,j%2?1.12:-1.32,24,5,'#21483d9e','#668c6c')
      }
      p.end()
    }
    p.box(0,0,360,34,'#101e2890')
    const status=this.mode==='play'?'聆 听':this.mode==='repeat'?'复 奏':this.mode==='wait'?'正 确':'再 试'
    p.text(status,18,17,14,this.mode==='repeat'?gold:cream,'left')
    const len=this.notes.length
    for(let i=0;i<len;i++){
      const x=180+(i-(len-1)*.5)*35
      const showing=this.mode==='play'?this.heard>i:this.mode==='repeat'?i<this.played||this.faultsHere>=2:true
      const current=this.mode==='repeat'&&this.played===i
      p.box(x-15,5,30,24,current?'#fce27733':i<this.played?'#207063':'#17353c97',4,current?gold:'#cfdfc454')
      p.text(showing?arrows[this.notes[i]]:'·',x,16.7,this.notes[i]===4?12:17,current?gold:cream)
    }
    p.text('第'+(Math.min(3,this.passed+1))+'句',343,17,12,cream,'right')
    p.box(26,44,308,7,p.gradient(0,44,0,51,'#dab578','#6e4934'),3)
    p.oval(29,47,4.6,4.6,'#ebc06c');p.oval(331,47,4.6,4.6,'#ebc06c')
    for(let i=0;i<5;i++){
      const x=66+i*57,y=48,d=97-i*8
      const delta=this.t-this.last[i],pulse=Math.max(0,1-delta/.53)
      p.at(x,y,Math.cos(this.t*1.54+i)*.014+Math.sin(delta*17)*pulse*.108)
      if(pulse)p.glow(0,56,46,'#ffffacba')
      p.path('M-8 15L0 0L8 15','','#dfac76',1.6)
      p.box(-15,13,30,d-13,p.gradient(-15,0,15,0,...(pulse?['#ca842c','#ffec8b','#ffe685','#ae7034']:['#104c3f','#438866','#6da876','#214937'])),4,pulse?gold:'#d9e4b0')
      p.oval(0,d-1,15,4,'#13352b','#aa915c',1.6)
      for(const m of [19,d-8]){
        p.box(-17,m,34,4,pulse?'#fff6c5':'#eaaf5e',2)
        p.rule(-13,m+2,12,m+2,'#835b35',.7)
      }
      p.text(pipes[i],0,(d+13)*.5,19,pulse?dim:cream,'center',true)
      p.rule(0,d+4,0,116,'#f8e7b4')
      p.oval(0,115,5,5,pulse?cream:'#eeb568')
      p.sparkle(0,d-8,delta,'#ffef8d',.8)
      p.end()
      p.box(x-20,174,40,26,pulse?gold:'#101e29e6',4,pulse?'#fffcd5':'#e7d7a664')
      p.text(arrows[i],x,186,i===4?13:20,pulse?dim:cream)
    }
  }
}

class HarvestRound extends Round {
  private plants:number[]=[]
  private selected=5
  private refreshAt=Infinity
  private misses=0
  private last=-1
  private lastCell=-1
  private mistake=-1
  constructor(h:ActivityHost){
    super(h,'茶垄寻春',6)
    this.plot()
    h.hint(keys,'四向选枝　空格采摘')
    h.say('对照右侧图样。只采有一枚嫩芽和两片叶的枝条。')
  }
  private plot(){
    this.plants=shuffle([2,2,1,1,1,3,3,3,4,4,4,4])
    this.refreshAt=Infinity
  }
  protected tick(){
    if(this.t>=this.refreshAt){
      this.plot();this.h.say('换下一垄，还有两枝一芽两叶。')
    }
  }
  protected input(k:ActionKey){
    if(k!=='ok'){this.selected=step(this.selected,k);this.h.cue('tick');return}
    const plant=this.plants[this.selected]
    if(!plant||this.refreshAt<Infinity||this.t-this.mistake<.29||this.t-this.last<.3)return
    if(plant!==2){
      this.misses++;this.mistake=this.t
      this.h.cue('miss')
      this.h.say(plant===4?'只有两片老叶，找中间带芽的。':plant===1?'只有一片叶，让它再长一长。':'叶片多了，换一枝试试。','bad')
      return
    }
    this.act('pluck',.46)
    this.plants[this.selected]=0
    this.h.cue('hit');this.last=this.t;this.lastCell=this.selected
    const n=this.passed+1
    this.report(n,Math.max(n*6,100*n/6-this.misses*4))
    if(n===6)this.complete('采满六枝新茶，误采 '+this.misses+' 次。')
    else if(n%2===0){this.refreshAt=this.t+.58;this.h.say('这一垄采完了。','ok')}
    else this.h.say('收下一枝，这一垄还剩一枝。','ok')
  }
  private sprig(x:number,y:number,k:number,i:number,s=1){
    const p=this.p
    p.at(x,y,.047*Math.sin(this.t*2.2+i),s)
    p.rule(0,18,0,-5,'#b29949',2)
    const old=k===4
    const green=old?'#669678':'#88c961'
    p.leaf(0,10,-1.01,24,10,green,old?'#bde293':'#cdf484')
    if(k!==1)p.leaf(0,5,1.1,25,10,green,old?'#bde293':'#cdf484',-1)
    if(k===3)p.leaf(0,1,-.74,19,8,'#bddd73','#e7ef95')
    if(!old){
      p.path('M0 -1Q-8 -9 1 -20Q9 -9 0 -1',p.gradient(0,-20,0,-1,'#fff4a2','#e7df68','#9da93d'),'#fff5a7',.92)
      p.rule(0,-1,.6,-13,'#93892c',.8)
    }
    p.end()
  }
  protected paint(){
    const p=this.p,age=this.t-this.last
    p.wash('#23574a','#517d56','#112d30')
    for(let row=0;row<3;row++){
      const y=37+row*65
      p.box(2,y-29,266,59,'#143f34',29)
      for(let i=0;i<27;i++){
        const x=7+i*9.8
        p.oval(x,y+Math.sin(i*19+row)*9,9,21,i%2?'#326747':'#386c3c',undefined,1,(i%3-1)*.37)
      }
      p.box(3,y-29,264,58,'#082e28a4',26)
      for(let j=0;j<4;j++){
        const x=38+j*64,i=row*4+j,active=i===this.selected
        if(active){
          p.box(x-29,y-26,58,53,'#efec5030',6)
          p.corners(x,y,58,53,this.t-this.mistake<.24?'#ff9b68':gold,2.5)
        }
        if(this.plants[i])this.sprig(x,y+1,this.plants[i],i)
        else{
          p.oval(x,y,13,13,'#173a2e','#a1cd98')
          p.at(x,y);p.path('M-6 0L-2 4L6 -4','','#b3d79a',2);p.end()
        }
        if(i===this.lastCell&&age<.52)p.sparkle(x,y,age)
      }
    }
    p.box(274,0,86,206,'#0b2124de')
    p.text('一芽两叶',317,20,14,cream,'center',true)
    p.oval(317,59,29,29,'#345839','#dfcb83',1.2)
    this.sprig(317,59,2,0,1.04)
    p.rule(286,97,348,97,'#c1dda659')
    p.text('第 '+(Math.min(3,1+Math.floor(this.passed/2)))+' 垄',317,112,12,'#d2efc8')
    p.oval(317,166,29,10,'#231d16')
    p.path('M286 151L291 178Q317 188 343 178L348 151Z','#a37442','#d7aa65',1.5)
    for(let k=0;k<5;k++)p.rule(293,158+5*k,341,158+5*k,k%2?'#7b492a':'#c99b5d',1.5)
    p.oval(317,151,31,8,'#68402c','#ffdaa3',2.3)
    for(let k=0;k<this.passed;k++)this.sprig(299+7*k,148+Math.sin(k)*4,2,k,.48)
    p.text(this.passed+' / 6',317,169,13,'#fff5bd')
    if(age<.46&&this.lastCell>=0){
      const f=age/.46,i=this.lastCell
      const x=(38+i%4*64)*(1-f)+317*f
      const y=(37+Math.floor(i/4)*65)*(1-f)+147*f-39*Math.sin(f*Math.PI)
      this.sprig(x,y,2,i,1-f*.49)
    }
  }
}

export function southRound(zone:number,h:ActivityHost):MiniRound{
  switch(zone){
    case 5:return new SealRound(h).start()
    case 6:return new PairsRound(h).start()
    case 7:return new FurnaceRound(h).start()
    case 8:return new ChimeRound(h).start()
    case 9:return new HarvestRound(h).start()
    default:throw new RangeError('Unknown southern activity '+zone)
  }
}
