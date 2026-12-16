import {Build,K} from '../geometry'
import {compact,lite} from '../build-mode'
import {cos,half,PI,sin,TAU,tint,type Pt} from '../math'
import {P,crayons} from './kindergartenArt'

const oak=0x976344,celadon=0x49978e,porcelain=0xffefcd,deep=0x2d5865,brass=0xeab360
type Opening={left:number;right:number;bottom:number;top:number}

// The upper floors have no walkable interior. Retain their full solid
// physics envelope, but set the opaque core back inside the window seats.
// A common list of apertures cuts the outside plaster and sizes its reveals.
export class SchoolShell{
  private walls:{face:Build;width:number;cuts:Opening[]}[]
  private depth:number
  constructor(private base:Build,private w:number,private d:number,private y:number,private h:number,
    private colour:number,private high=false){
    base.collider(0,y,0,w,h,d)
    this.depth=high?.277:.558
    const k=this.depth+.121
    base.box(0,y+.057,0,w-2*k,h-.114,d-2*k,0x604353,K.plaster)
    this.walls=Array.from({length:4},(_,i)=>({
      face:base.at(0,0,0,i*half).at(0,0,(i%2?w:d)/2),width:i%2?d:w,cuts:[]
    }))
  }
  window(g:Build,w:number,h:number){
    const side=(4+Math.round((g.yaw-this.base.yaw)/half)%4)%4
    const wall=this.walls[side],[x,z]=wall.face.local(g.x,g.z)
    const r=w*.5-.042,y=g.y-this.base.y
    wall.cuts.push({left:x-r,right:x+r,bottom:y+.021,top:y+h+.013})
    const back=-z-this.depth
    const ring=(a:number,inset:number):Pt[]=>{
      const b=.021+inset,t=h+.013-inset,rim=r-inset
      return [[-rim,b,a],[rim,b,a],[rim,t,a],[-rim,t,a]]
    }
    const steps=[ring(.043,0),ring(-z,0),ring(back+.064,.051),ring(back,.082)]
    for(let i=0;i<3;i++){
      const a=steps[i],b=steps[i+1]
      for(let j=0;j<4;j++){
        const c=(j+1)%4
        const colour=i===0?P.wine:i===1?[0xffdb9b,0xb77a65,0x775156,0xc88a71][j]:0x514553
        g.quad(a[j],a[c],b[c],b[j],colour,i===1?K.wood:K.panel,
          [[0,0],[1,0],[1,.392],[0,.392]])
      }
    }
    if(!this.high)lessonBay(g,w,h,back)
    return back
  }
  close(){
    const {base,w,d,y,h,colour}=this
    const cap=(x:number,v:number,z:number):Pt=>[w*x*.5,v,d*z*.5]
    base.quad(cap(-1,y,-1),cap(1,y,-1),cap(1,y,1),cap(-1,y,1),P.cream,K.plaster)
    base.flat(0,y+h,0,w,d,colour,K.plaster)
    for(const {face,width,cuts} of this.walls){
      // Split only along the occupied sill and lintel heights. Continuous
      // UV coordinates keep the lime wash aligned around each cut-out.
      const levels=[...new Set([y,y+h,...cuts.flatMap(c=>[c.bottom,c.top])])].sort((a,b)=>a-b)
      cuts.sort((a,b)=>a.left-b.left)
      for(let i=1;i<levels.length;i++){
        const bottom=levels[i-1],top=levels[i]
        let left=-width*.5
        const fill=(right:number)=>{
          if(right-left<.0001)return
          face.quad([left,bottom,0],[right,bottom,0],[right,top,0],[left,top,0],colour,K.plaster,
            [[left,bottom],[right,bottom],[right,top],[left,top]])
        }
        for(const cut of cuts)if(cut.bottom<top&&cut.top>bottom){
          fill(cut.left)
          left=cut.right
        }
        fill(width*.5)
      }
    }
  }
}

// Thin boards for the illustrated book jackets and their paper edges.
// A slanted book leans against the standing row instead of floating above it.
function library(g:Build,seed:number){
  const edge=g.detail(3)
  for(let i=0;i<5;i++){
    const h=.312+((i*7+seed)%5)*.039,x=i*.107-.294,lean=i===4?.163:0
    const z=.119-.008*(i%3),c=crayons[(seed+i)%6]
    const face=(u:number,t:number,v:number):Pt=>[x+u+(1-t)*lean,t*h,z+v]
    for(const s of [-1,1]){
      const p=s*.048
      g.quad(face(p,0,0),face(p,1,0),face(p,1,-.215),face(p,0,-.215),tint(c,.75),K.cloth)
    }
    g.quad(face(-.048,1,0),face(.048,1,0),face(.048,1,-.215),face(-.048,1,-.215),porcelain,K.plain)
    g.quad(face(-.048,0,0),face(.048,0,0),face(.048,1,0),face(-.048,1,0),c,K.cloth)
    if(!compact)edge.quad(face(-.033,.702,.006),face(.033,.702,.006),face(.033,.88,.006),face(-.033,.88,.006),porcelain,K.plain)
  }
  g.box(-.372,.002,.004,.046,.227,.255,celadon,K.enamel)
}

