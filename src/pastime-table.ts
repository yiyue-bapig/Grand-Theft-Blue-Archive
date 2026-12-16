import {clamp,random} from './math'

// Include a ring of empty cells so a link may travel round the outside.
const inner=(i:number)=>i>=9&&i<=54&&i%8>=1&&i%8<=6
const tileCell=(i:number)=>[(i%8)*44+26,Math.floor(i/8)*44+26]
export const tileAt=tileCell
const other=(p:number)=>3-p
export class Pairs{
  readonly kind='pairs'
  readonly buttons=['提示','选择']
  readonly cells=Array<number>(64).fill(0)
  private rnd
  cursor=9
  selected=-1
  path:number[]=[]
  trail=0
  hints=0
  combo=0
  private last=-10
  private note='选择两片相同花色'
  matched=0
  score=0
  ended=''
  time=90
  constructor(seed:number){
    this.rnd=random(seed)
    for(let i=9,n=0;i<=54;i++)if(inner(i))this.cells[i]=1+(n++%9)
    this.shuffle()
  }
  private open(a:number,b:number,start:number,end:number){
    const step=Math.sign(b-a)*(Math.floor(a/8)===Math.floor(b/8)?1:8)
    for(let i=a;;i+=step){
      if(i!==start&&i!==end&&this.cells[i])return false
      if(i===b)return true
    }
  }
  connect(a:number,b:number):number[]|undefined{
    if(a===b||!this.cells[a]||this.cells[a]!==this.cells[b])return
    const x=a%8,y=a-x,u=b%8,v=b-u
    if((x===u||y===v)&&this.open(a,b,a,b))return [a,b]
    // Every orthogonal route with <= 2 turns has one common column or row.
    // Try single bends first so the drawn path takes a natural shortcut.
    for(const p of [x+v,y+u])if(this.open(a,p,a,b)&&this.open(p,b,a,b))return [a,p,b]
    for(let j=0;j<8;j++){
      const l=y+j,r=v+j
      if(this.open(a,l,a,b)&&this.open(l,r,a,b)&&this.open(r,b,a,b))return [a,l,r,b]
      const t=x+j*8,d=u+j*8
      if(this.open(a,t,a,b)&&this.open(t,d,a,b)&&this.open(d,b,a,b))return [a,t,d,b]
    }
  }
  pair():number[]|undefined{
    for(let i=9;i<54;i++)if(this.cells[i]){
      for(let j=i+1;j<=54;j++)if(this.cells[j]===this.cells[i]){
        const path=this.connect(i,j)
        if(path)return path
      }
    }
  }
  private shuffle(){
    const a=this.cells,list=a.map((v,k)=>v?k:0).filter(Boolean)
    if(!list.length)return
    for(let pass=0;pass<10;pass++){
      for(let i=list.length-1;i>0;i--){
        const x=list[i],y=list[Math.floor((i+1)*this.rnd())]
        ;[a[x],a[y]]=[a[y],a[x]]
      }
      if(this.pair())return
    }
    // Leftmost live tile in each occupied row can always use column 0.
    const x=list[0],y=list.find(i=>i>>3!==x>>3)??list[1]
    const match=list.find(i=>i!==x&&a[i]===a[x])!
    ;[a[match],a[y]]=[a[y],a[match]]
  }
  get stars(){return this.matched===18?3:this.matched>=13?2:this.matched>=7?1:0}
  get detail(){return this.matched+' / 18 对 · '+Math.ceil(this.time)+' 秒'}
  get info(){return this.note}
  step(dt:number){
    if(this.ended)return
    this.time=Math.max(0,this.time-dt)
    if(this.trail>0&&(this.trail-=dt)<=0)this.path=[]
    if(this.time===0)this.ended='时间到，已连成 '+this.matched+' 对'
  }
  pointer(x:number,y:number){
    const i=Math.round((x-26)/44)+8*Math.round((y-26)/44)
    if(!inner(i)||!this.cells[i])return
    this.cursor=i
    this.key('Space')
  }
  key(code:string){
    if(this.ended)return
    if(code==='KeyH'){
      if(this.time<=4){this.note='剩余时间不足 4 秒';return}
      this.path=this.pair()??[]
      this.selected=-1;this.trail=1.8;this.combo=0;this.hints++;this.time-=4
      this.note='路径已标出 · 提示扣 4 秒'
      return
    }
    const i=this.cursor
    if(code!=='Space'){
      const step=code==='ArrowLeft'?-1:code==='ArrowRight'?1:code==='ArrowDown'?8:-8
      if(inner(i+step))this.cursor+=step
      return
    }
    if(!this.cells[i])return
    const from=this.selected
    this.path=[]
    if(from===i){this.selected=-1;this.note='取消选择';return}
    if(from<0){this.selected=i;this.note='再选一片相同的';return}
    const link=this.connect(from,i)
    if(!link){
      this.selected=i;this.combo=0
      this.note=this.cells[from]===this.cells[i]?'转弯太多或中间有遮挡':'花色不同，已改选'
      return
    }
    this.path=link;this.trail=.4
    this.cells[from]=this.cells[i]=0
    this.selected=-1;this.matched++
    this.combo=this.last-this.time<4?this.combo+1:1
    this.last=this.time
    this.score+=40+Math.min(5,this.combo-1)*8
    this.note=this.combo>1?'连续配对 × '+this.combo:'连对成功'
    if(this.matched===18){
      this.score+=Math.floor(this.time)*4
      this.ended='十八对青瓷已集齐'
    }else if(!this.pair()){
      this.shuffle();this.note='没有可连的瓷片，已自动重排'
    }
  }
}

