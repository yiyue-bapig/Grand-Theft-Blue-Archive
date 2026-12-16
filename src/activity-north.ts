import type { ActionKey, ActivityHost, MiniRound } from './activity-spec'

type Dir=Exclude<ActionKey,'ok'>
type Ink=string|CanvasGradient
type XY=[number,number]
const dirs:Dir[]=['left','up','down','right']
const signs:Record<Dir,string>={left:'←',up:'↑',down:'↓',right:'→'}
const pi=Math.PI,tau=2*pi,{sin,cos,abs,max,min,round,floor}=Math
const gold='#ffe566',ivory='#f4fbff',ink='#173650',aqua='#84f6ed',red='#ff9986'
const pad=(x:number)=>String(x).padStart(2,'0')
const clamp=(x:number,l=0,r=1)=>min(r,max(l,x))
const ease=(x:number)=>{x=clamp(x);return x*x*(3-2*x)}
const stars=(s:number)=>s>=90?3:s>=69?2:s>=45?1:0
const sec=(t:number)=>pad(max(0,Math.ceil(t)))+' s'
function seed(h:ActivityHost){
  let v=(Math.round(h.time()*997)+17177)>>>0
  return ()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296}
}

// The shell scales the whole drawing surface. Keep path coordinates fixed
// so the same artwork stays aligned when the player resizes the window.
class Sheet {
  c:CanvasRenderingContext2D
  canvas=document.createElement('canvas')
  constructor(h:ActivityHost){
    const a=this.canvas
    a.width=720;a.height=412
    a.style.cssText='display:block;width:100%;height:100%;object-fit:contain;pointer-events:none'
    a.setAttribute('role','img')
    this.c=a.getContext('2d')!
    this.c.scale(2,2)
    this.c.lineJoin='round';this.c.lineCap='round'
    h.stage.replaceChildren(a)
  }
  alt(s:string){if(this.canvas.getAttribute('aria-label')!==s)this.canvas.setAttribute('aria-label',s)}
  gradient(y:number,bottom:number,...colors:string[]){
    const g=this.c.createLinearGradient(0,y,0,bottom)
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g
  }
  rect(x:number,y:number,w:number,h:number,tint:Ink){
    const c=this.c;c.fillStyle=tint;c.fillRect(x,y,w,h)
  }
  paint(fill?:Ink,border?:Ink,width=1){
    const c=this.c
    if(fill){c.fillStyle=fill;c.fill()}
    if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke()}
  }
  shape(points:number[],fill?:Ink,stroke?:Ink,w=1){
    const c=this.c;c.beginPath();c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    if(fill)c.closePath()
    this.paint(fill,stroke,w)
  }
  line(points:number[],stroke:Ink,w=1){this.shape(points,undefined,stroke,w)}
  oval(x:number,y:number,w:number,h:number,fill?:Ink,stroke?:Ink,width=1,rotation=0){
    const c=this.c;c.beginPath();c.ellipse(x,y,w,h,rotation,0,tau);this.paint(fill,stroke,width)
  }
  circle(x:number,y:number,r:number,fill?:Ink,stroke?:Ink,width=1){this.oval(x,y,r,r,fill,stroke,width)}
  ring(x:number,y:number,r:number,from:number,to:number,col:string,w:number){
    const c=this.c;c.beginPath();c.arc(x,y,r,from,to);this.paint(undefined,col,w)
  }
  txt(s:string,x:number,y:number,px=12,col=ivory,align:CanvasTextAlign='center',font='sans',weight=700){
    const c=this.c
    const family=font==='num'?'Consolas,monospace':font==='ink'?'"STKaiti","KaiTi",serif':'"Microsoft YaHei UI","Noto Sans SC",sans-serif'
    c.fillStyle=col;c.font=weight+' '+px+'px '+family
    c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y)
  }
  tab(x:number,y:number,w:number,h:number,col:Ink,stroke?:Ink){
    this.shape([x+5,y,x+w,y,x+w,y+h-5,x+w-5,y+h,x,y+h,x,y+5],col,stroke)
  }
  arrow(k:Dir,x:number,y:number,r:number,col:Ink){
    const a={up:-pi/2,right:0,down:pi/2,left:pi}[k],c=this.c
    c.save();c.translate(x,y);c.rotate(a);c.scale(r,r)
    this.shape([-1,-.26,.02,-.26,.02,-.81,1,0,.02,.81,.02,.26,-1,.26],col)
    c.restore()
  }
  time(left:number,total:number){
    this.tab(301,8,51,21,'#18375aee')
    this.txt(sec(left),327,19,13,left<6?red:ivory,'center','num')
    this.rect(305,26,40*clamp(left/total),1.5,left<6?red:gold)
  }
  lantern(x:number,y:number,s:number){
    const c=this.c;c.save();c.translate(x,y);c.scale(s,s)
    this.line([0,0,0,26],'#f3b960',1.4)
    this.oval(0,9,9.6,9.8,'#ba422e','#652734',1)
    this.oval(0,9,6.1,9.5,'#fa6b42','#fdbd58',.75)
    this.oval(0,9,2.4,9.6,'#ffd16b')
    this.rect(-4.5,-1.3,9,2.5,'#713038')
    this.rect(-4,17.5,8,2,'#73343b')
    this.rect(-1.3,20.4,2.6,5.8,'#e68745')
    c.restore()
  }
  roof(x:number,y:number,w:number,top:string,edge:string){
    this.shape([x-w,y-6,x-.91*w,y-2,x-.5*w,y-5,x-.12*w,y-17,x,y-21,x+w*.12,y-17,x+.5*w,y-5,x+.91*w,y-2,x+w,y-6,x+.87*w,y+3,x,y+6,x-.87*w,y+3],top)
    this.line([x-w,y-6,x-.9*w,y-1,x,y+2,x+.9*w,y-1,x+w,y-6],edge,1.2)
  }
}

