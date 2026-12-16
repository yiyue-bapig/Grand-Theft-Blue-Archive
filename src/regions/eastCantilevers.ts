import {Build,K} from '../geometry'
import {compact,lite} from '../build-mode'
import {sides} from '../craft'
import {half,min,abs,type Pt} from '../math'
import {veneer} from './eastTrim'

const night=0x243145,rail=0x42526a,silver=0x99a9b9,ivory=0xe2e4df,glass=0x6997a9
const enamel=[0x408986,0x495b91,0xc04742,0x647e96,0xb18649]
const reflected=[0xa1c8c5,0x8e9bbf,0xebc5b3,0xa0b9ca,0xd4b678]

// Fold one sheet around the ends of the facade, returning the hem into
// the corner mullion. Three different mitres control its apparent weight
// in the skyline and hide the ends of the existing slab edges.
function breakwater(f:Build,x:number,h:number,style:number,s:number,storey:number){
  const q=f.at(x,0,0),d=q.detail(1),n=q.detail(2)
  const low=3.778,high=h+.283
  const depth=[.728,.804,.695,.759,.812][style]
  const shell=style===4?0xc69958:style===3?rail:ivory
  const face=(y:number,t:number):Pt[]=>[
    [-s*.264,y,.285],[-s*(.206+.042*t),y,depth*t+.282*(1-t)],
    [s*.159,y,depth*t+.284*(1-t)+.058],[s*.32,y,.478],[s*.32,y,.049]
  ]
  const cuts=[face(low,.33),face(low+.648,1),face(high-storey*.408,1),face(high,.626)]
  for(let i=0;i<3;i++){
    const a=cuts[i],b=cuts[i+1]
    for(let j=0;j<4;j++){
      const c=j===0?rail:j===3?silver:j===1&&i===1?shell:enamel[style]
      q.quad(a[j],a[j+1],b[j+1],b[j],c,K.panel)
    }
  }
  for(const k of [0,3]){
    const v=cuts[k]
    d.quad(v[0],v[1],v[2],v[3],rail,K.panel)
    d.tri(v[0],v[3],v[4],rail,K.panel)
  }
  const reach=high-storey*.408-low-.648
  if(style===3||style===1||style===4){
    const edge=d.at(.044*s,low+.682,depth+.042,-.141*s)
    edge.box(0,0,0,.137,reach-.064,.049,style===3?ivory:night,K.panel)
    veneer(edge,0,reach*.74,.028,.072,min(1.33,reach*.197),reflected[style],K.night)
  }
  if(!compact){
    const y=low+storey+.284
    n.box(.011*s,y,.674,.509,.197,.432,night,K.panel)
    n.box(.011*s,y+.176,.694,.534,.061,.446,reflected[style],K.enamel)
    if(!lite)for(const dx of [-.148,.148])n.tube([dx,y+.079,.889],[dx,y+.079,.909],.035,.03,silver,6,K.bronze)
  }
}

// A folded, raked steel shade. Supports sit back inside the shadow line,
// and the cut ends close against the jamb, not a wall-length outline.
function hood(f:Build,w:number,rise:number,paint:number,z:number){
  const a=w*.5
  const pass=(s:number,t:number,b=0):Pt=>[s*(a-.17*t),-rise*t+b,.168+t*(z-.168)]
  f.quad(pass(-1,0),pass(-1,1),pass(1,1),pass(1,0),paint,K.enamel)
  f.quad(pass(-1,0,-.077),pass(1,0,-.077),pass(1,1,-.077),pass(-1,1,-.077),rail,K.panel)
  f.quad(pass(-1,1,-.077),pass(1,1,-.077),pass(1,1),pass(-1,1),silver,K.panel)
  for(const s of sides){
    f.quad(pass(s,0),pass(s,1),pass(s,1,-.077),pass(s,0,-.077),night,K.panel)
    if(!compact)f.detail(2).beam([s*(a-.239),-.725,.181],[s*(a-.304),-rise-.034,z-.094],.073,.083,rail,K.panel)
  }
}

// One street-level pane gets a cast sill and a short sunbreaker on the
// exposed side. Its raised end sits above the continuous pedestrian path.
function awning(f:Build,w:number,style:number,reverse:boolean){
  const count=Math.max(1,Math.round(w/3.077)),size=w/count
  const x=(count%2?0:size*.5)*(reverse?-1:1)
  const g=f.at(x,0,0),color=enamel[style]
  const cap=g.at(0,3.31,0),b=size-.22
  hood(cap,b,.177,style===3?silver:color,.62)
  g.box(0,.398,.067,b-.064,.283,.174,style===4?color:rail,K.panel)
  veneer(g,0,.441,.158,b-.195,.136,night,K.darkGlass)
  if(!compact){
    const d=g.detail(2)
    for(const s of sides){
      d.box(s*(b*.5-.142),.392,.143,.143,.289,.103,silver,K.panel)
      d.beam([s*(b*.5-.171),3.329,.067],[s*(b*.5-.324),3.109,.628],.057,.095,rail,K.panel)
    }
    d.box(0,3.022,.458,b*.469,.074,.117,0xe3e5c9,K.night)
  }
}