const directions=[1,9,10,8]
// All five-cell windows indexed by the candidate intersection. Including
// gaps lets the opponent defend split fours and detect two simultaneous wins.
const windows:number[][][]=Array.from({length:81},()=>[])
for(let i=0;i<81;i++)for(const d of directions){
  const col=i%9
  if((d===1||d===10)&&col>4||d===8&&col<4||i+d*4>=81)continue
  const line=[i,i+d,i+d*2,i+d*3,i+d*4]
  for(const n of line)windows[n].push(line)
}
const value=[1,9,85,1250,1e7]
export class Five{
  readonly kind='five'
  readonly buttons=['提示','落子','悔棋']
  readonly cells=Array<number>(81).fill(0)
  readonly moves:number[]=[]
  private rnd
  private assists=0
  private message=''
  cursor=40
  hint=-1
  thinking=0
  undos=2
  winning?:number[]
  stars=0
  score=0
  ended=''
  constructor(seed:number){
    this.rnd=random(seed)
  }
  get detail(){return '第 '+(Math.floor(this.moves.length/2)+1)+' 手 · 可悔 '+this.undos+' 次'}
  get info(){return this.thinking>0?'白棋思考中…':this.message||'你执黑棋，先连五子获胜'}
  private rate(i:number,side:number){
    let sum=0,wins=0
    for(const line of windows[i]){
      let n=0
      for(const p of line){
        const c=this.cells[p]
        if(c===other(side)){n=-1;break}
        if(c===side)n++
      }
      if(n===3)wins++
      if(n>=0)sum+=value[n]
    }
    return sum+(wins>=2?18000:0)
  }
  best(side:number){
    if(!this.moves.length)return 40
    let top=-1,choice=-1
    for(let i=0;i<81;i++){
      if(this.cells[i])continue
      const attack=this.rate(i,side),block=this.rate(i,other(side))
      const rank=(attack>=1e7?1e9:block>=1e7?1e8:attack+block*.94)+this.rnd()*6
      if(rank>top){top=rank;choice=i}
    }
    return choice
  }
  private play(i:number,side:number){
    if(i<0||i>=81||this.cells[i])return
    this.message=''
    this.hint=-1
    this.cells[i]=side
    this.moves.push(i)
    this.winning=windows[i].find(line=>line.every(n=>this.cells[n]===side))
    if(this.winning){
      this.ended=side===1?'黑棋五连，你赢了':'白棋先连成五子'
      if(side===1){
        this.score=Math.max(500,1600-this.moves.length*12-this.assists*105)
        this.stars=this.assists?2:3
      }else this.score=10*Math.floor(this.moves.length/2)
    }else if(this.moves.length===81){this.ended='满盘和棋';this.stars=1;this.score=430}
    else if(side===1)this.thinking=.36
  }
  step(dt:number){
    if(this.ended||this.thinking<=0)return
    this.thinking=Math.max(0,this.thinking-dt)
    if(!this.thinking)this.play(this.best(2),2)
  }
  pointer(x:number,y:number){
    const cx=Math.round((x-24)/39),cy=Math.round((y-24)/39)
    if(cx<0||cx>8||cy<0||cy>8)return
    this.cursor=cx+9*cy
    this.key('Space')
  }
  key(code:string){
    if(this.ended)return
    if(code==='KeyU'){
      if(!this.undos||!this.moves.length){this.message='当前无法悔棋';return}
      if(!this.thinking)this.cells[this.moves.pop()!]=0
      this.cursor=this.moves.pop()!
      this.cells[this.cursor]=0
      this.thinking=0;this.hint=-1;this.undos--;this.assists++
      this.message='已撤回上一手'
    }else if(code==='KeyH'){
      if(this.thinking||this.hint>=0)return
      this.cursor=this.hint=this.best(1)
      this.assists++;this.message='建议在金圈处落子'
    }else if(code==='Space'){
      if(!this.thinking)this.play(this.cursor,1)
    }else{
      const col=this.cursor%9,row=Math.floor(this.cursor/9)
      this.cursor=clamp(col+Number(code==='ArrowRight')-Number(code==='ArrowLeft'),0,8)
        +9*clamp(row+Number(code==='ArrowDown')-Number(code==='ArrowUp'),0,8)
    }
  }
}