function park(p:Sheet,t:number){
  p.rect(0,0,360,206,p.gradient(0,124,'#477e95','#acc6c0','#ffe0a7'))
  p.circle(250,49,34,'#ffebc369');p.circle(250,49,23,'#fff0bf')
  for(let j=0;j<3;j++){
    const points=[-4,150]
    for(let i=-1;i<56;i++){
      const y=63+j*15+8*cos(i*.35+j*3)+10*sin(j*1.7+i*.613)+3*sin(i*4)
      points.push(7*i,y)
    }
    points.push(375,148)
    p.shape(points,['#85a8a1','#507e80','#315e67'][j])
  }
  for(let i=0;i<6;i++){
    const x=(i*71+t*(3+i*.54))%492-60
    p.oval(x,35+i*7,37,1.8,'#fff8d638')
  }
  for(const x of [21,39,56,309,331,351]){
    const y=58+sin(x)*14
    p.line([x,110,x+4,y+24,x-4,y+10,x+7,y],'#294e50',3.5)
    const s=x>200?-1:1
    for(const side of [-1,1]){
      p.line([x+4,y+23,x+9*side,y+18,x+19*side,y+16],'#294e50',2.2)
      p.oval(x+16*side,y+15,15,5,'#36615f')
      p.oval(x+16*side+s*3,y+12,13,4,'#71996e')
      p.oval(x+4*side,y-1,13,7,'#4c795f')
      p.oval(x+4*side,y-4,10,4,'#85a474')
    }
  }
  for(const x of [85,118])p.rect(x,72,5,35,'#8b4c36')
  p.roof(104,72,36,'#305264','#f3c574')
  p.lantern(91,78,.55);p.lantern(115,78,.55)
  p.rect(0,103,360,28,p.gradient(103,132,'#e7c896','#bca582'))
  for(let x=0;x<364;x+=32)p.line([x,103,x*1.4-71,131],'#8e794a61',.8)
  for(const y of [106,111,119])p.rect(0,y,360,.8,'#8d765143')
  for(let i=0;i<11;i++){
    const a=i*4+t*1.4
    p.oval((i*79+t*10)%365,(i*28+t*12)%125,2.6,.96,'#ffda83',undefined,1,a)
  }
}