function sprout(g:Build,seed:number){
  const n=lite?6:9
  g.post(0,0,0,.139,.265,seed%2?0xe6935b:celadon,n,K.enamel,.177)
  g.post(0,.235,0,.186,.046,porcelain,n,K.enamel)
  g.post(0,.279,0,.159,.005,oak,n,K.wood)
  const height=.568+.052*(seed%3)
  g.rod([0,.276,0],[.036,height+.075,0],.014,0x3d7450,K.plain,4)
  for(let i=0;i<6;i++){
    const side=i%2?-1:1,y=.307+i*.047,a=side*(.224+.066*sin(i*1.99))
    const root:Pt=[.009,y,0],ridge:Pt=[a*.57,y+.123,.029],tip:Pt=[a,y+.159,-.057]
    g.quad(root,[a*.48,y+.045,.094],tip,ridge,0x62935d,K.leaf)
    g.quad(ridge,tip,[a*.4,y+.099,-.087],root,0x8ebb64,K.leaf)
  }
  const flower=g.at(.035,height+.103,.002,seed%2?-.42:.238)
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    const p=(r:number,x:number,z:number):Pt=>[r*cos(a)-x*sin(a),r*sin(a)+x*cos(a),z]
    flower.quad([0,0,0],p(.075,-.052,.025),p(.129,0,.019),p(.075,.052,.025),seed%3?P.lemon:P.coral,K.petal)
  }
  flower.tube([0,0,-.018],[0,0,.047],.047,.038,seed%3?0xad6428:P.butter,7,K.enamel)
}

function globe(g:Build){
  const r=.219
  g.post(0,0,0,.153,.055,oak,9,K.wood,.109)
  g.post(0,.04,0,.034,.114,brass,7,K.bronze)
  const c=g.at(0,.394)
  c.oval(0,0,0,r,r,r,P.blue,K.enamel,lite?7:11,6)
  // The meridian tips the polar axis, the map patches follow the curvature.
  const meridian=(a:number,r:number):Pt=>[cos(a-.343)*r,sin(a-.343)*r,-.025]
  const n=lite?9:15
  for(let i=0;i<n;i++){
    const a=half+PI*i/n,b=a+PI/n
    c.quad(meridian(a,.277),meridian(b,.277),meridian(b,.249),meridian(a,.249),brass,K.bronze)
  }
  c.rod(meridian(half,.285),meridian(-half,.281),.014,brass,K.bronze,5)
  c.rod([0,-.264,0],meridian(-half,.264),.021,brass,K.bronze,5)
  for(const s of [-1,1]){
    const p=(x:number,y:number):Pt=>[x*s,y*s,Math.sqrt((r+.009)**2-x*x-y*y)]
    c.quad(p(.01,.072),p(.061,-.004),p(.153,.039),p(.117,.142),0x92bc64,K.enamel)
    c.tri(p(.04,.034),p(.086,-.12),p(.104,.049),0xb3c97a,K.enamel)
  }
}

// A deep work ledge under a recessed transom. Leave the building corners
// clear, vary which classrooms have books, a growing tray or a geography model.
function lessonBay(g:Build,w:number,h:number,back:number){
  const hash=Math.abs(Math.round(g.x*253+g.z*83+g.y*157))
  const d=g.detail(1),f=g.detail(2),inner=back+.074
  d.box(0,.088,back+.263,w-.168,.064,.513,0xd29f69,K.wood)
  d.box(0,h*.742,inner,w-.175,.064,.089,0x906454,K.wood)
  // Half-open top-hung vents carry the cool sky at another angle.
  if(hash%4===1){
    const a=w*.42,b=h*.77,t=h-.139,z=inner+.129
    const point=(x:number,u:number):Pt=>[x,b+u*(t-b),z+.171*(1-u)]
    d.quad(point(-a,0),point(a,0),point(a,1),point(-a,1),0x88c4ca,K.darkGlass)
    d.beam(point(-a,0),point(a,0),.052,.042,porcelain,K.enamel)
    for(const s of [-1,1])d.beam(point(a*s,0),point(a*s,1),.039,.041,porcelain,K.enamel)
  }
  if(hash%5===0)return
  const x=(hash%2?1:-1)*Math.min(w*.195,.498)
  const desk=d.at(x,.152,back+.289)
  if(hash%4===0)globe(desk)
  else if(hash%3===1)sprout(desk,hash)
  else library(desk,hash)
  if(compact||w<2.37||hash%3)return
  const paper=f.at(-x,.152,back+.234)
  // A rolled map and tie on the shelf opposite the larger exhibit.
  paper.tube([-.304,.068,0],[.274,.068,0],.064,.064,porcelain,7,K.cloth)
  for(const s of [-1,1]){
    paper.tube([s*.187,.068,0],[s*.224,.068,0],.069,.069,s>0?P.rose:deep,7,K.cloth)
    if(!lite)paper.tube([s*.266,.068,0],[s*.305,.068,0],.031,.032,oak,7,K.wood)
  }
}
