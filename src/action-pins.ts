import type {Vector3} from 'three'
import type {HeatState} from './live-pursuit'
import {PI,type Pt,type XZ} from './math'

const colours={patrol:'#d82c50',air:'#8644c9',boat:'#006dac',gate:'#bc5319',event:'#ff8c31',rival:'#e84c86',treasure:'#00ba93',goal:'#ffda3a'}
export type Signal=keyof typeof colours
type Mark={pos:Vector3,kind:Signal,name:string}
const ns='http://www.w3.org/2000/svg'
const svg=(type:string)=>document.createElementNS(ns,type)
const symbol={patrol:'!',air:'✦',boat:'▲',gate:'=',event:'!',rival:'◆',treasure:'★',goal:'◆'}
// Both map projections share the same silhouettes, in a 12-unit box.
const shapes={
  patrol:'M-6 0L-4-4H4L6 0V4H3V3H-3V4H-6ZM-3-3L-4-1H4L3-3Z',
  foot:'M0-6A2.3 2.3 0 1 1 0-1.4A2.3 2.3 0 1 1 0-6M-4 4V2Q-4-1 0-1T4 2V4Z',
  air:'M-6-5H6V-3.5H1V-2Q6-2 6 2L-1 2L-5 0L-6-3H-4L-3-1H-1V-3.5H-6ZM-2 3H5V4.5H-2Z',
  boat:'M-6 0L-3 4H3L6 0ZM-4-1L-2-4H2L4-1Z',
  gate:'M-6-4H6V1H-6ZM-5 5V1H-3V5ZM3 1H5V5H3ZM-3-3L-5 0H-2L0-3ZM2-3L0 0H3L5-3Z'
}
const cached=new Map<string,Path2D>()
function glyph(key:string,kind:Signal){
  if(kind==='patrol')return key.startsWith('heat:foot')?shapes.foot:shapes.patrol
  return kind==='boat'||kind==='gate'||kind==='air'?shapes[kind]:undefined
}

/** Only published world events are marked. Moving points are references,
 * never a second simulation, and no labels are parsed as markup. */
