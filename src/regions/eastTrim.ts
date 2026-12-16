import { Build, K } from '../geometry'
import { sides } from '../craft'
import { half, PI, TAU, sin, cos, min, type Pt } from '../math'
import type { City } from '../city'
import type { RoofStyle } from '../roofs'

// Brass, verdigris and ink repeat from the street lanterns to the observatory.
export const gold=0xe4af50, foil=0xffdb81, ochre=0xc18a3f, jade=0x337e79
export const lacquer=0x302637, timber=0x4a3540, blue=0x2b3147, deep=0x1b2236
export const tile:RoofStyle={
  tile:0x36384e,edge:0x4c4c66,light:0x9091ae,wood:0x392c37,
  trim:gold,ridge:0x414054,gold:true
}

// Narrow inlays have only a face, including the brass fretwork on the windows.
export function veneer(f:Build,x:number,y:number,z:number,w:number,h:number,c:number,k:number=K.plain){
  f.quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],c,k,[[0,0],[w,0],[w,h],[0,h]])
}
export function inlay(f:Build,x:number,y:number,z:number,w:number,h:number,t:number,c:number=gold){
  for(const s of sides){
    veneer(f,x,y+s*(h-t)*.5-t*.5,z,w,t,c,K.gold)
    veneer(f,x+s*(w-t)*.5,y-h*.5+t,z,t,h-2*t,c,K.gold)
  }
}
export function star(f:Build,x:number,y:number,z:number,r:number,c:number=foil){
  for(let i=0;i<8;i++){
    const a=TAU*i/8
    const p=(b:number,d:number):Pt=>[x+cos(b)*d,y+sin(b)*d,z]
    f.quad(p(a-.785,r*.34),p(a,i%2?r*.67:r),p(a+.785,r*.34),[x,y,z],c,K.gold)
  }
}

export function lattice(f:Build,w:number,h:number,warm=false){
  const d=f.detail(1),n=f.detail(2)
  f.box(0,0,0,w,h,.13,lacquer,K.wood)
  veneer(f,0,.13,.089,w-.26,h-.26,warm?0xf2cd8d:0x44556a,warm?K.lamp:K.coloredGlass)
  for(const s of sides){
    d.box(s*(w*.5-.07),0,.093,.12,h,.12,timber,K.wood)
    d.box(0,s<0?.09:h-.18,.093,w,.09,.13,ochre,K.gold)
  }
  const nCells=Math.max(2,Math.round(w/.85))
  for(let i=1;i<nCells;i++)veneer(d,w*(i/nCells-.5),.1,.143,.078,h-.22,timber,K.wood)
  for(const y of [h*.23,h*.77])veneer(d,0,y,.154,w-.14,.099,lacquer)
  for(let i=0;i<nCells;i++){
    const x=w*((i+.5)/nCells-.5)
    for(const s of sides){
      const y=s<0?h*.121:h*.877,r=min(w/nCells*.48,.109*h)
      n.quad([x,y-r,.147],[x+r,y,.147],[x,y+r,.147],[x-r,y,.147],timber,K.wood)
      n.quad([x,y-r*.68,.151],[x+r*.68,y,.151],[x,y+r*.68,.151],[x-r*.68,y,.151],gold,K.gold)
    }
  }
}

export function corbel(f:Build,scale=1){
  const s=scale,d=f.detail(1),n=f.detail(2)
  f.box(0,-.58*s,0,.68*s,.43*s,.76*s,timber,K.wood)
  d.box(0,-.62*s,0,.7*s,.092*s,.77*s,gold,K.gold)
  d.box(0,-.39*s,.17*s,.89*s,.227*s,.92*s,jade)
  f.box(0,-.2*s,.282*s,1.78*s,.28*s,1.15*s,blue,K.wood)
  for(const side of sides){
    d.box(.687*s*side,.046*s,.39*s,.351*s,.215*s,1.19*s,ochre,K.gold)
    d.box(.687*s*side,.129*s,.637*s,.452*s,.236*s,.84*s,timber,K.wood)
    n.beam([side*.2*s,-.61*s,.275*s],[side*1.28*s,.181*s,.644*s],.185*s,.14*s,gold,K.gold)
    n.box(1.083*s*side,.196*s,.63*s,.311*s,.24*s,.804*s,jade)
    n.box(.646*s*side,-.116*s,.87*s,.149*s,.154*s,.027*s,gold,K.gold)
  }
  d.box(0,-.05*s,.7*s,.286*s,.21*s,.99*s,gold,K.gold)
  n.box(0,.127*s,.728*s,2.49*s,.207*s,.21*s,timber,K.wood)
}