// A white tiger leads each beat. The paws trace the same four directions
// as the arrow strip. The game clock stays in phase with the park dancers.
function instructor(p:Sheet,t:number,k:Dir,weight:number){
  const c=p.c,s=weight*(k==='left'?-1:k==='right'?1:0),sink=weight*(k==='down'?9:k==='up'?-4:0)
  const bob=1.35*cos(t*tau*2),coat='#304960',cream='#fff2d7',trim='#cb5332'
  p.oval(185,119,33,5,'#42362855')
  c.save();c.translate(185,78)
  const y=bob+sink
  p.line([12,15,24,26,35,23,40,14,37,8],coat,7);p.line([12,15,24,26,35,23,40,14,37,8],cream,4.1)
  p.line([38,19,39,18],coat,4)
  for(const d of [-1,1]){
    p.line([6*d+s*5,y+16,d*15+s*5,y+27-sink*.4,d*17,37],coat,10)
    p.oval(d*18,38,9,3.6,'#152e3d')
    p.line([d*12,39,d*24,39],cream,1.6)
    const up=k==='up'?weight:0,down=k==='down'?weight:0
    const elbowX=d*(19+7*up)+s*12,elbowY=y+6-up*23+down*3-abs(s)*6
    const pawX=d*(22-2*up-5*down)+s*(d*s>0?19:24),pawY=y+12-up*63+down*8-abs(s)*21
    p.line([s*7+d*6,y,elbowX,elbowY,pawX,pawY],coat,10)
    p.circle(pawX,pawY,5,cream,trim,1.8)
  }
  c.translate(s*6,y)
  p.shape([-10,-2,10,-2,15,18,0,21,-15,18],coat,'#1f3140',1.2)
  p.line([-6,-3,4,4,7,17],'#e6b153',2)
  p.rect(-12,10,24,4,trim);p.line([5,11,15,21,20,20],trim,3)
  c.translate(s*4,-17);c.rotate(.15*s)
  for(const d of [-1,1]){p.circle(15*d,-12,7.3,coat);p.circle(15*d,-12,4.4,'#f2ad80')}
  p.oval(0,0,20.5,17.8,cream,coat,1.7)
  for(const d of [-1,1]){
    p.shape([18*d,-8,10*d,-5,20*d,-4],coat)
    p.shape([20*d,0,12*d,2,19*d,5],coat)
    p.oval(7*d,1.2,1.9,2.7,coat)
    p.oval(11*d,6,3.5,1.8,'#f7b38d')
  }
  for(const [a,b] of [[-14,6],[-10,5],[-6,7]])p.line([-b,a,b,a],coat,1.8)
  p.line([0,-14,0,-6],coat,1.9)
  p.shape([-2.9,4,2.9,4,0,6.8],coat)
  p.line([-4,8,-2,9,0,7,2,9,4,8],coat,1.2)
  c.restore()
}
type NorthRound=MiniRound&{readonly view:Record<string,unknown>}
function exercise(p:Sheet,h:ActivityHost):NorthRound{
  const cues:Dir[]=['up','left','right','down','left','up','right','down','up','down','left','right','down','left','right','up']
  const beats=[0,2,4,6,8,9,10,12,14,16,17,18,20,21,22,24]
  const n=beats.length,origin=Math.ceil(2*h.time())+4,window=.415
  const tape=cues.map(()=>0)
  let at=0,sum=0,streak=0,best=0,beat=-100,blink=-100,grade='',end=false
  const points=()=>round(sum*100/(n*2))
  h.pose('stretch');h.hint(dirs,'方向符进金框时跟按')
  h.say('跟着白虎做操。看底部金框，图标重合时按对应方向。')
  h.score(0,0,n)
  function mark(value:number,when:number){
    if(at>=n||tape[at])return
    tape[at++]=value||-1
    sum+=value;streak=value?streak+1:0;best=max(best,streak)
    grade=value===2?'正拍':value===1?'跟上':'错拍'
    blink=when
    h.cue(value===2?'chime':value?'hit':'miss')
    h.score(points(),at,n)
  }
  function draw(){
    const time=h.time(),q=time*2-origin
    park(p,time)
    let i=0
    for(let j=1;j<n;j++)if(abs(beats[j]-q)<abs(beats[i]-q))i=j
    instructor(p,time,cues[i],1-ease((abs(beats[i]-q)-.055)/.79))
    p.tab(8,8,81,22,'#1d4e80ed')
    p.txt('节拍  120',48,19,12,ivory)
    const countdown=clamp(Math.ceil(-q),0,4)
    if(countdown)p.txt('预备  '+countdown,183,14,14,'#fff3ba')
    else if(q-blink<.82){
      p.tab(234,63,55,23,'#174582ee')
      p.txt(grade,262,75,14,grade==='错拍'?red:gold)
    }
    p.tab(268,8,84,22,'#1d4e80ed');p.txt('连拍  '+pad(streak),310,19,12,streak?gold:ivory)
    p.rect(0,128,360,78,'#0e2330')
    p.rect(0,137,360,43,'#193746')
    for(let j=floor(q)-1;j<=q+6;j++){
      const x=54+(j-q)*57
      p.rect(x,137,j%2===0?1.2:.7,43,'#b2d4cc33')
      p.rect(x-1.5,176,3,4,'#9eccc18a')
    }
    p.tab(33,137,42,43,'#ffce4427',gold)
    for(let j=0;j<n;j++){
      const x=54+(beats[j]-q)*57
      if(x< -21||x>381)continue
      const near=abs(beats[j]-q)<=window
      const col=tape[j]<0?red:tape[j]>0?aqua:near?gold:ivory
      p.tab(x-15,143,30,31,col);p.arrow(cues[j],x,158,10,ink)
    }
    p.shape([49,131,59,131,54,136],gold)
    p.txt('跟拍',54,193,11,gold)
    p.alt(at<n?'下一步 '+signs[cues[at]]+(abs(beats[at]-q)<=window?' 现在按':' 等待'):'已结束')
    p.txt(q<0?'看准金框，按对应方向':'正拍得满分，提前或稍晚得一半',207,193,11,ivory)
  }
  draw()
  return {
    get view(){return {beat:h.time()*2-origin,at}},
    update(){
      if(end)return
      const q=h.time()*2-origin
      while(at<n&&q>beats[at]+window)mark(0,q)
      if(beat!==floor(q)){beat=floor(q);if(q<0||!beats.includes(beat))h.cue('tick')}
      draw()
      if(at===n&&q>beats[n-1]+1.18){
        end=true;h.done(points(),stars(points()),'正拍 '+tape.filter(v=>v===2).length+' 次　最长连续 '+best+' 拍')
      }
    },
    press(k){
      if(end||at>=n||k==='ok')return
      const q=h.time()*2-origin,d=abs(q-beats[at])
      if(d<=window)mark(cues[at]===k?d<=.195?2:1:0,q)
      else if(q>=-.88&&q-blink>.51){h.cue('tick');grade='稍早';blink=q}
      draw()
    }
  }
}