// The service-side bay carries one of five constructions. Keep the pipe
// banks to either side exposed and the double-height loading sill clear.
function serviceBay(f:Build,w:number,h:number,style:number,back:boolean){
  const color=enamel[style],tone=reflected[style]
  const n=f.detail(2),a=w*.5
  if(style===0){
    // Top-hung smoke vents stand open under an aluminium weather cap.
    const y=-h*.663,z=.723,transom=-.097
    f.quad([-a,y,z],[a,y,z],[a,transom,.369],[-a,transom,.369],glass,K.glass)
    f.box(0,y-.049,z,w+.074,.106,.084,color,K.enamel)
    for(const s of sides){
      f.beam([s*a,y,z],[s*a,transom,.37],.068,.084,silver,K.panel)
      if(!compact)n.beam([s*a,y+.48,.211],[s*a,y,z-.02],.058,.059,rail,K.panel)
    }
    hood(f,w+.458,.179,color,.947)
  }else if(style===2){
    // The auditorium has an acoustic exhaust cowl with a folded throat.
    const lip=-.356,base=-h+.174
    f.quad([-a,base,.122],[a,base,.122],[a,lip,.778],[-a,lip,.778],rail,K.panel)
    for(const s of sides){
      f.tri([s*a,base,.122],[s*a,lip,.778],[s*a,lip,.122],color,K.enamel)
      f.box(s*(a-.052),lip,.447,.106,.281,.688,ivory,K.panel)
    }
    f.box(0,lip,.324,w-.137,.246,.125,night,K.darkGlass)
    f.box(0,lip-.064,.748,w+.024,.079,.139,ivory,K.panel)
    if(!compact)for(const s of sides)n.beam([s*a*.729,base+.128,.202],[s*a*.729,lip,.804],.089,.117,silver,K.panel)
    hood(f,w+.248,.065,color,.822)
  }else if(style===1||style===3){
    // An enclosed reading bay or balcony with a splayed apron and an
    // opaque ceramic balustrade. No new traversable surface is implied.
    const base=-h+.14,z=style===3?.667:back?.839:.756,lip=base+(style===3?.738:.873)
    f.quad([-a,base,.131],[a,base,.131],[a,base+.304,z],[-a,base+.304,z],rail,K.panel)
    f.quad([-a,base+.304,z],[a,base+.304,z],[a,lip,z],[-a,lip,z],color,K.enamel)
    f.quad([-a,lip,z],[a,lip,z],[a,lip+.332,z-.064],[-a,lip+.332,z-.064],glass,K.glass)
    f.box(0,lip+.312,z-.064,w+.093,.067,.118,ivory,K.panel)
    for(const s of sides){
      f.quad([s*a,base,.13],[s*a,base+.304,z],[s*a,lip,z],[s*a,lip,.13],silver,K.panel)
      f.quad([s*a,lip,.13],[s*a,lip,z],[s*a,lip+.331,z-.064],[s*a,lip+.331,.13],glass,K.glass)
      f.box(s*a,lip+.311,z*.5+.036,.083,.068,z-.122,rail,K.panel)
      if(!compact)n.box(s*a,base+.283,z-.047,.082,.919,.082,night,K.panel)
    }
    if(style===3){
      f.box(0,base+.279,z-.025,.097,1.373,.106,rail,K.panel)
      for(const s of sides){
        f.quad([0,lip+.336,z-.065],[s*a,lip+.336,z-.065],
          [s*a,-.178,.31],[0,-.178,.31],tone,K.coloredGlass)
      }
    }
    if(!lite)veneer(n,0,base+.409,z+.008,w-.177,.035,tone,K.enamel)
    hood(f,w+.283,style===3?.208:.13,ivory,.805)
  }else{
    // Bronze, folded vertical brise-soleil. The deeper reveal alternates
    // sides with the sun-facing wall; no dense opaque striped projection.
    const count=w>2.4?4:3
    for(const y of [-h+.181,-.081])f.box(0,y,.366,w,.096,.451,night,K.panel)
    for(let j=0;j<count;j++){
      const x=w*((j+.5)/count-.5),dx=(back?1:-1)*.13
      const p=(i:number,q:number):Pt=>[x+dx*i,q?-.036:-h+.246,i===0?.702:i===1?.434:.351]
      for(const i of [-1,0])f.quad(p(i,0),p(i+1,0),p(i+1,1),p(i,1),i?color:tone,K.bronze)
    }
  }
  if(!compact&&back){
    f.box(0,-h-.098,.325,w+.263,.182,.303,night,K.panel)
    veneer(n,-w*.18,-h-.041,.481,w*.411,.061,tone,K.night)
  }
}

