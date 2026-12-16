import {K,type Build} from '../geometry'
import {sides} from '../craft'
import {PI,TAU,cos,sin,tint,type Pt} from '../math'

const bronze=0xae7846,brass=0xe5b56b,brown=0x512f2a

// These faces are inlaid into solid backboards. A single raised edge is
// enough for an inset to catch the light even at the grazing angles in lanes.
export function inset(g:Build,x:number,y:number,z:number,w:number,h:number,col:number,k:number=K.lacquer){
  const u=w*.5
  g.quad([x-u,y,z],[x+u,y,z],[x+u,y+h,z],[x-u,y+h,z],col,k)
}

// A lamp set into the underside of a shelf. The front fold shields the strip
// at eye level. The edge of the diffuser is visible from below the counter.
export function caseLight(g:Build,w:number,metal=bronze){
  const d=g.detail(2),f=g.detail(3)
  d.box(0,-.036,0,w,.043,.114,0x423337,K.panel)
  d.box(0,-.059,0,w-.084,.028,.077,0xffe1a4,K.lamp)
  d.box(0,-.052,.054,w,.03,.021,metal,K.bronze)
  for(const i of sides){
    f.box(i*(w*.5-.032),-.059,0,.056,.054,.119,metal,K.bronze)
    f.box(i*w*.277,-.062,0,.014,.027,.102,0x786751,K.panel)
  }
}

// Escutcheon, hinge knuckle and free-hanging brass bale. All dimensions
// are measured from the face of the door or drawer (local +Z).
export function pull(g:Build,r:number,metal=brass){
  const d=g.detail(2),f=g.detail(3)
  d.tube([0,0,-.012],[0,0,.016],r*.931,r*.829,bronze,10,K.bronze)
  d.tube([0,0,.015],[0,0,.026],r*.683,r*.61,metal,10,K.gold)
  d.box(0,-.186*r,.033,.408*r,.526*r,.051,brown,K.lacquer)
  d.tube([-.316*r,0,.051],[.316*r,0,.051],.198*r,.198*r,metal,8,K.bronze)
  // A bent strip with two flat faces and a turned edge. The hinged ends
  // share the axis of the pin and the lower arc clears the plate.
  const p=(u:number,b:number,z:number):Pt=>{
    const a=.244+(TAU-.488)*u
    return [b*r*sin(a),r*(b*cos(a)-.954),z]
  }
  for(let j=0;j<14;j++){
    const a=j/14,b=(j+1)/14
    d.quad(p(a,.823,.061),p(a,1.01,.061),p(b,1.01,.061),p(b,.823,.061),metal,K.bronze)
    d.quad(p(a,1.01,.061),p(a,1.01,.044),p(b,1.01,.044),p(b,1.01,.061),bronze,K.bronze)
    f.quad(p(a,.823,.044),p(a,.823,.061),p(b,.823,.061),p(b,.823,.044),tint(metal,.77),K.bronze)
  }
  for(const s of sides)f.tube([s*r*.533,0,.021],[s*r*.533,0,.032],r*.082,r*.071,brown,6,K.bronze)
}

// Butterfly straps fold around the outer stile. The leaves are cut from
// sheet brass, with a dark fillet in the gap between the two moving parts.
export function strap(g:Build,s:number,w=.252){
  const d=g.detail(2),f=g.detail(3)
  for(const k of sides){
    const r=(k<0?w:.067)*k*s
    const p=(u:number,h:number):Pt=>[r*u,h,.013]
    d.quad(p(0,-.053),p(.78,-.036),p(.78,.036),p(0,.053),bronze,K.bronze)
    d.tri(p(.78,-.036),p(1,0),p(.78,.036),bronze,K.bronze)
    f.tube([r*.634,0,.005],[r*.634,0,.022],.013,.01,brass,6,K.gold)
    d.post(0,k<0?-.073:.003,.013,.021,.07,brass,7,K.bronze)
  }
  f.post(0,-.007,.013,.022,.013,brown,8,K.bronze)
}

// Low relief brass fan in a wood panel, laid out with two concentric arcs.
export function fanInlay(g:Build,r:number,col=brass){
  const p=(t:number,u:number,z:number):Pt=>{
    const a=(t-.5)*PI*.764
    return [u*r*sin(a),u*r*cos(a),z]
  }
  for(let j=0;j<10;j++){
    const a=j/10,b=(j+1)/10
    g.quad(p(a,.407,.003),p(a,1,.003),p(b,1,.003),p(b,.407,.003),j%2?tint(col,.74):col,K.bronze)
    g.quad(p(a,.88,.005),p(a,.93,.005),p(b,.93,.005),p(b,.88,.005),brown,K.lacquer)
    if(j%2===0)g.tri(p(a,.099,.005),p(a,.439,.005),p(a+.025,.439,.005),col,K.bronze)
  }
  g.tube([0,0,-.011],[0,0,.014],r*.14,r*.124,col,8,K.bronze)
}