// Four herbs have different silhouettes, names and compass marks. Matching
// never requires distinguishing red from green.
const herbs=['八角','红椒','生姜','薄荷'],hues=['#e59b64','#ff7561','#ffda70','#88e5b7']
function spice(p:Sheet,k:number,x:number,y:number,scale:number){
  const c=p.c;c.save();c.translate(x,y);c.scale(scale,scale)
  if(!k){
    for(let i=0;i<8;i++){
      c.rotate(pi/4)
      p.shape([0,-1,-4,-7,-2,-13,0,-17,3,-13,4,-7],'#b86634','#ffbd70')
      p.oval(0,-8.7,1.75,4.7,'#6d3720')
      p.oval(.4,-7,1.2,2.3,'#f7b667')
    }
    p.circle(0,0,2.7,'#ffbb52')
  }else if(k===1){
    for(const s of [-1,1]){
      c.save();c.translate(s*5,0);c.rotate(s*.39)
      p.shape([-2,-10,3,-10,5,-6,4,2,1,8,-5,14,-10,15,-5,10,-3,4,-4,-5],'#eb4734','#ff9760')
      p.line([1,-5,1.5,1,0,6],'#ffd795',1.6)
      p.shape([-4,-8,-2,-12,0,-16,2,-14,1,-12,4,-8],'#95bf62')
      c.restore()
    }
  }else if(k===2){
    for(const a of [-.85,.17,.99]){
      p.oval(10*sin(a),10*cos(a)-7,9,6,'#e89532','#7b3d21',1,-a)
      p.oval(10*sin(a),10*cos(a)-9,8.4,5.1,'#ffdf78','#f8b753',1,-a)
    }
    p.line([-6,2,0,1,6,-1],'#d5822b',1.2)
  }else{
    for(const a of [-1.05,.09,.98]){
      c.save();c.translate(0,8);c.rotate(a)
      p.shape([0,0,-5,-7,-4,-9,-6,-12,-3,-16,0,-22,4,-17,6,-12,4,-9,5,-7],'#389d76','#8cdca8')
      p.line([0,-1,0,-18],'#caf19b',1.1);p.line([-3,-10,0,-8,3,-10],'#a7de8a',1)
      c.restore()
    }
  }
  c.restore()
}
function recipes(p:Sheet,h:ActivityHost):NorthRound{
  const rnd=seed(h),orders:number[][]=[]
  for(let n=3;n<=5;n++){
    const row:number[]=[]
    while(row.length<n){
      const j=floor(rnd()*4)
      if(j!==row.at(-1))row.push(j)
    }
    orders.push(row)
  }
  const names=['清香','辛香','回甘']
  let level=0,t=0,maxTime=0,phase:'show'|'mix'|'reveal'='show',correct=0,tries=0,help=0,peek=0,used=false,done=false
  let answer:number[]=[],order=orders[0],lit=-1,flash=0
  const points=()=>max(0,round(correct*100/12)-5*help)
  const count=()=>h.score(points(),tries,12)
  function start(){
    order=orders[level];answer=[];lit=-1;used=false;peek=flash=0
    phase='show';maxTime=t=1.05+.48*order.length
    h.say('记住从左至右的香料顺序，盖上后按罐子标记的方向配料。')
    h.cue('flip')
  }
  function reveal(){
    phase='reveal';t=maxTime=1.18
    while(answer.length<order.length){answer.push(-1);tries++}
    const all=order.every((v,i)=>answer[i]===v)
    h.say(all?'这一单全对！':'金边标出配对的香料。红框内是原配方。',all?'ok':'neutral')
    h.cue(all?'chime':'flip');count()
  }
  function draw(){
    const show=phase==='show',revealOrder=phase==='reveal'
    p.rect(0,0,360,206,p.gradient(0,160,'#5b2b25','#2b171b','#181a1e'))
    for(let x=3;x<360;x+=18){
      p.line([x,0,x,133],'#edaf6833',1)
      p.line([x,16,x+9,25,x+18,16],'#edaf6833',1)
    }
    p.tab(25,7,310,103,'#f0d39d','#fcbd63')
    p.rect(32,11,296,94,'#fbebbf')
    for(let i=0;i<2;i++){
      p.rect(24+307*i,4,6,109,'#965229')
      p.rect(26+307*i,5,1,108,'#f6c888')
      p.lantern(12+i*336,18,.91)
    }
    p.txt(names[level]+'方',43,25,15,'#822f26','left','ink')
    p.txt(show?'记方中':revealOrder?'原配方':peek>0?'回看中':'请配料',180,25,14,'#512319')
    p.txt((level+1)+' / 3',314,25,13,'#914c2e','right','num')
    for(let i=0;i<order.length;i++){
      const v=order[i],x=180+(i-(order.length-1)/2)*52
      const seen=show||peek>0||answer[i]!==undefined
      const doneSlot=answer[i]!==undefined,right=answer[i]===v
      const edge=doneSlot?right?'#e8ad44':'#b73730':'#c69864'
      p.tab(x-22,39,44,50,seen?'#42242a9a':'#d5b883',edge)
      if(seen){
        p.tab(x-21,40,42,48,'#39252a')
        spice(p,v,x,57,.89)
        p.txt(herbs[v],x,79,11,hues[v])
        if(doneSlot&&!right){p.line([x-13,41,x+13,41],'#f65539',3);p.txt('×',x+15,48,13,'#ff7169')}
      }else{
        p.txt('?',x,63,22,'#825635','center','num')
      }
      if(!show&&!revealOrder&&answer.length===i)p.shape([x-6,97,x+6,97,x,90],'#b03b21')
    }
    p.rect(39,101,282,2.4,'#e1c398')
    p.rect(39,101,282*t/maxTime,2.4,t<1?'#b2332c':'#547a58')
    p.rect(0,170,360,36,p.gradient(170,206,'#995832','#512b24'))
    for(let i=0;i<4;i++){
      const x=51+i*86,lift=(lit===i?flash:0)*7
      const c=p.c;c.save();c.translate(x,-lift)
      p.oval(0,177,32,5,'#381b1d99')
      p.shape([-30,140,-24,172,-14,177,14,177,24,172,30,140],p.gradient(141,175,'#89786e','#53484a','#b59e78'),'#e2b982')
      p.oval(0,140,30,10,'#432b27','#ffe1ad',2)
      for(const s of [-1,1])spice(p,i,14*s,140,.65)
      spice(p,i,0,131,.98)
      p.tab(-22,152,44,21,'#214469',lit===i?gold:'#ba9261')
      p.txt(herbs[i],0,163,12,hues[i])
      c.restore()
      p.tab(x-14,180,28,21,lit===i&&flash>0?gold:ivory)
      p.arrow(dirs[i],x,190.5,8,ink)
    }
    p.alt('香料 '+order.map((k,i)=>show||peek>0||answer[i]!==undefined?herbs[k]:'？').join(' ')+'　'+herbs.map((v,i)=>signs[dirs[i]]+v).join(' '))
  }
  h.pose('sample');h.hint([...dirs,'ok'],'配料　空格回看 −5 分');count();start();draw()
  return {
    get view(){return {phase,level,visible:phase==='show'?order.map(i=>dirs[i]):[]}},
    update(dt){
      if(done)return
      t=max(0,t-dt);peek=max(0,peek-dt);flash=max(0,flash-dt*5)
      if(!t){
        if(phase==='show'){
          phase='mix';t=maxTime=4.2+.41*order.length
          h.say('按照记忆依次配料。空格可回看一次，扣 5 分。')
          h.cue('tick')
        }else if(phase==='mix')reveal()
        else if(++level===3){done=true;h.done(points(),stars(points()),'配对 '+correct+' / 12 份　回看 '+help+' 次');return}
        else start()
      }
      draw()
    },
    press(k){
      if(done||phase!=='mix')return
      if(k==='ok'){
        if(!used){peek=1.35;used=true;help++;count();h.cue('flip');h.say('本单已回看，仍可继续配料。')}
        return
      }
      lit=dirs.indexOf(k);flash=1
      const right=lit===order[answer.length]
      answer.push(lit);tries++
      if(right)correct++
      h.cue(right?'hit':'miss');count()
      if(answer.length===order.length)reveal()
      draw()
    }
  }
}