export function foldedFacade(f:Build,w:number,h:number,style:number,face:number,floors:number){
  if(w<4.47||face>3)return
  const sw=(h-3.98)/floors,d=f.detail(1),n=f.detail(2)
  if(face===0){
    // A high folded cheek opposite the projecting bay. The whole street
    // side of the cinema and bookshop signs remains clear.
    const s=abs(Math.round(f.x*53+f.z*101))%2?-1:1
    breakwater(f,s*(w*.5-.306),h,style,s,sw)
    const wide=min(w-.667,7.387)
    if(w>6.61){
      for(const k of sides){
        const x=k*wide*.392
        const root=d.at(x,3.052,1.305)
        root.beam([0,0,.057],[0,-.421,-.872],.116,.113,rail,K.panel)
        if(!compact)n.box(x,2.971,1.307,.282,.097,.312,reflected[style],K.panel)
      }
    }
    return
  }
  const back=face===2
  if(w>5.51&&(face===3||face===1&&style%2===0))awning(d,w,style,face===3)
  if(back){
    // Sheet metal shoulder and a raised ventilation grille at pavement
    // level, between the existing service riser and the condenser.
    const opening=min(2.09,w-4.59)
    if(opening>1.066){
      const f=d.at(0,.898,.196)
      f.box(0,0,0,opening,1.815,.158,rail,K.panel)
      veneer(f,0,.131,.083,opening-.193,1.536,night,K.darkGlass)
      for(const s of sides)f.box(s*(opening*.5-.045),.014,.094,.105,1.784,.106,silver,K.panel)
      const n=f.detail(2),cnt=compact?3:5
      for(let i=0;i<cnt;i++){
        const a=opening*.5-.113,y=.322+1.212*i/cnt
        n.quad([-a,y,.183],[a,y,.183],[a,y+.182,.088],[-a,y+.182,.088],i?0x768997:enamel[style],K.panel)
      }
      if(!lite)f.box(0,1.742,.091,opening+.068,.124,.212,silver,K.panel)
    }
  }
  // Neither end of the inclined skywalk, nor the plant-room ladder gets
  // these bays. Face three already has a full-height bow window.
  if(w<5.51||face===3||face===1&&style===0||style===2&&face===1&&w>9)return
  const width=min(back?2.617:3.09,w*.338)
  const mark=1+abs(Math.round(f.x+f.z))%Math.max(1,floors-2)
  const clear=sw*(style===4||style===3&&!back?.776:.648)
  const y=3.98+mark*sw
  serviceBay(d.at(0,y+clear,.013),width,clear,style,back)
  if(floors>5&&back&&mark>2&&!compact)hood(d.at(0,y+clear-sw*2,.162),width+.273,.248,reflected[style],.742)
}

// A folded stainless return on either side of the rooftop machinery. The
// surrounding deck, stair landings and tallest points remain untouched.
export function weatherCowl(body:Build,w:number,d:number,h:number,style:number){
  const edge=body.detail(1)
  for(const s of sides){
    const f=edge.at(s*w*.5,.102,0,s*half),a=d*.362,l=h-.284
    f.quad([-a,0,-.051],[a,0,-.051],[a,l*.285,.183],[-a,l*.285,.183],night,K.panel)
    f.quad([-a,l*.285,.183],[a,l*.285,.183],[a,l,.112],[-a,l,.112],rail,K.panel)
    for(const t of sides)f.quad([t*a,0,-.051],[t*a,l*.285,.183],[t*a,l,.112],[t*a,l,-.058],silver,K.panel)
    f.box(0,l-.074,.048,2*a+.112,.081,.273,enamel[style],K.enamel)
    if(!compact)for(let i=0;i<3;i++){
      const y=l*(.4+i*.174),b=a*.864
      f.detail(2).quad([-b,y,.213],[b,y,.213],[b,y+.088,.12],[-b,y+.088,.12],ivory,K.panel)
    }
  }
}

// Side returns give the projecting marquees a real support structure when
// seen edge-on from the road. Do not obscure the existing atlas labels.
export function billboard(f:Build,w:number,h:number,cinema:boolean){
  const d=f.detail(1),n=f.detail(2),a=w*.5
  const paint=cinema?0x922f3b:0x313f77
  const d0=cinema?.71:.294
  for(const s of sides){
    const g=f.at(s*a,0,0)
    g.box(0,.067,d0-.173,.185,h-.086,.447,night,K.panel)
    d.box(s*a,.273,d0+.011,.221,h-.584,.122,paint,K.enamel)
    for(const q of [.184,.524,.876]){
      const y=q*h,x=s*(a+.079)
      d.beam([x,y-.791,-.289],[x,y,d0-.031],.156,.188,silver,K.panel)
      n.box(x,y-.067,d0-.164,.17,.107,.499,rail,K.panel)
    }
  }
  d.box(0,-.104,d0*.4,w+.393,.163,d0+.4,night,K.panel)
  d.box(0,-.111,d0-.046,w+.42,.083,.179,paint,K.enamel)
  for(const t of [-1,0,1]){
    const x=t*w*.34
    d.box(x,-.149,d0*.449,w*.164,.079,.221,0xefe1c5,K.night)
  }
}