export function pendant(city:City,f:Build,r=.389,light=true){
  const d=f.detail(1),n=f.detail(2)
  d.post(0,-r,0,r*.056,r,ochre,5)
  f.post(0,-r*1.23,0,r*1.08,r*.39,blue,6,K.plain,r*.34)
  f.post(0,-r*3,0,r*.809,r*1.82,0xffdb8a,6,K.lamp)
  d.post(0,-r*3.19,0,r*.978,r*.24,timber,6,K.wood)
  d.post(0,-r*3.42,0,r*.421,r*.23,gold,6,K.gold,r*.835)
  for(let i=0;i<6;i++){
    const a=TAU*i/6
    d.box(r*.803*cos(a),-r*3,r*.803*sin(a),.088*r,1.86*r,.088*r,lacquer)
  }
  n.post(0,-r*3.83,0,r*.09,r*.416,jade,6)
  n.oval(0,-3.91*r,0,.157*r,.151*r,.157*r,gold,K.gold,6,3)
  n.post(0,-r*4.67,0,r*.15,r*.71,0xcc5740,6,K.cloth,.068*r)
  if(light)city.lamp(f,0,-2.5*r,0,1.9)
}

export function plaque(f:Build,w:number,h:number,text:string){
  f.box(0,0,0,w+.19,h+.21,.25,timber,K.wood)
  f.box(0,.066,.077,w+.08,h+.081,.116,gold,K.gold)
  f.sign(0,.105,.142,w,h,text,foil,deep)
  for(const s of sides){
    f.box(s*w*.566,h*.45,0,w*.17,.237,.174,lacquer)
    f.detail(1).post(s*w*.527,.04,0,.075,h+.101,gold,7,K.gold)
    f.detail(2).oval(s*w*.578,h*.57,.124,.126,.126,.063,gold,K.gold,8,4)
  }
}


// An inclined astronomical ring, built from actual three-dimensional segments.
export function brassRing(f:Build,r:number,tilt:number,tube:number,c=gold,steps=32){
  const point=(a:number):Pt=>[r*cos(a),r*sin(a)*sin(tilt),r*sin(a)*cos(tilt)]
  for(let i=0;i<steps;i++){
    const a=i*TAU/steps
    f.rod(point(a),point(a+TAU/steps),tube,c,K.gold,6)
    if(i%4===0)f.detail(2).oval(...point(a),tube*1.55,tube*1.55,tube*1.55,foil,K.gold,6,3)
  }
}

export function armillary(city:City,g:Build){
  const f=g.detail(1)
  f.post(0,0,0,1.91,.177,deep,12,K.carving)
  f.post(0,.177,0,1.79,.118,gold,12,K.gold,1.55)
  f.post(0,.293,0,1.44,.484,jade,12,K.carving,1.24)
  f.post(0,.775,0,1.47,.111,blue,12,K.carving)
  f.post(0,.88,0,1.38,.106,foil,12,K.gold,.87)
  f.disc(0,0,0,1.815,3.88)
  const o=f.at(0,2.413,0)
  brassRing(o,1.618,half,.066)
  brassRing(o.at(0,0,0,half),1.44,half,.046)
  brassRing(o,1.911,0,.066,ochre)
  brassRing(o.at(0,0,0,PI*.28),1.795,PI*.19,.043,foil)
  brassRing(o.at(0,0,0,PI*.28),1.802,PI*.194,.024,jade)
  const n=o.detail(2)
  for(let i=0;i<24;i++){
    const a=n.at(0,0,0,i*TAU/24)
    a.box(0,-.039,1.876,.053,.092,i%3===0?.24:.117,foil,K.gold)
  }
  for(const s of sides){
    o.beam([s*1,-1.523,0],[s*1.61,0,0],.157,.14,timber,K.wood)
    o.oval(s*1.656,0,0,.151,.153,.153,foil,K.gold)
  }
  o.rod([0,-1.618,0],[0,1.624,0],.059,gold,K.gold)
  o.oval(0,0,0,.515,.515,.515,0xffcf72,K.lamp,16,8)
  o.oval(.791,.516,.77,.214,.214,.214,0x66b7ad,K.glass,12,8)
  o.oval(-1.29,-.362,-.65,.147,.147,.147,0xf5eac7,K.lamp)
  city.lamp(o,0,0,0,2.53)
}