// The rings move in the booth's local x/y/z plane. The ground projection
// and the flight use the same launch vector and a sampled cross breeze.
function hoop(p:Sheet,h:ActivityHost):NorthRound{
  const limit=32,shots=5
  let age=0,angle=0,power=37,left=shots,points=0,hits=0,settled=0,done=false
  type Cast={x:number;z:number;wind:number;flight:number;t:number}
  let cast:Cast|undefined,lit=-1,flash=0
  const held=new Map<Dir,number>()
  const vector=(a:number,r:number):XY=>[r*sin(a*pi/180),r*cos(a*pi/180)]
  const pegs=[[-36,37],[-18,69],[0,49],[18,69],[36,37],[-30,57],[30,57]].map(([a,r])=>{
    const [x,z]=vector(a,r);return {x,z,won:false}
  })
  const project=(x:number,z:number,y=0):XY=>[180+x*4.28/(1+z*.00435),173-z*1.635-y*2.16]
  function peg(x:number,z:number){
    let hit=-1,best=Infinity
    for(const [i,m] of pegs.entries()){
      const d=Math.hypot(m.x-x,m.z-z)
      if(!m.won&&d<best){best=d;hit=i}
    }
    return {hit,best}
  }
  const wind=()=>1.13*sin(age*1.4)+.63*sin(age*2.75)
  function target(i:number,landing:number){
    const m=pegs[i],[x,y]=project(m.x,m.z)
    const s=1.105-m.z*.0043
    const c=p.c;c.save();c.translate(x,y);c.scale(s,s)
    p.oval(1,1,19,5,'#0b142874')
    p.oval(0,0,15,5,'#2b324b',landing===i?aqua:'#f0af70',1.45)
    const hue=['#c43435','#cc4a3b','#b4822e','#198680','#a84f58','#c3713d','#417a82'][i]
    p.shape([-7,0,-11,-12,-8,-21,8,-21,11,-12,7,0],hue,'#ffd581')
    p.oval(0,-20,8,3.3,'#392837','#ffd28a',1.5)
    p.line([0,-18,0,-33],'#683c30',6)
    p.line([-1,-17,-1,-33],'#ffd590',2.7)
    p.circle(0,-33,3.1,'#ffa745','#ffe6a0')
    p.txt(['福','春','吉','乐','喜','金','顺'][i],0,-10,11,ivory,'center','ink')
    if(m.won){p.oval(0,-22,15,4,undefined,gold,2.8);p.txt('✓',10,-39,16,aqua)}
    if(lit===i&&flash>0){
      for(let j=0;j<7;j++){
        const a=j*tau/7,d=17+14*(1-flash)
        p.line([cos(a)*d,sin(a)*d-18,cos(a)*(d+5*flash),sin(a)*(d+5*flash)-18],gold,2)
      }
    }
    c.restore()
  }
  const depth=pegs.map((m,i)=>i).sort((a,b)=>pegs[b].z-pegs[a].z)
  function draw(){
    p.rect(0,0,360,206,p.gradient(0,92,'#151d3d','#4d395c','#d17355'))
    p.circle(263,23,16,'#ffdd94')
    for(let i=0;i<4;i++){
      p.rect(i*106,44,84,61,'#383048')
      p.roof(35+i*106,41,56,'#1d243c','#cc7550')
      for(let j=0;j<5;j++)p.rect(3+i*106+12*j,49,6,10,'#df805e')
    }
    p.shape([-4,69,364,69,364,206,-4,206],p.gradient(65,204,'#914232','#592827','#311929'))
    for(let i=0;i<10;i++)p.line([i*40,69,i*62-110,186],'#fec87522')
    for(const y of [81,97,118,147,183])p.rect(0,y,360,.8,'#ffcb7945')
    for(let i=0;i<9;i++){
      const y=sin(i*pi/8)*11
      if(i<8)p.line([i*45,y,i*45+45,sin((i+1)*pi/8)*11],'#ebbf6a')
      if(i%2===0)p.lantern(i*45,y,.71)
    }
    for(const x of [6,354]){
      p.line([x,30,x,180],'#432532',7)
      p.line([x,35,x,180],'#b75641',3)
      p.lantern(x,45,1.54)
    }
    const [u,v]=vector(angle,power),x=cast?.x??u,z=cast?.z??v,w=cast?.wind??wind()
    const [tx,ty]=project(x+w,z),{hit,best}=peg(x+w,z)
    const landing=best<=4.23?hit:-1
    for(const id of depth)target(id,cast||settled>0?-1:landing)
    if(!cast&&!settled){
      for(let n=0;n<=12;n++){
        const f=n/12,[px,py]=project(x*f+w*f*f,z*f)
        p.circle(px,py,1.45,'#ffe4a2ca')
      }
      p.oval(tx,ty,15.5,5.7,undefined,landing<0?ivory:aqua,1.6)
      p.oval(180,168,25,7,undefined,gold,3)
      if(landing>=0)p.txt('◆',tx,ty-41,12,aqua)
    }
    if(cast){
      const f=cast.t/cast.flight
      // A successful ring clears the cap and slides to rest on the neck.
      // An off-centre hit settles to the axis only during the final drop.
      const m=pegs[landing],catching=m?ease((f-.88)/.12):0
      const y=2.2*(1-f)+.5*530*cast.flight**2*f*(1-f)+(m?f*f*22*(1.105-m.z*.0043)/2.16:0)
      const [x1,y1]=project(x*f+w*f*f+(m?(m.x-x-w)*catching:0),z*f+(m?(m.z-z)*catching:0),y)
      const [sx,sy]=project(x*f+w*f*f,z*f)
      p.oval(sx,sy,18-4*f,4,'#100d2244')
      p.oval(x1,y1,24-9*f,6+2*sin(4*pi*f),undefined,'#ae502e',4,.22*sin(pi*f))
      p.oval(x1,y1-2,24-9*f,6+2*sin(4*pi*f),undefined,'#ffdf50',3,.22*sin(pi*f))
    }
    p.tab(8,8,81,21,'#1d4673ee');p.txt('剩余  '+left+' 环',49,19,12,gold)
    p.time(limit-age,limit)
    p.rect(0,181,360,25,'#131727')
    p.txt('角度',28,194,11,ivory);p.txt((angle>0?'+':'')+angle+'°',66,194,13,gold,'center','num')
    p.txt('力度',110,194,11);p.rect(131,191,67,5,'#484357')
    p.rect(131,191,67*power/85,5,gold);p.txt(String(power),215,194,13,gold,'center','num')
    p.txt('命中  '+hits+' / '+shots,307,194,12,aqua)
    p.alt('角度 '+angle+'°　力度 '+power+'　'+(landing<0?'调整落点':'目标已对准')+'　剩余 '+left+' 环')
  }
  function adjust(k:Dir){
    if(k==='left'||k==='right')angle=clamp(angle+(k==='left'?-3:3),-48,48)
    else power=clamp(power+(k==='up'?4:-4),21,85)
    h.cue('tick')
  }
  function land(v:Cast){
    const q=peg(v.x+v.wind,v.z)
    if(q.best<=4.23){
      lit=q.hit;flash=1;pegs[lit].won=true
      hits++;points+=20
      h.say('套中！换一只有空位的彩罐。','ok');h.cue('chime')
    }else{
      h.say(q.best<7.8?'差一点！再挪一步，等罐底变青。':'金圈标出落点，对准未套中的罐底。','bad')
      h.cue('miss')
    }
    h.score(points,shots-left,shots)
    cast=undefined;settled=.43;h.pose('')
  }
  h.hint([...dirs,'ok'],'左右调角　上下调力　空格投')
  h.say('让落点圈对准彩罐，罐底变青时投出。每个罐子只计一次。')
  h.pose('');h.score(0,0,shots);draw()
  return {
    get view(){return {angle,power,left,ready:!cast&&!settled}},
    update(dt,a){
      if(done)return
      age=a;settled=max(0,settled-dt);flash=max(0,flash-dt*2.17)
      if(cast){
        cast.t+=dt
        if(cast.t>=cast.flight)land(cast)
      }else if((left===0||age>=limit)&&!settled){
        done=true
        h.done(points,hits>=5?3:hits>=3?2:hits>=2?1:0,'五环套中 '+hits+' 只彩罐')
        return
      }else if(left>0&&age<limit){
        for(const [key,next] of held)if(age>=next){adjust(key);held.set(key,age+.089)}
      }
      draw()
    },
    press(k){
      if(done||cast||left<1||age>=limit)return
      if(k==='ok'){
        if(settled>0)return
        const [x,z]=vector(angle,power)
        cast={x,z,wind:wind(),t:0,flight:.455+power*.0043}
        left--;held.clear();h.pose('toss');h.cue('flip')
      }else{
        adjust(k);held.set(k,age+.295)
        settled=0
      }
      draw()
    },
    release(k){if(k!=='ok')held.delete(k)}
  }
}