export class ActionPins{
  readonly layer=svg('g')
  readonly items=new Map<string,Mark>()
  private next=0
  private size=0
  private dirty=false
  private temporary=false
  private scale=0
  private version=0
  private drawn=-1
  private position=0
  heat=0
  phase:HeatState['stage']='idle'
  private prevPhase:HeatState['stage']='idle'
  set=(key:string,pos:Vector3|null,kind:Signal,label='')=>{
    const prev=this.items.get(key)
    if(!pos){
      if(this.items.delete(key)){this.dirty=true;this.version++}
      return
    }
    if(!Number.isFinite(pos.x+pos.y+pos.z)||!(kind in colours)||(!prev&&this.items.size>=96))return
    if(prev){prev.pos=pos;prev.name=label;prev.kind=kind}
    else this.items.set(key,{pos,kind,name:label})
    this.version++
    if(!prev)this.dirty=true
  }
  reset(){
    this.items.clear()
    this.heat=0
    this.phase='idle'
    this.version++
    this.dirty=true
  }
  get needed(){return this.heat>0||this.temporary}
  update(now:number,x:number,z:number,y:number){
    if(this.phase!==this.prevPhase){this.prevPhase=this.phase;this.dirty=true}
    if(!this.dirty&&now<this.next)return false
    this.next=now+95
    let n=0,s=0,active=false
    for(const {pos,kind} of this.items.values()){
      if(Math.abs(pos.y-y)>60&&Math.min(pos.y,y)<36)continue
      n++
      s+=((pos.x*53+pos.z*71)*n)
      if(kind!=='treasure'||(pos.x-x)**2+(pos.z-z)**2<28**2)active=true
    }
    const change=this.dirty||n!==this.size||Math.abs(s-this.position)>1||active!==this.temporary
    this.temporary=active;this.dirty=false;this.size=n;this.position=s
    return change
  }
  inset(c:CanvasRenderingContext2D,x:number,z:number,y:number,k:number,now:number){
    if(!this.items.size&&!this.heat)return
    c.save()
    if(this.heat){
      const red=now%1100<550
      const search=this.phase==='search',closing=this.phase==='closing'
      c.lineWidth=closing?6:4
      c.strokeStyle=search?'#04c49e':closing?'#e92547':red?'#ff4169':'#00b5fb'
      c.beginPath();c.roundRect(-93,-93,186,186,16);c.stroke()
      c.strokeStyle='#fff';c.lineWidth=1
      if(search){c.setLineDash([7,6]);c.lineDashOffset=red?0:6}
      c.stroke();if(search)c.setLineDash([])
    }
    c.lineWidth=1.7
    for(const [key,{kind,pos}] of this.items){
      if(!Number.isFinite(pos.x+pos.z)||Math.abs(pos.y-y)>60&&Math.min(pos.y,y)<36)continue
      const a=(pos.x-x)*k,b=(pos.z-z)*k
      const m=Math.max(1,Math.abs(a)/84,Math.abs(b)/82)
      if(m>1&&kind==='treasure'||m>2&&kind==='patrol'||a*a+b*b<65)continue
      c.save()
      c.translate(a/m,b/m)
      c.fillStyle=colours[kind]
      c.strokeStyle=kind==='goal'?'#1d4273':'#fcffff'
      const shape=glyph(key,kind)
      c.beginPath()
      if(m>1){
        c.rotate(Math.atan2(b,a))
        c.moveTo(6.6,0);c.lineTo(-4.5,-4.5);c.lineTo(-2,0);c.lineTo(-4.5,4.5);c.closePath()
      }else if(shape||kind==='event'){
        c.arc(0,0,shape?7:5.9,0,2*PI)
      }else{
        c.rotate(PI/4);c.rect(-4.2,-4.2,8.4,8.4)
      }
      c.fill();c.stroke()
      if(m===1){
        c.fillStyle=kind==='goal'?'#1d4273':'white'
        if(shape){
          let path=cached.get(shape)
          if(!path){path=new Path2D(shape);cached.set(shape,path)}
          c.scale(.82,.82);c.fill(path,'evenodd')
        }
        else if(kind==='event'){c.fillRect(-.9,-3,1.8,4);c.fillRect(-.9,2,1.8,1.6)}
        else c.fillRect(-1.3,-1.3,2.6,2.6)
      }
      c.restore()
    }
    c.restore()
  }
  layout(cx:number,cy:number,k:number,project:(p:Pt)=>XZ){
    this.layer.setAttribute('transform','translate('+cx+' '+cy+')')
    if(this.drawn===this.version&&this.scale===k)return
    this.drawn=this.version;this.scale=k
    this.layer.replaceChildren()
    for(const [key,{kind,pos,name}] of this.items){
      if(!Number.isFinite(pos.x+pos.y+pos.z)||pos.y>=86)continue
      const [x,y]=project([pos.x,pos.y,pos.z])
      const shape=glyph(key,kind)
      const g=svg('g'),disc=svg('circle'),star=svg(shape?'path':'text')
      g.setAttribute('transform','translate('+x*k+' '+y*k+')')
      g.setAttribute('data-signal',kind)
      disc.setAttribute('r',kind==='patrol'?'8':'9')
      disc.setAttribute('fill',colours[kind])
      disc.setAttribute('stroke','white');disc.setAttribute('stroke-width','2')
      if(shape){
        star.setAttribute('d',shape);star.setAttribute('fill-rule','evenodd')
        const title=svg('title');title.textContent=name;g.append(title)
      }else{
        star.textContent=symbol[kind];star.setAttribute('text-anchor','middle');star.setAttribute('y','4')
      }
      star.setAttribute('fill',kind==='goal'?'#16496f':'#fff');star.setAttribute('font-size','12')
      star.setAttribute('font-weight','900')
      g.append(disc,star)
      if(name&&(kind==='event'||kind==='air'||kind==='boat'||kind==='gate'||kind==='treasure'&&k>6)){
        const caption=svg('text')
        caption.textContent=name.slice(0,15);caption.setAttribute('x','13');caption.setAttribute('y','4')
        caption.setAttribute('font-size','12');caption.setAttribute('font-weight','800')
        caption.setAttribute('paint-order','stroke');caption.setAttribute('stroke','#15416f')
        caption.setAttribute('stroke-width','3');caption.setAttribute('fill','white')
        g.append(caption)
      }
      this.layer.append(g)
    }
  }
}