// A bit per open end, clockwise from north. Only tiles with a reciprocal
// connection receive water. Players may discover routes beyond the seed path.
const rotate=(v:number)=>((v<<1)&15)|(v>>3)
const delta=[-4,1,4,-1]
function waterworks(p:Sheet,h:ActivityHost):NorthRound{
  const rnd=seed(h)
  const paths=[
    [4,0,1,2,6,10,11],
    [4,5,1,2,3,7,11],
    [4,8,9,5,6,7,11],
    [4,5,6,2,3,7,11],
  ]
  const path=paths[floor(rnd()*paths.length)],seconds=32
  const pipes=Array.from({length:12},()=>[3,6,9,12,10,5][floor(rnd()*6)])
  let minimum=0
  const planned=Array<number>(12).fill(0)
  for(let i=0;i<path.length;i++){
    const n=path[i],a=i===0?3:delta.indexOf(path[i-1]-n)
    const b=i===path.length-1?1:delta.indexOf(path[i+1]-n)
    let mask=(1<<a)|(1<<b)
    planned[n]=mask
    const straight=mask===5||mask===10
    const turns=i===0||i===path.length-1?1:floor(rnd()*(straight?2:3))
    minimum+=turns
    for(let n=0;n<turns;n++)mask=((mask>>1)|((mask&1)<<3))
    pipes[n]=mask
  }
  const wet=new Set<number>(),flow:Array<number>=[]
  let cursor=4,rotations=0,solved=false,end=false,age=0,spin=0,rest=0,score=0
  let pivot=-1,turnPhase=1,lastMove=0
  function compute(){
    wet.clear();flow.length=0
    if(pipes[4]&8){wet.add(4);flow.push(4)}
    for(let q=0;q<flow.length;q++){
      const here=flow[q]
      for(let i=0;i<4;i++){
        const n=here+delta[i]
        if(n<0||n>11||abs(n%4-here%4)>1||wet.has(n))continue
        if((pipes[here]&(1<<i))&&(pipes[n]&(1<<((i+2)%4)))){flow.push(n);wet.add(n)}
      }
    }
    solved=wet.has(11)&&!!(pipes[11]&2)
    score=solved?max(65,100-max(0,rotations-minimum)*3-max(0,round(age-22))):min(41,wet.size*6)
    h.score(score,solved?path.length:min(path.length-1,wet.size),path.length)
    if(solved){h.cue('chime');h.say('清流贯通，水轮转起来了。','ok')}
    p.alt('光标第 '+(1+floor(cursor/4))+' 行第 '+(1+cursor%4)+' 列，'+wet.size+' 格已通水，水槽开口 '+pipes.map(k=>['↑','→','↓','←'].filter((_,i)=>k&(1<<i)).join('')).join(' '))
  }
  const coord=(i:number):XY=>[90+i%4*47,52+floor(i/4)*47]
  function wheel(x:number,y:number){
    const c=p.c
    p.line([x-21,y+30,x,y-2,x+20,y+30],'#514437',7)
    c.save();c.translate(x,y);c.rotate(spin)
    for(let j=0;j<10;j++){
      c.rotate(tau/10)
      p.line([0,-3,0,-23],'#f0b56d',2.6)
      p.shape([-5,-22,4,-22,7,-28,-2,-29],'#ac6b43','#ffcb76')
    }
    p.circle(0,0,20,undefined,'#a5623a',4);p.circle(0,0,21.5,undefined,'#ffd693')
    p.circle(0,0,6,'#905c35','#fdd68a',2);p.circle(0,0,2,aqua)
    c.restore()
  }
  function channel(mask:number,isWet:boolean,ghost=false){
    const c=p.c
    c.save()
    for(let i=0;i<4;i++){
      if(mask&(1<<i)){
        if(ghost)p.line([0,0,0,-18],'#fff289ad',3)
        else{
          p.line([0,0,0,-20.8],'#60878e',14)
          p.line([0,0,0,-21.8],'#152d40',10.8)
          if(isWet)p.line([0,0,0,-22.8],'#30cbd6',7.4)
        }
      }
      c.rotate(pi/2)
    }
    if(!ghost){
      if(!isWet)p.circle(0,0,6.2,'#152d40')
      else p.circle(0,0,4.8,'#30cbd6')
      for(let i=0;i<4;i++){
        if(isWet&&mask&(1<<i)){
          p.line([2,0,2,-21],'#96fbe7',1.15)
          p.circle(-1,-(age*23+i*7)%19,1.03,'#ddffff')
        }
        c.rotate(pi/2)
      }
    }
    c.restore()
  }
  function draw(){
    p.rect(0,0,360,206,p.gradient(0,205,'#376b72','#1b3d4a','#0f2739'))
    for(let i=0;i<14;i++){
      const x=i*29-4
      p.shape([x,185,x-3,28+i%3*13,x+8,18+i%2*32,x+18,41-i%5*8,x+30,190],'#102c3799')
    }
    for(let i=0;i<6;i++){
      p.oval(301+(i%3)*21,55+(i%4)*10,20,6,'#24645e')
      p.oval(295+(i%3)*21,54+(i%4)*10,13,3,'#438674')
    }
    p.rect(6,0,36,91,p.gradient(0,90,'#35839b','#42c2d4','#a5f4ea'))
    for(let i=0;i<15;i++){
      const x=7+i*2.36
      p.rect(x,(age*(48+i)+i*29)%70-8,1.2,28,'#d4fffc88')
    }
    for(let i=0;i<9;i++)p.oval(20+15*cos(13*i),88-4*sin(i*6+age*3),10,5,'#affef29c')
    p.line([25,96,79,96],'#10273a',15)
    p.line([25,96,79,96],'#68e6ea',8)
    p.arrow('right',53,96,8,gold)
    p.line([244,146,287,146,302,134],'#906040',18)
    p.line([244,146,287,146,302,134],'#11283b',14)
    if(solved)p.line([244,146,287,146,302,134],'#7ffff4',8)
    else p.arrow('right',274,146,6.8,gold)
    p.rect(0,176,360,30,p.gradient(176,206,'#2f7484','#133e5a'))
    for(let j=0;j<22;j++)p.oval((j*43+age*11)%366,179+j%6*5,12,1,'#b5fff845')
    wheel(316,145)
    p.tab(65,27,191,145,'#153355','#81d9ff')
    const next=path.find(v=>pipes[v]!==planned[v])
    for(let i=0;i<12;i++){
      const [x,y]=coord(i)
      p.tab(x-21.4,y-21.4,42.8,42.8,wet.has(i)?'#0084c2':'#32547e','#7bbadd')
      p.rect(x-15,y-20,30,1,'#b1d0ca88')
      const c=p.c;c.save();c.translate(x,y)
      if(i===pivot)c.rotate(-pi/2*(1-ease(turnPhase)))
      channel(pipes[i],wet.has(i))
      c.restore()
      if(!solved&&age-lastMove>3.6&&next===i){
        p.circle(x,y,15+sin(age*5),undefined,'#fffab7ab')
        if(age>17){c.save();c.translate(x,y);channel(planned[i],false,true);c.restore()}
      }
      if(i===cursor&&!solved){
        for(const u of [-1,1])for(const v of [-1,1])
          p.line([x+u*11,y+v*21,x+u*21,y+v*21,x+u*21,y+v*11],gold,3)
      }
    }
    p.tab(75,4,159,20,'#1a416ddf')
    p.txt('已通 '+pad(wet.size)+' 格   转动 '+pad(rotations)+' 次',154,14,11,ivory)
    p.time(seconds-age,seconds)
    p.txt('水源',29,117,12,aqua);p.txt('水轮',315,101,12,solved?gold:ivory)
    p.txt(solved?'水到渠成':age-lastMove>3.6?'亮圈提示下一处可调水槽':'从左侧引水，接通右下的水轮',180,192,12,ivory)
  }
  h.pose('');h.hint([...dirs,'ok'],'选择水槽　空格顺时针旋转')
  h.say('方向键移动金框。空格转动水槽，让亮蓝水路通到右下。')
  compute();draw()
  return {
    get view(){return {pipes:pipes.slice(),cursor,solved}},
    update(dt,a){
      if(end)return
      age=a
      if(turnPhase<1){turnPhase=min(1,turnPhase+dt*7);if(turnPhase>=1)h.pose('')}
      if(solved){rest+=dt;spin+=dt*2.89*ease(rest*3.55)}
      draw()
      if(solved?rest>1.26:age>=seconds){
        end=true
        h.done(score,solved?stars(score):0,solved?'用了 '+rotations+' 次转动，水轮已启动':'已通 '+wet.size+' 格，水还未到达水轮')
      }
    },
    press(k){
      if(solved||end)return
      if(k==='ok'){
        pivot=cursor;turnPhase=0;pipes[cursor]=rotate(pipes[cursor]);rotations++
        lastMove=age
        h.pose('turn');h.cue('flip');compute()
      }else{
        cursor=clamp(floor(cursor/4)+(k==='up'?-1:k==='down'?1:0),0,2)*4+clamp(cursor%4+(k==='left'?-1:k==='right'?1:0),0,3)
        h.cue('tick')
      }
      draw()
    }
  }
}

export function northRound(zone:number,h:ActivityHost):MiniRound{
  const sheet=new Sheet(h)
  if(zone===1)return exercise(sheet,h)
  if(zone===2)return recipes(sheet,h)
  if(zone===3)return hoop(sheet,h)
  return waterworks(sheet,h)
}
